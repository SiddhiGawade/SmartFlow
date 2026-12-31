"""Helpers shared by the simulation tests."""

from simulation.engine import SimulationConfig
from simulation.stage1 import Stage1Engine
from simulation.stage2 import Stage2Engine


def make_stage1(mode="adaptive", spawn_rate=Stage1Engine.default_spawn_rate, **config):
    return Stage1Engine(SimulationConfig(ai_mode=mode, spawn_rate=spawn_rate, **config))


def make_stage2(mode="adaptive", spawn_rate=Stage2Engine.default_spawn_rate, **config):
    return Stage2Engine(SimulationConfig(ai_mode=mode, spawn_rate=spawn_rate, **config))


def set_weight(engine, group, weight):
    """Change how much traffic one group of vehicles gets."""
    for source in engine.spawner.sources:
        if source.group == group:
            source.weight = weight


def steps(engine, seconds):
    """Run the simulation, yielding after every step."""
    for _ in range(round(seconds / engine.config.tick_rate)):
        engine.step()
        yield engine


def run(engine, seconds):
    for _ in steps(engine, seconds):
        pass
