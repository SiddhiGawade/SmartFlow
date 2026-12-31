"""
Vehicle Spawner — generates random arrivals at configurable rates.
"""

import random
from typing import Dict, Iterable, List, Optional

from simulation.vehicle import Vehicle


class VehicleSpawner:
    """
    Random arrivals for a set of directions.

    Each spawner has its own random generator, so two simulations with the same
    seed receive exactly the same traffic whatever their signals do.
    """

    def __init__(self, spawn_rate: float, min_speed: float, max_speed: float,
                 seed: Optional[int] = None):
        """
        spawn_rate: average vehicles per second in each lane (0-1).
        min_speed, max_speed: range of drivers' preferred speeds in km/h.
        """
        self.speeds = (min_speed / 3.6, max_speed / 3.6)
        self.direction_weights: Dict[str, float] = {}
        self._random = random.Random(seed)
        self.set_spawn_rate(spawn_rate)

    def spawn(self, directions: Iterable, dt: float) -> List[Vehicle]:
        """Vehicles arriving during the next dt seconds."""
        arrivals = []
        for direction in directions:
            rate = self.spawn_rate * self.direction_weights.get(direction.value, 1.0)
            if self._random.random() < rate * dt:
                arrivals.append(Vehicle(direction, self._random.uniform(*self.speeds)))
        return arrivals

    def set_spawn_rate(self, rate: float):
        self.spawn_rate = max(0.0, min(1.0, rate))

    def set_direction_weights(self, weights: Dict[str, float]):
        """Relative traffic per direction, e.g. {"north": 2.0, "east": 0.5}."""
        self.direction_weights.update({d: max(0.0, w) for d, w in weights.items()})
