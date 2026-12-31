"""
Random vehicle arrivals.
"""

import random
from dataclasses import dataclass
from typing import Callable, List, Optional

from simulation.road import Lane, Turn
from simulation.vehicle import Vehicle


@dataclass
class Source:
    """A place where vehicles enter the simulation."""

    lane: Lane
    group: str                      # statistics group for its vehicles
    weight: float                   # traffic relative to the simulation's spawn rate
    min_speed: float                # drivers' preferred speeds, km/h
    max_speed: float
    choose_turn: Optional[Callable[[random.Random], Optional[Turn]]] = None


class VehicleSpawner:
    """
    Random arrivals from a set of sources.

    Each spawner has its own random generator, so two simulations with the same
    seed receive exactly the same traffic whatever their signals do.
    """

    def __init__(self, sources: List[Source], seed: Optional[int] = None):
        self.sources = sources
        self._random = random.Random(seed)

    def spawn(self, spawn_rate: float, dt: float):
        """
        Add the vehicles that arrive during the next dt seconds.

        spawn_rate: average vehicles per second for a source with weight 1.
        """
        for source in self.sources:
            if self._random.random() < spawn_rate * source.weight * dt:
                speed = self._random.uniform(source.min_speed / 3.6, source.max_speed / 3.6)
                turn = source.choose_turn(self._random) if source.choose_turn else None
                source.lane.backlog.append(Vehicle(source.group, speed, turn=turn))
