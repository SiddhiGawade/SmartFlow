"""
Compare the AI and the adaptive rules with fixed timers on identical traffic.

    python benchmark.py

Prints the results and saves them for the website's Analytics page.

"Best fixed" is the fixed timing that performs best for each traffic pattern, found
by trying every sensible combination in GREEN_OPTIONS. It is a much tougher opponent than the
standard timer, because real fixed signals cannot be re-tuned for every situation.
"""

import json
import os
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from itertools import product
from pathlib import Path
from statistics import mean
from typing import Optional, Tuple, Union

from ai.fixed_timer import FIXED_GREEN, FIXED_HIGHWAY_GREEN, FixedTimerController
from simulation.engine import SimulationConfig, TrafficStats
from simulation.stage1 import Stage1Engine
from simulation.stage2 import Stage2Engine

OUTPUT = Path(__file__).parent.parent / "frontend" / "src" / "data" / "benchmark.json"

ENGINES = {"stage1": Stage1Engine, "stage2": Stage2Engine}
STANDARD_TIMER = {"stage1": FIXED_GREEN, "stage2": FIXED_HIGHWAY_GREEN}

SEEDS = tuple(range(1, 11))
MINUTES = 15
TUNING_SEEDS = (101, 102)       # picks "best fixed" on different traffic from the test
TUNING_MINUTES = 8
GREEN_OPTIONS = (10, 15, 20, 30, 45, 60)

Controller = Union[str, Tuple[float, float]]  # "ai", "adaptive", or fixed green times
SMART = ("ai", "adaptive")


def timings_to_try(scenario: "Scenario"):
    """Fixed timings worth testing: the busier road never gets the shorter green."""
    for first, second in product(GREEN_OPTIONS, repeat=2):
        if scenario.stage == "stage2":
            sensible = first >= second
        elif scenario.traffic == "balanced":
            sensible = first == second
        else:
            sensible = first <= second
        if sensible:
            yield first, second


@dataclass(frozen=True)
class Scenario:
    stage: str
    traffic: str
    rate: float   # vehicles per second on a normal lane
    ambulance_interval: Optional[float] = None


SCENARIOS = (
    *(Scenario("stage1", traffic, rate)
      for traffic in ("balanced", "east_west_heavy") for rate in (0.05, 0.10, 0.15)),
    *(Scenario("stage2", "balanced", rate) for rate in (0.10, 0.15, 0.20)),
)
AMBULANCE_SCENARIO = Scenario("stage1", "balanced", 0.10, ambulance_interval=60)


def simulate(controller: Controller, scenario: Scenario, seed: int, minutes: float = MINUTES):
    """Run one simulation. Returns statistics for all traffic and for ambulances."""
    engine = ENGINES[scenario.stage](SimulationConfig(
        ai_mode=controller if controller in SMART else "fixed",
        traffic=scenario.traffic, spawn_rate=scenario.rate, seed=seed,
        ambulance_interval=scenario.ambulance_interval,
    ))
    if controller not in SMART:
        engine.controller = FixedTimerController(controller)
    for _ in range(round(minutes * 60 / engine.config.tick_rate)):
        engine.step()
    return engine.stats()["total"], engine.ambulance_stats


def run_job(job) -> Tuple[TrafficStats, TrafficStats]:
    return simulate(*job)


def summarise(runs) -> dict:
    return {
        "avg_wait": round(mean(r.avg_wait for r in runs), 1),
        "longest_wait": round(max(r.longest_wait for r in runs)),
    }


def main():
    with ProcessPoolExecutor(max(1, (os.cpu_count() or 2) - 2)) as pool:
        def run_all(jobs):
            jobs = list(dict.fromkeys(jobs))
            return dict(zip(jobs, pool.map(run_job, jobs, chunksize=2)))

        tuning = run_all(
            (greens, scenario, seed, TUNING_MINUTES)
            for scenario in SCENARIOS
            for greens in timings_to_try(scenario)
            for seed in TUNING_SEEDS
        )
        best = {
            scenario: min(timings_to_try(scenario), key=lambda greens: mean(
                tuning[greens, scenario, s, TUNING_MINUTES][0].avg_wait for s in TUNING_SEEDS))
            for scenario in SCENARIOS
        }
        results = run_all(
            (controller, scenario, seed)
            for scenario in (*SCENARIOS, AMBULANCE_SCENARIO)
            for controller in dict.fromkeys(
                (*SMART, STANDARD_TIMER[scenario.stage],
                 best.get(scenario, STANDARD_TIMER[scenario.stage])))
            for seed in SEEDS
        )

    def summary(controller, scenario, ambulances=0):
        return summarise([results[controller, scenario, s][ambulances] for s in SEEDS])

    report = {
        "runs": len(SEEDS),
        "minutes": MINUTES,
        "scenarios": [
            {
                "stage": s.stage, "traffic": s.traffic, "rate": s.rate,
                "fixed": {**summary(STANDARD_TIMER[s.stage], s),
                          "greens": STANDARD_TIMER[s.stage]},
                "best_fixed": {**summary(best[s], s), "greens": best[s]},
                **{name: summary(name, s) for name in SMART},
            }
            for s in SCENARIOS
        ],
        "ambulance": {
            "interval": AMBULANCE_SCENARIO.ambulance_interval,
            "rate": AMBULANCE_SCENARIO.rate,
            "fixed": summary(FIXED_GREEN, AMBULANCE_SCENARIO, ambulances=1),
            **{name: summary(name, AMBULANCE_SCENARIO, ambulances=1) for name in SMART},
        },
    }
    OUTPUT.parent.mkdir(exist_ok=True)
    OUTPUT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8", newline="\n")
    print_report(report)


def print_report(report: dict):
    def cell(result):
        return f"{result['avg_wait']:.1f} ({result['longest_wait']})"

    print(f"Average wait in seconds (longest wait). "
          f"{report['runs']} runs of {report['minutes']} minutes each.\n")
    print(f"{'scenario':32}{'standard timer':>16}{'best fixed timer':>28}{'adaptive':>12}"
          f"{'AI':>12}{'vs standard':>13}{'vs rules':>10}")
    for row in report["scenarios"]:
        wait = row["ai"]["avg_wait"]
        greens = "{:.0f}/{:.0f} s".format(*row["best_fixed"]["greens"])
        print(f"{row['stage'] + ' ' + row['traffic']:26}{row['rate']:6.2f}"
              f"{cell(row['fixed']):>16}{cell(row['best_fixed']):>18}{greens:>10}"
              f"{cell(row['adaptive']):>12}{cell(row['ai']):>12}"
              f"{wait / row['fixed']['avg_wait'] - 1:>13.0%}"
              f"{wait / row['adaptive']['avg_wait'] - 1:>10.0%}")
    ambulance = report["ambulance"]
    print(f"\nAmbulances: {cell(ambulance['fixed'])} with the fixed timer, "
          f"{cell(ambulance['ai'])} with priority")


if __name__ == "__main__":
    main()
