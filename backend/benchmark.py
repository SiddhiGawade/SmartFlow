"""
Compare the adaptive controller with fixed timers on identical Stage 1 traffic.

    python benchmark.py

"Best fixed" is the fixed timing that performs best for each traffic pattern, found
by trying every combination in GREEN_OPTIONS. It is a much tougher opponent than a
30-second timer, because real fixed signals cannot be re-tuned for every situation.
"""

import os
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from itertools import product
from statistics import mean

from ai.fixed_timer import FIXED_GREEN, FixedTimerController
from simulation.engine import SimulationConfig, SimulationEngine

PATTERNS = {
    "balanced": {"north": 1, "south": 1, "east": 1, "west": 1},
    "east-west 5x busier": {"north": 1 / 3, "south": 1 / 3, "east": 5 / 3, "west": 5 / 3},
}
RATES = (0.05, 0.10, 0.15)      # vehicles per second per lane, averaged over the lanes
SEEDS = tuple(range(1, 11))
TUNING_MINUTES = 10
TUNING_SEEDS = (101, 102)       # picks "best fixed" on different traffic from the test
MINUTES = 15
GREEN_OPTIONS = (10, 15, 20, 30, 45, 60)


@dataclass(frozen=True)
class Result:
    avg_wait: float        # seconds per vehicle, including vehicles still in the simulation
    longest_wait: float    # seconds
    passed: int


def simulate(controller, pattern, rate, seed, minutes=MINUTES) -> Result:
    """Run one simulation. `controller` is "adaptive" or a pair of fixed green times."""
    engine = SimulationEngine(SimulationConfig(spawn_rate=rate, seed=seed))
    engine.spawner.set_direction_weights(PATTERNS[pattern])
    if controller != "adaptive":
        engine.ai_controller = FixedTimerController(controller)

    for _ in range(round(minutes * 60 / engine.config.tick_rate)):
        engine.step()

    groups = engine.stats.values()
    waiting = [v.wait_time for v in engine.active_vehicles()]
    return Result(
        avg_wait=(sum(g.wait_time for g in groups) + sum(waiting))
        / sum(g.spawned for g in groups),
        longest_wait=max([g.longest_wait for g in groups] + waiting),
        passed=sum(g.passed for g in groups),
    )


def _simulate(args):
    return simulate(*args)


def main():
    scenarios = list(product(PATTERNS, RATES))
    with ProcessPoolExecutor(max(1, (os.cpu_count() or 2) - 2)) as pool:
        def run_all(jobs):
            return dict(zip(jobs, pool.map(_simulate, jobs, chunksize=2)))

        tuning = run_all([
            (greens, pattern, rate, seed, TUNING_MINUTES)
            for pattern, rate in scenarios
            for greens in product(GREEN_OPTIONS, repeat=2)
            if pattern != "balanced" or greens[0] == greens[1]
            for seed in TUNING_SEEDS
        ])
        best = {}
        for pattern, rate in scenarios:
            options = {g for g, p, r, *_ in tuning if (p, r) == (pattern, rate)}
            best[pattern, rate] = min(options, key=lambda g: mean(
                tuning[g, pattern, rate, s, TUNING_MINUTES].avg_wait for s in TUNING_SEEDS))

        results = run_all(list(dict.fromkeys(
            (controller, pattern, rate, seed)
            for pattern, rate in scenarios
            for controller in ("adaptive", FIXED_GREEN, best[pattern, rate])
            for seed in SEEDS
        )))

    print(f"Average wait in seconds (longest wait). {len(SEEDS)} runs of {MINUTES} minutes each.\n")
    print(f"{'traffic':22}{'rate':>5}  {'fixed 30 s':>14}{'best fixed':>14}{'':10}"
          f"{'adaptive':>14}{'vs 30 s':>9}{'vs best':>9}")
    for pattern, rate in scenarios:
        def summary(controller):
            runs = [results[controller, pattern, rate, s] for s in SEEDS]
            return mean(r.avg_wait for r in runs), max(r.longest_wait for r in runs)

        fixed, tuned, adaptive = (
            summary(c) for c in (FIXED_GREEN, best[pattern, rate], "adaptive"))
        cells = [f"{w:.1f} ({m:.0f})" for w, m in (fixed, tuned, adaptive)]
        greens = "{}/{} s".format(*best[pattern, rate])
        print(f"{pattern:22}{rate:5.2f}  {cells[0]:>14}{cells[1]:>14} {greens:9}{cells[2]:>14}"
              f"{adaptive[0] / fixed[0] - 1:>9.0%}{adaptive[0] / tuned[0] - 1:>9.0%}")


if __name__ == "__main__":
    main()
