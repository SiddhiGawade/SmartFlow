"""Helpers shared by the simulation tests."""

from simulation.engine import SimulationConfig, SimulationEngine
from simulation.highway_engine import HighwaySimulationEngine, HwySimulationConfig


def make_stage1(mode, **config):
    return SimulationEngine(SimulationConfig(ai_mode=mode, **config))


def make_stage2(mode, **config):
    return HighwaySimulationEngine(HwySimulationConfig(ai_mode=mode, **config))


def run(engine, seconds):
    for _ in range(round(seconds / engine.config.tick_rate)):
        engine.step()


def green_periods(history, direction):
    """Start times of each green for one direction."""
    starts, was_green = [], False
    for time, signals in history:
        is_green = signals[direction] == "green"
        if is_green and not was_green:
            starts.append(round(time, 1))
        was_green = is_green
    return starts
