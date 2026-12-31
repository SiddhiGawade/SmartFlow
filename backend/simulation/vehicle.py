"""
Vehicle with realistic acceleration, braking and following distance.

Movement uses the Intelligent Driver Model (IDM), a standard traffic-simulation
model: drivers accelerate towards their preferred speed and brake smoothly for the
vehicle or stop line ahead.
"""

import math
import uuid
from dataclasses import dataclass, field
from enum import Enum
from typing import Optional

VEHICLE_LENGTH = 5.0       # metres
MIN_GAP = 2.0              # metres between stopped vehicles
HEADWAY = 1.2              # seconds kept behind a moving vehicle
ACCELERATION = 2.0         # m/s²
COMFORT_BRAKING = 3.0      # m/s²
MAX_BRAKING = 8.0          # m/s²
WAITING_SPEED = 1.0        # m/s; anything slower counts as waiting


@dataclass
class Vehicle:
    """A single vehicle. Position is its front bumper, in metres along the lane."""

    direction: Enum
    max_speed: float                      # m/s
    vehicle_id: str = field(default_factory=lambda: uuid.uuid4().hex[:8])
    lane_id: str = ""
    position: float = 0.0
    speed: float = 0.0
    wait_time: float = 0.0                # seconds spent waiting

    @property
    def is_waiting(self) -> bool:
        return self.speed < WAITING_SPEED

    @property
    def braking_distance(self) -> float:
        """Metres needed to stop comfortably from the current speed."""
        return self.speed ** 2 / (2 * COMFORT_BRAKING)

    def advance(self, dt: float, leader: Optional["Vehicle"], stop_at: Optional[float]):
        """Move forward by dt seconds, behind `leader` and not past `stop_at`."""
        acceleration = ACCELERATION * (1 - (self.speed / self.max_speed) ** 4)
        limit = math.inf

        if leader is not None:
            rear = leader.position - VEHICLE_LENGTH
            acceleration = min(acceleration, self._follow(rear - self.position, leader.speed))
            limit = rear
        if stop_at is not None:
            # Aim for just before the line: the model stops MIN_GAP short of an obstacle
            gap = stop_at + MIN_GAP - 0.5 - self.position
            acceleration = min(acceleration, self._follow(gap, 0.0))
            limit = min(limit, stop_at)

        speed = max(0.0, self.speed + max(acceleration, -MAX_BRAKING) * dt)
        position = max(self.position, min(self.position + speed * dt, limit))
        self.speed = min(speed, (position - self.position) / dt)
        self.position = position

        if self.is_waiting:
            self.wait_time += dt

    def _follow(self, gap: float, leader_speed: float) -> float:
        """IDM acceleration for an obstacle `gap` metres ahead."""
        closing = self.speed * (self.speed - leader_speed)
        closing /= 2 * math.sqrt(ACCELERATION * COMFORT_BRAKING)
        desired = MIN_GAP + max(0.0, self.speed * HEADWAY + closing)
        free = (self.speed / self.max_speed) ** 4
        return ACCELERATION * (1 - free - (desired / max(gap, 0.1)) ** 2)


def entry_speed(vehicle: Vehicle, leader: Optional[Vehicle]) -> float:
    """Highest speed at which a vehicle can safely enter behind `leader`."""
    if leader is None:
        return vehicle.max_speed
    gap = max(0.0, leader.position - VEHICLE_LENGTH - MIN_GAP)
    return min(vehicle.max_speed, math.sqrt(leader.speed ** 2 + 2 * COMFORT_BRAKING * gap))
