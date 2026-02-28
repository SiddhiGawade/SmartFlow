"""
Vehicle Spawner — generates vehicles at configurable rates.
"""

import random
from typing import List
from simulation.vehicle import Vehicle
from simulation.road import Direction


class VehicleSpawner:
    """Spawns vehicles into lanes at a configurable rate."""

    def __init__(self, spawn_rate: float = 0.3):
        """
        Args:
            spawn_rate: probability (0-1) of spawning a vehicle per lane per tick.
        """
        self.spawn_rate = spawn_rate

    def maybe_spawn(self, directions: List[Direction]) -> List[Vehicle]:
        """
        For each direction, randomly decide whether to spawn a vehicle.
        Returns a list of newly spawned vehicles.
        """
        new_vehicles = []
        for direction in directions:
            if random.random() < self.spawn_rate:
                v = Vehicle(direction=direction)
                new_vehicles.append(v)
        return new_vehicles

    def set_spawn_rate(self, rate: float):
        """Update spawn rate (0.0 = no spawning, 1.0 = every tick)."""
        self.spawn_rate = max(0.0, min(1.0, rate))
