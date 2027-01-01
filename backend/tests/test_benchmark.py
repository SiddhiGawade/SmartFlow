"""The project's main claim: the adaptive rules reduce waiting. The AI, kept for comparison, must too."""

import json
from concurrent.futures import ProcessPoolExecutor
from statistics import mean

import pytest

from benchmark import (
    AMBULANCE_SCENARIO, OUTPUT, SCENARIOS, SEEDS as ALL_SEEDS, SMART, STANDARD_TIMER, run_job,
    summarise,
)

pytestmark = pytest.mark.xdist_group("benchmark")

SEEDS = (1, 2, 3)
MINUTES = 10
LONGEST_WAIT_LIMIT = 90  # seconds

# On a nearly full highway, a vehicle waiting to turn onto it blocks those behind it
LONGEST_WAIT_EXCEPTIONS = {("stage2", "balanced", 0.20): 180}

# Largest share of the standard timer's average wait that is allowed. Close to a road's
# capacity gains are smaller (24% and 16% in the full benchmark), and they vary more in a
# short test like this one.
ALLOWED = {
    ("stage1", "balanced", 0.15): 0.85,
    ("stage2", "balanced", 0.20): 0.95,
}


@pytest.fixture(scope="module")
def results():
    jobs = [
        (controller, scenario, seed, MINUTES)
        for scenario in SCENARIOS
        for controller in (*SMART, STANDARD_TIMER[scenario.stage])
        for seed in SEEDS
    ]
    with ProcessPoolExecutor(4) as pool:
        return dict(zip(jobs, pool.map(run_job, jobs)))


@pytest.mark.parametrize("mode", SMART)
@pytest.mark.parametrize("scenario", SCENARIOS, ids=lambda s: f"{s.stage}-{s.traffic}-{s.rate}")
def test_beats_the_standard_timer(results, scenario, mode):
    def runs(controller):
        return [results[controller, scenario, seed, MINUTES][0] for seed in SEEDS]

    smart = mean(r.avg_wait for r in runs(mode))
    fixed = mean(r.avg_wait for r in runs(STANDARD_TIMER[scenario.stage]))
    key = (scenario.stage, scenario.traffic, scenario.rate)
    assert smart <= ALLOWED.get(key, 0.75) * fixed
    limit = LONGEST_WAIT_EXCEPTIONS.get(key, LONGEST_WAIT_LIMIT)
    assert max(r.longest_wait for r in runs(mode)) <= limit


@pytest.mark.parametrize("mode", SMART)
def test_published_results_match_the_code(mode):
    """If this fails, run `python benchmark.py` to refresh the Analytics page's numbers."""
    published = json.loads(OUTPUT.read_text(encoding="utf-8"))
    scenario = SCENARIOS[1]
    row = published["scenarios"][1]
    jobs = [(c, s, seed) for c, s in ((mode, scenario), (mode, AMBULANCE_SCENARIO))
            for seed in ALL_SEEDS]
    with ProcessPoolExecutor(4) as pool:
        runs = list(pool.map(run_job, jobs))
    split = len(ALL_SEEDS)
    traffic = summarise([r[0] for r in runs[:split]])
    ambulances = summarise([r[1] for r in runs[split:]])
    # Not exact: operating systems round some calculations differently
    assert traffic["avg_wait"] == pytest.approx(row[mode]["avg_wait"], rel=0.05)
    assert ambulances["avg_wait"] == pytest.approx(
        published["ambulance"][mode]["avg_wait"], abs=0.2)
