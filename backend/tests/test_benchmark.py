"""The project's main claim: adaptive signals reduce waiting."""

from concurrent.futures import ProcessPoolExecutor
from statistics import mean

import pytest

from ai.fixed_timer import FIXED_GREEN
from benchmark import _simulate

SEEDS = (1, 2, 3)
MINUTES = 10
LONGEST_WAIT_LIMIT = 90  # seconds

# (traffic pattern, rate) -> fixed timing that `python benchmark.py` found to be best
BEST_FIXED = {
    ("balanced", 0.05): (10, 10),
    ("balanced", 0.10): (15, 15),
    ("balanced", 0.15): (30, 30),
    ("east-west 5x busier", 0.05): (10, 20),
    ("east-west 5x busier", 0.10): (10, 30),
    ("east-west 5x busier", 0.15): (10, 45),
}

# Largest share of the 30 s timer's average wait that is allowed. Heavy balanced traffic
# is close to the junction's capacity, so gains are smaller there: 25% over 30 runs, but
# as low as 19% in a short test like this one.
ALLOWED = {scenario: 0.75 for scenario in BEST_FIXED} | {("balanced", 0.15): 0.85}


@pytest.fixture(scope="module")
def results():
    jobs = [
        (controller, *scenario, seed, MINUTES)
        for scenario, best in BEST_FIXED.items()
        for controller in {"adaptive", FIXED_GREEN, best}
        for seed in SEEDS
    ]
    with ProcessPoolExecutor() as pool:
        return dict(zip(jobs, pool.map(_simulate, jobs)))


@pytest.mark.parametrize("scenario", BEST_FIXED, ids=lambda s: f"{s[0]}-{s[1]}")
def test_adaptive_beats_fixed_timers(results, scenario):
    def runs(controller):
        return [results[(controller, *scenario, seed, MINUTES)] for seed in SEEDS]

    adaptive = mean(r.avg_wait for r in runs("adaptive"))
    assert adaptive <= ALLOWED[scenario] * mean(r.avg_wait for r in runs(FIXED_GREEN))
    assert adaptive < mean(r.avg_wait for r in runs(BEST_FIXED[scenario]))
    assert max(r.longest_wait for r in runs("adaptive")) <= LONGEST_WAIT_LIMIT
