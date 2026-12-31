"""
Teach the smart controller how many seconds of green to give.

    pip install -r training/requirements.txt
    python training/train.py junction
    python training/train.py highway

This is reinforcement learning by trying things out in the simulation:

  1. Run many kinds of traffic with the current policy, and stop at each of its decisions.
  2. Copy the simulation once for every option (end the green, or add 2, 5 or 10 seconds),
     run all copies on with the same arrivals, and measure how long vehicles waited.
  3. Train the network to predict those costs from what the cameras saw.
  4. The network, choosing the lowest predicted cost, is the policy for the next round.

The first round starts from a simple rule: give 2 seconds while a vehicle is close, else
switch. The result is written to backend/ai/models. Traffic made here uses its own seeds,
which the benchmark never uses.
"""

import argparse
import copy
import json
import os
import random
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

os.environ.setdefault("OPENBLAS_NUM_THREADS", "4")
import numpy as np  # noqa: E402

BACKEND = Path(__file__).parent.parent / "backend"
sys.path.insert(0, str(BACKEND))

from ai.adaptive import HIGHWAY_RULES, STAGE1_RULES  # noqa: E402
from ai.network import MODELS, Network  # noqa: E402
from ai.smart import OPTIONS, SmartController  # noqa: E402
from simulation.engine import SimulationConfig  # noqa: E402
from simulation.stage1 import Stage1Engine  # noqa: E402
from simulation.stage2 import Stage2Engine  # noqa: E402

SEED = 50_000
WARM_UP = 60.0       # seconds before the first decision that is used
RUN_TIME = 420.0     # seconds of each run
EXPLORE = 0.15       # share of decisions made at random, to see unusual situations too
KEEP = 0.5           # share of decisions that are studied
HIDDEN = (32, 32)
COST_SCALE = 60.0    # seconds of waiting

TASKS = {
    # engine, rules, how far ahead each option is followed, range of traffic
    "junction": (Stage1Engine, STAGE1_RULES, 75.0, (0.03, 0.18)),
    "highway": (Stage2Engine, HIGHWAY_RULES, 90.0, (0.05, 0.23)),
}


def simple_rule(values):
    """Costs that make the controller add 2 seconds while a vehicle is close."""
    return [1.0, 0.0, 2.0, 2.0] if values[4] > 0 else [0.0, 1.0, 2.0, 2.0]


class Trainee:
    """A policy that can be told what to do, and that remembers its last question."""

    def __init__(self, policy, explore=0.0, seed=0):
        self.policy = policy
        self.explore = explore
        self.random = random.Random(seed)
        self.questions = []
        self.forced = None  # (number of the question, option)

    def __deepcopy__(self, memo):
        other = Trainee(self.policy)
        return other

    def __call__(self, values):
        number = len(self.questions)
        self.questions.append(values)
        if self.forced and self.forced[0] == number:
            option = self.forced[1]
        elif self.explore and self.random.random() < self.explore:
            option = self.random.randrange(len(OPTIONS))
        else:
            return self.policy(values)
        return [0.0 if i == option else 1.0 for i in range(len(OPTIONS))]


def make_engine(task, seed, policy):
    engine_class, rules, _, (low, high) = TASKS[task]
    rng = random.Random(seed)
    engine = engine_class(SimulationConfig(
        ai_mode="adaptive", spawn_rate=rng.uniform(low, high), seed=seed))
    engine.controller = SmartController(rules=rules, policy=policy)
    set_traffic(task, engine, rng)
    return engine, rng


def set_traffic(task, engine, rng):
    """Equal, uneven, or anything in between. Changes during a run."""
    if task == "junction":
        share = rng.choice([0.5, rng.uniform(1 / 6, 5 / 6), 1 / 6, 5 / 6])
        for source in engine.spawner.sources:
            road = share if source.group in ("north", "south") else 1 - share
            source.weight = 2 * road * rng.uniform(0.85, 1.15)
    else:
        for source in engine.spawner.sources:
            usual = 1.0 if source.group == "highway" else 1 / 3
            source.weight = usual * rng.uniform(0.7, 1.3)


def total_wait(engine):
    return engine.stats()["total"].wait_time


def study(job):
    """One run. Returns (features, cost of every option) for the decisions studied."""
    task, seed, weights = job
    horizon = TASKS[task][2]
    policy = Network(weights) if weights else simple_rule
    trainee = Trainee(policy, EXPLORE, seed)
    engine, rng = make_engine(task, seed, trainee)
    dt = engine.config.tick_rate
    rows = []

    while engine.time < RUN_TIME:
        if rng.random() < dt / 120:
            set_traffic(task, engine, rng)
        deciding = engine.time > WARM_UP and any(
            j.phase_state.value == "green"
            and j.elapsed + dt >= max(5.0, j.memory.get("until", 0.0)) - 1e-6
            for j in engine.intersections.values()
        )
        before = copy.deepcopy(engine) if deciding else None
        trainee.questions = []
        engine.step()
        if before is None or not trainee.questions or rng.random() > KEEP:
            continue

        number = rng.randrange(len(trainee.questions))
        future = rng.randrange(2 ** 32)
        costs = []
        for option in range(len(OPTIONS)):
            trial = copy.deepcopy(before)
            trial.spawner._random.seed(future)  # unknown arrivals, but the same for all
            trial.controller.policy.forced = (number, option)
            start = total_wait(trial)
            for step in range(round(horizon / dt)):
                trial.step()
                if step == 0:
                    trial.controller.policy.forced = None
            costs.append(total_wait(trial) - start)
        rows.append((trainee.questions[number], costs))
    return rows


def fit(inputs, costs, weights, seed, steps=6000):
    """Adam on the squared error of the difference between the options."""
    rng = np.random.default_rng(seed)
    targets = np.clip((costs - costs.mean(1, keepdims=True)) / COST_SCALE, -3, 3)
    sizes = [inputs.shape[1], *HIDDEN, targets.shape[1]]
    if weights:
        params = [np.array(p) for w in weights for p in (w["weights"], w["bias"])]
    else:
        params = [p for a, b in zip(sizes, sizes[1:])
                  for p in (rng.normal(0, 1 / np.sqrt(a), (b, a)), np.zeros(b))]
    first = [np.zeros_like(p) for p in params]
    second = [np.zeros_like(p) for p in params]
    test = rng.random(len(inputs)) < 0.1
    train = np.flatnonzero(~test)

    def forward(x):
        values = [x]
        for i in range(0, len(params), 2):
            x = x @ params[i].T + params[i + 1]
            if i < len(params) - 2:
                x = np.tanh(x)
            values.append(x)
        return values

    for step in range(1, steps + 1):
        batch = rng.choice(train, 256)
        values = forward(inputs[batch])
        error = 2 * (values[-1] - targets[batch]) / len(batch)
        rate = 2e-3 * (1 - step / steps) + 1e-5
        for i in range(len(params) - 2, -1, -2):
            before = values[i // 2]
            grads = (error.T @ before + 1e-5 * params[i], error.sum(0))
            error = (error @ params[i]) * (1 - before ** 2)
            for p, grad in zip((i, i + 1), grads):
                first[p] = 0.9 * first[p] + 0.1 * grad
                second[p] = 0.999 * second[p] + 0.001 * grad ** 2
                size = np.sqrt(second[p] / (1 - 0.999 ** step)) + 1e-8
                params[p] = params[p] - rate * first[p] / (1 - 0.9 ** step) / size

    picked = forward(inputs[test])[-1].argmin(1)
    held = costs[test]
    regret = (held[np.arange(len(held)), picked] - held.min(1)).mean()
    chance = (held.mean(1) - held.min(1)).mean()
    layers = [{"weights": params[i].tolist(), "bias": params[i + 1].tolist()}
              for i in range(0, len(params), 2)]
    return layers, regret, chance, np.bincount(picked, minlength=len(OPTIONS))


CHECKS = {
    "junction": [("balanced", r) for r in (0.05, 0.10, 0.15)]
    + [("east_west_heavy", r) for r in (0.05, 0.10, 0.15)],
    "highway": [("balanced", r) for r in (0.10, 0.15, 0.20)],
}


def check(job):
    """Average and longest wait of one validation run. Without weights: today's rules."""
    task, traffic, rate, seed, weights = job
    engine_class, rules = TASKS[task][:2]
    engine = engine_class(SimulationConfig(
        ai_mode="adaptive", traffic=traffic, spawn_rate=rate, seed=seed))
    if weights:
        engine.controller = SmartController(rules=rules, policy=Network(weights))
    for _ in range(6000):
        engine.step()
    total = engine.stats()["total"]
    return total.avg_wait, total.longest_wait


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("task", choices=TASKS)
    parser.add_argument("--rounds", type=int, default=5)
    parser.add_argument("--runs", type=int, default=240, help="runs in each round")
    parser.add_argument("--workers", type=int, default=max(1, (os.cpu_count() or 2) - 3))
    args = parser.parse_args()
    task = args.task
    began = time.time()
    checks = CHECKS[task]
    seeds = range(9001, 9013)
    weights, best, data = None, None, []

    with ProcessPoolExecutor(args.workers) as pool:
        def validate(w):
            jobs = [(task, t, r, s, w) for t, r in checks for s in seeds]
            results = list(pool.map(check, jobs, chunksize=2))
            size = len(seeds)
            parts = [results[i:i + size] for i in range(0, len(results), size)]
            return ([np.mean([x[0] for x in p]) for p in parts],
                    [max(x[1] for x in p) for p in parts])

        rules, rules_longest = validate(None)
        show = lambda means, longest: "  ".join(  # noqa: E731
            f"{m:5.2f} ({w:3.0f})" for m, w in zip(means, longest))
        print("rules        ", show(rules, rules_longest), flush=True)

        for number in range(args.rounds):
            jobs = [(task, SEED + 1000 * number + i, weights) for i in range(args.runs)]
            rows = [row for part in pool.map(study, jobs) for row in part]
            data.append(rows)
            recent = [row for part in data[-3:] for row in part]  # old policies fade out
            inputs = np.array([row[0] for row in recent])
            costs = np.array([row[1] for row in recent])
            weights, regret, chance, picked = fit(inputs, costs, weights, number)
            means, longest = validate(weights)
            score = float(np.mean([m / r for m, r in zip(means, rules)]))
            print(f"round {number + 1}      ", show(means, longest),
                  f"| {score:.3f} of the rules | {len(recent)} decisions, regret {regret:.1f} s"
                  f" (random {chance:.1f}), picked {picked.tolist()}, {time.time() - began:.0f} s",
                  flush=True)
            if best is None or score < best[0]:
                best = (score, weights, number + 1)

    score, weights, number = best
    MODELS.mkdir(exist_ok=True)
    (MODELS / f"{task}.json").write_text(json.dumps({
        "about": f"Made by training/train.py. Round {number}, {score:.3f} of the rules' wait.",
        "options": OPTIONS,
        "layers": [{name: np.round(value, 4).tolist() for name, value in layer.items()}
                   for layer in weights],
    }) + "\n", encoding="utf-8", newline="\n")
    print(f"saved round {number}")


if __name__ == "__main__":
    main()
