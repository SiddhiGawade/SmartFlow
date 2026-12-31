"""
Signal behaviour that Phase 1 fixed. Each test names the bug it guards against
(IDs are from MD/FIX_PLAN.md).
"""

import pytest

from helpers import green_periods, make_stage1, make_stage2, run


def phase_history(engine, seconds, crossing):
    """One entry per step: (time, {direction: signal state})."""
    dt = engine.config.tick_rate
    history = []
    for i in range(round(seconds / dt)):
        signals = engine.tick()["intersections"][crossing]["signals"]
        history.append((i * dt, {d: s["state"] for d, s in signals.items()}))
    return history


def test_b2_adaptive_does_not_copy_the_fixed_timer():
    """B2: on balanced traffic the AI made exactly the fixed timer's decisions."""
    greens = {}
    for mode in ("fixed", "adaptive"):
        engine = make_stage1(mode, spawn_rate=0.1, seed=1)
        greens[mode] = green_periods(phase_history(engine, 600, "main"), "north")
    assert greens["fixed"] != greens["adaptive"]


def test_b3_queue_ignores_vehicles_past_the_stop_line():
    """B3: vehicles that had already crossed still counted as demand."""
    engine = make_stage1("adaptive", spawn_rate=0.1, seed=1)
    crossed_seen = 0
    for _ in range(round(300 / engine.config.tick_rate)):
        state = engine.tick()
        lanes = state["intersections"]["main"]["lanes"]
        for direction, lane in lanes.items():
            on_lane = [v for v in state["vehicles"].values() if v["direction"] == direction]
            # Positions are rounded, so one exactly at the line may be on either side
            before = sum(v["position"] < engine.config.stop_line for v in on_lane)
            at_line = sum(v["position"] == engine.config.stop_line for v in on_lane)
            crossed_seen += len(on_lane) - before - at_line
            assert before <= lane["queue_length"] <= before + at_line
    assert crossed_seen > 0


def test_b4_green_is_extended_without_a_yellow():
    """B4: a road kept its green but was still shown yellow in between."""
    engine = make_stage1("adaptive", spawn_rate=0.1, seed=1)
    engine.spawner.set_direction_weights({"north": 1, "south": 1, "east": 0, "west": 0})
    history = phase_history(engine, 600, "main")
    assert all(signals["north"] == "green" for _, signals in history)


def test_b5_highway_keeps_green_when_service_road_is_empty():
    """B5: the highway controller had the same faults as the Stage 1 one."""
    engine = make_stage2("adaptive", highway_spawn_rate=0.1, service_spawn_rate=0.0, seed=1)
    history = phase_history(engine, 600, "crossing_0")
    assert all(signals["highway_east"] == "green" for _, signals in history)


@pytest.mark.parametrize("seed", range(3))
def test_b5_service_road_is_served_quickly_when_highway_is_quiet(seed):
    engine = make_stage2("adaptive", highway_spawn_rate=0.01, service_spawn_rate=0.03, seed=seed)
    run(engine, 1200)
    assert engine.get_state()["stats"]["service_avg_wait"] < 5
