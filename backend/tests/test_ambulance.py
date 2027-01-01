"""Ambulance priority (B9 and A1-A5 in MD/FIX_PLAN.md)."""

from statistics import mean

import pytest

from helpers import make_stage1, make_stage2, run, steps
from simulation.vehicle import AMBULANCE


def ambulances(engine):
    return [v for v in engine.active_vehicles() if v.kind == AMBULANCE]


def ambulance_results(make_engine, mode, interval=45):
    waits, others = [], []
    for seed in range(4):
        engine = make_engine(mode, seed=seed, ambulance_interval=interval)
        run(engine, 900)
        waits.append(engine.ambulance_stats)
        others.append(engine.stats()["total"])
    return waits, others


@pytest.mark.parametrize("mode", ["adaptive", "ai"])
@pytest.mark.parametrize("make_engine", [make_stage1, make_stage2])
def test_ambulances_barely_wait(make_engine, mode):
    with_priority, _ = ambulance_results(make_engine, mode)
    without, _ = ambulance_results(make_engine, "fixed")
    assert all(s.passed >= 5 for s in with_priority)
    assert mean(s.avg_wait for s in with_priority) < 2
    assert mean(s.avg_wait for s in without) > 5


@pytest.mark.parametrize("seed", range(6))
def test_priority_starts_at_once_and_ends_once_it_has_crossed(seed):
    engine = make_stage1(seed=seed)
    signal = engine.intersections["main"]
    run(engine, 60)
    assert engine.add_ambulance()
    ambulance = ambulances(engine)[0]
    engine.step()

    direction = signal.emergency
    assert direction is not None
    road = signal.phases[0] if direction in signal.phases[0] else signal.phases[1]
    served_already = signal.phase_state == "green" and signal.phases[signal.phase] == road
    assert served_already or signal.phase_state in ("yellow", "all_red")

    seconds_to_green = 0.0
    while signal.signal_state(direction) != "green":
        engine.step()
        seconds_to_green += 0.1
    assert seconds_to_green <= 5.2  # one yellow and one all-red at most

    while ambulance.position <= signal.approaches[direction].stop_line:
        assert signal.signal_state(direction) == "green"
        engine.step()
    engine.step()
    assert signal.emergency is None
    assert signal.reason != "clearing the way for an ambulance"


def test_signals_change_safely_for_an_ambulance():
    """A3: there is always a yellow and an all-red before the ambulance's green."""
    engine = make_stage1(seed=1, ambulance_interval=30)
    signal = engine.intersections["main"]
    history = [(signal.phase, signal.phase_state.value)]
    for _ in steps(engine, 900):
        now = (signal.phase, signal.phase_state.value)
        if now != history[-1]:
            history.append(now)
    following = {"green": "yellow", "yellow": "all_red", "all_red": "green"}
    for (phase, state), (next_phase, next_state) in zip(history, history[1:]):
        assert next_state == following[state]
        assert phase == next_phase or next_state == "green"


def test_only_one_ambulance_at_a_time():
    engine = make_stage1(seed=1)
    assert engine.add_ambulance()
    assert not engine.add_ambulance()
    run(engine, 5)
    assert len(ambulances(engine)) == 1
    run(engine, 120)
    assert engine.add_ambulance()


@pytest.mark.parametrize("mode", ["adaptive", "ai"])
def test_other_traffic_is_not_starved(mode):
    """A4: the other road used to stay red long after the ambulance had gone."""
    _, others = ambulance_results(make_stage1, mode)
    assert max(s.longest_wait for s in others) <= 90
