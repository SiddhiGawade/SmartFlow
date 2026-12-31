"""
Signal behaviour fixed in Phase 1. Each test names the bug it guards against
(IDs are from MD/FIX_PLAN.md).
"""

import pytest

from helpers import make_stage1, make_stage2, run, set_weight, steps


def test_b2_adaptive_does_not_copy_the_fixed_timer():
    """B2: on balanced traffic the AI made exactly the fixed timer's decisions."""
    greens = {}
    for mode in ("fixed", "adaptive"):
        engine = make_stage1(mode, spawn_rate=0.1, seed=1)
        signal = engine.intersections["main"]
        states = [signal.signal_state("north") for _ in steps(engine, 600)]
        greens[mode] = [
            i for i in range(1, len(states)) if states[i] == "green" != states[i - 1]
        ]
    assert greens["fixed"] and greens["fixed"] != greens["adaptive"]


def test_b3_demand_ignores_vehicles_past_the_stop_line():
    """B3: vehicles that had already crossed still counted as demand."""
    engine = make_stage1(spawn_rate=0.1, seed=1)
    signal = engine.intersections["main"]
    crossed_seen = 0
    for _ in steps(engine, 300):
        for direction, approach in signal.approaches.items():
            lane = approach.lane
            before = [v for v in lane.vehicles if v.position <= approach.stop_line]
            crossed_seen += len(lane.vehicles) - len(before)
            state = signal.get_state(engine.controller)
            assert state["approaching"][direction] == len(before) + len(lane.backlog)
    assert crossed_seen > 0


def test_b4_green_is_extended_without_a_yellow():
    """B4: a road kept its green but was still shown yellow in between."""
    engine = make_stage1(spawn_rate=0.1, seed=1)
    set_weight(engine, "east", 0)
    set_weight(engine, "west", 0)
    signal = engine.intersections["main"]
    assert all(signal.signal_state("north") == "green" for _ in steps(engine, 600))


def test_b5_highway_keeps_green_when_service_roads_are_empty():
    """B5: the highway controller had the same faults as the Stage 1 one."""
    engine = make_stage2(spawn_rate=0.1, seed=1)
    set_weight(engine, "service", 0)
    for _ in steps(engine, 600):
        for signal in engine.intersections.values():
            assert signal.signal_state("highway_east") == "green"


@pytest.mark.parametrize("seed", range(3))
def test_b5_service_road_is_served_quickly_when_highway_is_quiet(seed):
    engine = make_stage2(spawn_rate=0.03, seed=seed)
    set_weight(engine, "highway", 0.2)
    set_weight(engine, "service", 1)
    run(engine, 1200)
    assert engine.stats()["service"].avg_wait < 6
