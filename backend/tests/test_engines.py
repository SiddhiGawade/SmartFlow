"""Rules that must hold on every step of either simulation."""

import pytest

from helpers import make_stage1, make_stage2, run
from simulation.engine import JUNCTION_LENGTH
from simulation.vehicle import ACCELERATION, MAX_BRAKING, VEHICLE_LENGTH

ENGINES = [
    pytest.param(make, mode, seed, id=f"{name}-{mode}-{seed}")
    for name, make in (("stage1", make_stage1), ("stage2", make_stage2))
    for mode in ("fixed", "adaptive")
    for seed in (1, 2)
]


def intersections(engine):
    return list(engine.crossings.values()) if hasattr(engine, "crossings") else [engine.intersection]


@pytest.mark.parametrize("make_engine,mode,seed", ENGINES)
def test_traffic_is_safe_and_consistent(make_engine, mode, seed):
    engine = make_engine(mode, seed=seed)
    dt = engine.config.tick_rate
    before = {}

    for _ in range(round(600 / dt)):
        red_before = {
            id(lane): crossing.signal_state(d) == "red"
            for crossing in intersections(engine) for d, lane in crossing.lanes.items()
        }
        engine.step()
        now = {}

        for crossing in intersections(engine):
            for direction, lane in crossing.lanes.items():
                for ahead, behind in zip(lane.vehicles, lane.vehicles[1:]):
                    assert behind.position <= ahead.position - VEHICLE_LENGTH + 1e-6, "collision"

                for v in lane.vehicles:
                    now[v.vehicle_id] = (v.position, v.speed)
                    old_position, old_speed = before.get(v.vehicle_id, (v.position, v.speed))
                    if old_position <= lane.stop_line < v.position:
                        assert not red_before[id(lane)], "crossed on red"
                    change = (v.speed - old_speed) / dt
                    assert -MAX_BRAKING - 1e-6 <= change <= ACCELERATION + 1e-6, "sudden jump"
            green = {d for d in crossing.lanes if crossing.signal_state(d) == "green"}
            assert green in (set(), set(crossing.phases[0]), set(crossing.phases[1]))
        before = now

    stats = engine.get_state()["stats"]
    assert stats["total_passed"] > 0
    assert stats["total_spawned"] == stats["total_passed"] + stats["active_vehicles"]


@pytest.mark.parametrize("make_engine,mode,seed", ENGINES)
def test_crossing_roads_never_share_the_middle_of_the_junction(make_engine, mode, seed):
    engine = make_engine(mode, seed=seed)
    middle = JUNCTION_LENGTH / 2

    for _ in range(round(600 / engine.config.tick_rate)):
        engine.step()
        for crossing in intersections(engine):
            phases = {
                direction in crossing.phases[0]
                for direction, lane in crossing.lanes.items()
                for v in lane.vehicles
                if v.position - VEHICLE_LENGTH < lane.stop_line + middle < v.position
            }
            assert len(phases) < 2, "vehicles from both roads in the middle of the junction"


@pytest.mark.parametrize("make_engine", [make_stage1, make_stage2])
def test_same_seed_gives_same_result(make_engine):
    results = []
    for _ in range(2):
        engine = make_engine("adaptive", seed=7)
        run(engine, 300)
        results.append(engine.get_state()["stats"])
    assert results[0] == results[1]


@pytest.mark.parametrize("make_engine", [make_stage1, make_stage2])
def test_both_modes_receive_the_same_traffic(make_engine):
    spawned = set()
    for mode in ("fixed", "adaptive"):
        engine = make_engine(mode, seed=7)
        run(engine, 300)
        spawned.add(engine.get_state()["stats"]["total_spawned"])
    assert len(spawned) == 1


def test_signal_timing_does_not_depend_on_step_size():
    """Timers are in seconds, so a finer step must not change the fixed cycle."""
    switches = []
    for tick_rate in (0.05, 0.1, 0.2):
        engine = make_stage1("fixed", tick_rate=tick_rate, seed=1)
        run(engine, 29)
        assert engine.intersection.phase_state == "green"
        run(engine, 2)
        assert engine.intersection.phase_state == "yellow"
        run(engine, 5)
        switches.append((engine.intersection.phase, engine.intersection.phase_state.value))
    assert switches == [(1, "green")] * 3
