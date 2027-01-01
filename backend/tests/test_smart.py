"""The AI controller: the rules around it must hold whatever the network answers."""

import copy
import math
import random

import pytest

from ai.network import Network
from ai.smart import OPTIONS, SmartController, features, load_policy
from helpers import make_stage1, make_stage2, run, set_weight, steps
from simulation.camera import CAMERA_RANGE

STAGES = [make_stage1, make_stage2]


def always(option):
    return lambda values: [0.0 if i == option else 1.0 for i in range(len(OPTIONS))]


def at_random():
    rng = random.Random(1)
    return lambda values: [rng.random() for _ in OPTIONS]


POLICIES = {
    "never ends a green": always(3),
    "always ends a green": always(0),
    "random": at_random(),
}


def with_policy(make, policy, **config):
    engine = make("ai", **config)
    engine.controller = SmartController(rules=engine.controller.rules, policy=policy)
    return engine


@pytest.mark.parametrize("make", STAGES)
@pytest.mark.parametrize("name", POLICIES)
def test_rules_hold_whatever_the_ai_says(make, name):
    engine = with_policy(make, POLICIES[name], seed=4)
    rules = engine.controller.rules
    green = {key: 0.0 for key in engine.intersections}
    states = {key: "green" for key in engine.intersections}
    for _ in steps(engine, 900):
        for key, junction in engine.intersections.items():
            state = junction.phase_state.value
            if state == "green":
                green[key] = junction.elapsed
                assert junction.conflict_time <= rules[junction.phase].max_green + 0.11
            elif states[key] == "green":
                assert green[key] >= rules[junction.phase].min_green - 0.11
            states[key] = state


@pytest.mark.parametrize("make", STAGES)
def test_a_green_nobody_uses_ends(make):
    """Even if the AI would keep it for ever."""
    engine = with_policy(make, always(3), seed=2)
    for _ in steps(engine, 900):
        for junction in engine.intersections.values():
            assert junction.wasting < 5.5  # at most the minimum green


def test_a_vehicle_that_has_waited_long_gets_through():
    """Even if the AI would end every green as soon as it may."""
    engine = with_policy(make_stage1, always(0), seed=3, spawn_rate=0.15, traffic="east_west_heavy")
    held = 0
    for _ in steps(engine, 600):
        junction = engine.intersections["main"]
        held += junction.reason == "a vehicle here has waited long"
    assert held > 0
    assert engine.stats()["total"].longest_wait < 120


def test_an_answer_that_makes_no_sense_is_ignored():
    results = []
    for policy in (lambda v: [math.nan] * 4, lambda v: [1.0], None):
        engine = make_stage1("ai", seed=3)
        engine.controller.policy = policy
        run(engine, 300)
        results.append(engine.stats()["total"])
    assert results[0].passed > 0 and results[0] == results[1] == results[2]


def test_a_missing_model_does_not_stop_the_site():
    assert load_policy("no such model") is None


@pytest.mark.parametrize("mode", ["adaptive", "ai"])
@pytest.mark.parametrize("make", STAGES)
def test_the_signal_only_knows_what_the_cameras_see(make, mode):
    """The counts on the screen must be the ones behind the decision."""
    engine = make(mode, seed=6)
    checked = 0
    for _ in steps(engine, 200):
        for junction in engine.intersections.values():
            state = junction.get_state(engine.controller)
            for direction, approach in junction.approaches.items():
                near = [v for v in approach.vehicles
                        if approach.stop_line - v.position < CAMERA_RANGE]
                assert state["seen"][direction] == len(near)
                assert junction.cameras[direction].picture().vehicles == len(near)
                checked += len(approach.vehicles) > len(near)
            view = junction.view(engine.controller.sight)
            assert view.current.vehicles + view.other.vehicles == sum(state["seen"].values())
    assert checked > 100


@pytest.mark.parametrize("make", STAGES)
def test_the_trained_models_fit_the_controller(make):
    engine = make("ai", seed=1)
    policy = engine.controller.policy
    assert isinstance(policy, Network)
    for _ in steps(engine, 120):
        for junction in engine.intersections.values():
            values = features(junction.view(engine.controller.sight))
            costs = policy(values)
            assert len(costs) == len(OPTIONS) and all(map(math.isfinite, costs))
            assert all(-1 <= value <= 12 for value in values)


def test_choices_are_reported():
    engine = make_stage1("ai", spawn_rate=0.15, seed=1)
    seen = set()
    for _ in steps(engine, 600):
        state = engine.intersections["main"].get_state(engine.controller)
        if state["choice"]:
            seen.add(state["choice"]["seconds"])
            if state["reason"].startswith("ai "):
                assert state["phase_state"] != "red"
    assert len(seen) >= 2


def test_a_green_stays_when_the_other_road_is_empty():
    engine = make_stage1("ai", seed=1)
    set_weight(engine, "east", 0)
    set_weight(engine, "west", 0)
    signal = engine.intersections["main"]
    assert all(signal.signal_state("north") == "green" for _ in steps(engine, 300))


@pytest.mark.parametrize("make", STAGES)
def test_an_engine_can_be_copied(make):
    """Training tries every option on a copy, so a copy must behave like the original."""
    engine = make("ai", seed=9)
    run(engine, 90)
    twin = copy.deepcopy(engine)
    for each in (engine, twin):
        run(each, 200)
    assert engine.stats() == twin.stats()
