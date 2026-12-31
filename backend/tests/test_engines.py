"""Invariants that must hold on every tick of either simulation."""

import random

import pytest

from ai.fixed_timer import FixedTimerController
from ai.highway_rule_based import HighwayRuleBasedController
from ai.rule_based import RuleBasedController
from simulation.engine import SimulationEngine
from simulation.highway_engine import HighwaySimulationEngine


def stage1(controller):
    engine = SimulationEngine()
    engine.ai_controller = controller
    engine.create_default_intersection()
    return engine


def stage2(controller):
    engine = HighwaySimulationEngine()
    engine.ai_controller = controller
    engine.create_highway_crossings()
    return engine


ENGINES = [
    pytest.param(lambda: stage1(FixedTimerController()), {"north", "south"}, id="stage1-fixed"),
    pytest.param(lambda: stage1(RuleBasedController()), {"north", "south"}, id="stage1-rule-based"),
    pytest.param(
        lambda: stage2(HighwayRuleBasedController()), {"highway_east", "highway_west"}, id="stage2"
    ),
]


@pytest.mark.parametrize("make_engine,first_phase", ENGINES)
def test_engine_invariants(make_engine, first_phase):
    random.seed(1)
    engine = make_engine()
    for _ in range(600):
        state = engine.tick()
        stats = state["stats"]
        assert stats["total_spawned"] == stats["total_passed"] + stats["active_vehicles"]
        for crossing in state["intersections"].values():
            moving = {d for d, s in crossing["signals"].items() if s["state"] != "red"}
            assert moving <= first_phase or not (moving & first_phase), "conflicting signals"
    assert stats["total_passed"] > 0
