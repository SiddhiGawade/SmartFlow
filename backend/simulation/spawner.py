"""
Random vehicle arrivals.
"""

import random
from dataclasses import dataclass
from typing import Callable, List, Optional

from simulation.road import Lane, Turn
from simulation.vehicle import VEHICLE_LENGTH, Vehicle

# Space left between vehicles, and before the first signal, when a run begins with traffic
PREFILL_GAP = 15.0
PREFILL_STOP_DISTANCE = 60.0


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
                source.lane.backlog.append(self._new_vehicle(source))

    def prefill(self, spawn_rate: float):
        """Put moving traffic on the roads before the first signals, as if it had been arriving."""
        for source in self.sources:
            rate = spawn_rate * source.weight
            if rate <= 0:
                continue
            position = source.lane.stop_lines[0] - PREFILL_STOP_DISTANCE
            while True:
                vehicle = self._new_vehicle(source)
                position -= self._random.expovariate(rate) * vehicle.max_speed
                if position < VEHICLE_LENGTH:
                    break
                vehicle.position = position
                vehicle.speed = vehicle.max_speed
                source.lane.vehicles.append(vehicle)
                position -= VEHICLE_LENGTH + PREFILL_GAP

    def _new_vehicle(self, source: Source) -> Vehicle:
        speed = self._random.uniform(source.min_speed / 3.6, source.max_speed / 3.6)
        turn = source.choose_turn(self._random) if source.choose_turn else None
        return Vehicle(source.group, speed, turn=turn)
