"""Rules that must hold on every step of every simulation."""

import pytest

from helpers import make_stage1, make_stage2, run, steps
from simulation.comparison import Comparison
from simulation.road import JUNCTION_LENGTH, TURN_ENTRY
from simulation.vehicle import ACCELERATION, AMBULANCE, MAX_BRAKING, VEHICLE_LENGTH

HEAVY = {make_stage1: 0.2, make_stage2: 0.3}  # more traffic than the roads can carry

ENGINES = [
    pytest.param(make, mode, seed, heavy, id=f"{name}-{mode}-{seed}{'-heavy' * heavy}")
    for name, make in (("stage1", make_stage1), ("stage2", make_stage2))
    for mode in ("fixed", "adaptive")
    for seed, heavy in ((1, False), (2, False), (3, True))
]


def build(make_engine, mode, seed, heavy):
    settings = {"spawn_rate": HEAVY[make_engine]} if heavy else {}
    return make_engine(mode, seed=seed, ambulance_interval=60, **settings)


@pytest.mark.parametrize("make_engine,mode,seed,heavy", ENGINES)
def test_vehicles_never_collide_or_jump(make_engine, mode, seed, heavy):
    engine = build(make_engine, mode, seed, heavy)
    dt = engine.config.tick_rate
    speeds = {}
    for _ in steps(engine, 600):
        now = {}
        for lane in engine.lanes:
            for ahead, behind in zip(lane.vehicles, lane.vehicles[1:]):
                assert behind.position <= ahead.rear + 1e-6, "collision"
            for v in lane.vehicles:
                now[v.vehicle_id] = v.speed
                change = (v.speed - speeds.get(v.vehicle_id, v.speed)) / dt
                assert -MAX_BRAKING - 1e-6 <= change <= ACCELERATION + 1e-6, "sudden jump"
        speeds = now


@pytest.mark.parametrize("make_engine,mode,seed,heavy", ENGINES)
def test_nobody_runs_a_red_light(make_engine, mode, seed, heavy):
    engine = build(make_engine, mode, seed, heavy)
    crossings = [(i, d, a) for i in engine.intersections.values() for d, a in i.approaches.items()]
    crossed = 0
    for _ in range(round(600 / engine.config.tick_rate)):
        red = [
            [v for v in a.vehicles] for i, d, a in crossings if i.signal_state(d) == "red"
        ]
        green = sum(len(a.vehicles) for i, d, a in crossings if i.signal_state(d) != "red")
        lines = {
            v.vehicle_id: a.stop_line
            for i, d, a in crossings if i.signal_state(d) == "red" for v in a.vehicles
        }
        lanes = {v.vehicle_id: a.lane for _, _, a in crossings for v in a.vehicles}
        engine.step()
        crossed += green
        for group in red:
            for v in group:
                assert v in lanes[v.vehicle_id].vehicles, "turned on red"
                assert v.position <= lines[v.vehicle_id], "crossed on red"
    assert crossed > 0


@pytest.mark.parametrize("make_engine,mode,seed,heavy", ENGINES)
def test_crossing_roads_never_meet_in_the_junction(make_engine, mode, seed, heavy):
    engine = build(make_engine, mode, seed, heavy)
    middle = JUNCTION_LENGTH / 2
    for _ in steps(engine, 600):
        for signal in engine.intersections.values():
            roads = {
                direction in signal.phases[0]
                for direction, approach in signal.approaches.items()
                for v in approach.lane.vehicles
                if v.turning_from is None and v.rear < approach.stop_line + middle < v.position
            }
            assert len(roads) < 2
            green = {d for d in signal.approaches if signal.signal_state(d) == "green"}
            assert green in (set(), set(signal.phases[0]), set(signal.phases[1]))


@pytest.mark.parametrize("make_engine,mode,seed,heavy", ENGINES)
def test_every_vehicle_is_accounted_for(make_engine, mode, seed, heavy):
    engine = build(make_engine, mode, seed, heavy)
    run(engine, 600)
    total = engine.stats()["total"]
    active = [v for v in engine.active_vehicles() if v.kind != AMBULANCE]
    assert total.passed > 0
    assert total.spawned == total.passed + len(active)


@pytest.mark.parametrize("make_engine", [make_stage1, make_stage2])
def test_same_seed_gives_same_result(make_engine):
    results = []
    for _ in range(2):
        engine = make_engine(seed=7)
        run(engine, 300)
        results.append(engine.stats())
    assert results[0] == results[1]


@pytest.mark.parametrize("make_engine", [make_stage1, make_stage2])
def test_both_modes_receive_the_same_traffic(make_engine):
    spawned = set()
    for mode in ("fixed", "adaptive"):
        engine = make_engine(mode, seed=7)
        run(engine, 300)
        spawned.add(engine.stats()["total"].spawned)
    assert len(spawned) == 1


def test_signal_timing_does_not_depend_on_step_size():
    """Timers are in seconds, so a finer step must not change the fixed cycle."""
    for tick_rate in (0.05, 0.1, 0.2):
        engine = make_stage1("fixed", tick_rate=tick_rate, seed=1)
        signal = engine.intersections["main"]
        run(engine, 29)
        assert (signal.phase, signal.phase_state) == (0, "green")
        run(engine, 2)
        assert (signal.phase, signal.phase_state) == (0, "yellow")
        run(engine, 5)
        assert (signal.phase, signal.phase_state) == (1, "green")


# ── Stage 2: highway ──────────────────────────────────────


def test_b6_highway_traffic_reaches_every_crossing():
    """B6: highway vehicles used to vanish after their first crossing."""
    engine = make_stage2(seed=1)
    seen = set()
    for _ in steps(engine, 300):
        for name, signal in engine.intersections.items():
            for direction in ("highway_east", "highway_west"):
                if signal.approaches[direction].vehicles:
                    seen.add((name, direction))
    assert len(seen) == 6


def test_vehicles_turn_on_and_off_the_highway():
    engine = make_stage2(seed=1)
    turns, on_corner = set(), {}
    for _ in steps(engine, 600):
        for lane in engine.lanes:
            for v in lane.vehicles:
                if v.turning_from is not None:
                    turns.add((v.turning_from.lane_id.split("_")[0], lane.lane_id.split("_")[0]))
                    start = max(s for s in lane.stop_lines if s < v.position)
                    assert TURN_ENTRY <= v.position - start + 1e-6 <= JUNCTION_LENGTH + 2
                    on_corner[v.vehicle_id] = True
    assert turns == {("highway", "service"), ("service", "highway")}
    assert len(on_corner) > 20


def test_turning_vehicle_leaves_room_for_the_one_behind():
    """A turning vehicle still blocks the lane it is leaving."""
    engine = make_stage2(seed=2)
    for _ in steps(engine, 600):
        for lane in engine.lanes:
            for v, turn in lane.corners:
                if v.turning_from is not lane:
                    continue
                rear = lane.stop_lines[turn.at] + v.position - turn.start - VEHICLE_LENGTH
                behind = [o for o in lane.vehicles if o.position <= rear + VEHICLE_LENGTH]
                assert all(o.position <= rear + 1e-6 for o in behind)


@pytest.mark.parametrize("make", [make_stage1, make_stage2])
@pytest.mark.parametrize("seed", range(5))
def test_a_run_can_begin_with_traffic(make, seed):
    engine = make(seed=seed)
    engine.prefill()
    assert engine.active_vehicles()
    for lane in engine.lanes:
        for ahead, behind in zip(lane.vehicles, lane.vehicles[1:]):
            assert behind.position <= ahead.rear - 15
    # It is moving traffic: nobody has waited, and nobody has to brake hard at once
    assert engine.stats()["total"].avg_wait == 0
    for _ in steps(engine, 60):
        for lane in engine.lanes:
            for ahead, behind in zip(lane.vehicles, lane.vehicles[1:]):
                assert behind.position <= ahead.rear


def test_comparison_uses_the_same_vehicles_without_a_seed():
    comparisons = [Comparison() for _ in range(2)]
    for comparison in comparisons:
        comparison.prefill()
        for _ in range(3000):
            comparison.step()
        spawned = {e.stats()["total"].spawned for e in comparison.engines.values()}
        assert len(spawned) == 1
        waits = {e.stats()["total"].avg_wait for e in comparison.engines.values()}
        assert len(waits) == 2  # the signals do differ
    assert comparisons[0].config.seed != comparisons[1].config.seed
