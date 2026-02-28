"""
Vehicle Spawner — generates vehicles at configurable rates.
"""

import random
from typing import List, Dict
from simulation.vehicle import Vehicle
from simulation.road import Direction


class VehicleSpawner:
    """
    Spawns vehicles into lanes at configurable per-direction rates.
    Supports uneven traffic patterns for testing.
    """

    def __init__(self, spawn_rate: float = 0.3,
                 direction_weights: Dict[Direction, float] | None = None):
        """
        Args:
            spawn_rate: base probability (0-1) per tick.
            direction_weights: relative weight per direction.
                e.g. {NORTH: 2.0, SOUTH: 1.0, EAST: 0.5, WEST: 0.5}
                Higher weight = more vehicles from that direction.
        """
        self.spawn_rate = spawn_rate
        self.direction_weights = direction_weights or {d: 1.0 for d in Direction}

    def maybe_spawn(self, directions: List[Direction]) -> List[Vehicle]:
        """
        For each direction, randomly decide whether to spawn a vehicle.
        Returns a list of newly spawned vehicles.
        """
        new_vehicles = []
        for direction in directions:
            weight = self.direction_weights.get(direction, 1.0)
            effective_rate = min(1.0, self.spawn_rate * weight)

            if random.random() < effective_rate:
                v = Vehicle(direction=direction, speed=random.uniform(25.0, 45.0))
                new_vehicles.append(v)

        return new_vehicles

    def set_spawn_rate(self, rate: float):
        """Update spawn rate (0.0 = no spawning, 1.0 = every tick)."""
        self.spawn_rate = max(0.0, min(1.0, rate))

    def set_direction_weights(self, weights: Dict[str, float]):
        """Update direction weights from string keys."""
        for key, val in weights.items():
            try:
                d = Direction(key)
                self.direction_weights[d] = max(0.0, val)
            except ValueError:
                pass
