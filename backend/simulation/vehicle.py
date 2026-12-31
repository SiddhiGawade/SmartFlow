"""
Vehicle with realistic acceleration, braking and following distance.

Movement uses the Intelligent Driver Model (IDM), a standard traffic-simulation
model: drivers accelerate towards their preferred speed and brake smoothly for the
vehicle or stop line ahead.
"""

import math
import uuid
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Iterable, Optional, Tuple

if TYPE_CHECKING:
    from simulation.road import Lane, Turn

VEHICLE_LENGTH = 5.0       # metres
MIN_GAP = 2.0              # metres between stopped vehicles
HEADWAY = 1.2              # seconds kept behind a moving vehicle
ACCELERATION = 2.0         # m/s²
COMFORT_BRAKING = 3.0      # m/s²
MAX_BRAKING = 8.0          # m/s²
WAITING_SPEED = 1.0        # m/s; anything slower counts as waiting

CAR = "car"
AMBULANCE = "ambulance"


@dataclass(eq=False)
class Vehicle:
    """A single vehicle. Position is its front bumper, in metres along its lane."""

    group: str                            # which statistics it counts towards
    max_speed: float                      # m/s
    kind: str = CAR
    turn: Optional["Turn"] = None         # where it will leave its lane, if anywhere
    vehicle_id: str = field(default_factory=lambda: uuid.uuid4().hex[:8])
    position: float = 0.0
    speed: float = 0.0
    wait_time: float = 0.0                # seconds spent waiting
    turning_from: Optional["Lane"] = None  # set while driving round a corner

    @property
    def rear(self) -> float:
        return self.position - VEHICLE_LENGTH

    @property
    def is_waiting(self) -> bool:
        return self.speed < WAITING_SPEED

    def can_stop_within(self, distance: float) -> bool:
        """Whether comfortable braking is enough to stop in `distance` metres."""
        return self.speed ** 2 <= 2 * COMFORT_BRAKING * distance

    def advance(self, dt: float, obstacles: Iterable[Tuple[float, float]],
                stop_at: Optional[float], speed_limit: float):
        """
        Move forward by dt seconds.

        obstacles: (rear position, speed) of everything ahead that must be followed.
        stop_at: position that must not be passed.
        """
        target = min(self.max_speed, speed_limit)
        free = max(1 - (self.speed / target) ** 4, -COMFORT_BRAKING / ACCELERATION)
        acceleration = ACCELERATION * free
        limit = math.inf

        for rear, speed in obstacles:
            acceleration = min(acceleration, self._follow(rear - self.position, speed, free))
            limit = min(limit, rear)
        if stop_at is not None:
            # Aim for just before the line: the model stops MIN_GAP short of an obstacle
            gap = stop_at + MIN_GAP - 0.5 - self.position
            acceleration = min(acceleration, self._follow(gap, 0.0, free))
            limit = min(limit, stop_at)

        speed = max(0.0, self.speed + max(acceleration, -MAX_BRAKING) * dt)
        position = max(self.position, min(self.position + speed * dt, limit))
        self.speed = min(speed, (position - self.position) / dt)
        self.position = position

        if self.is_waiting:
            self.wait_time += dt

    def _follow(self, gap: float, leader_speed: float, free: float) -> float:
        """IDM acceleration for an obstacle `gap` metres ahead."""
        closing = self.speed * (self.speed - leader_speed)
        closing /= 2 * math.sqrt(ACCELERATION * COMFORT_BRAKING)
        desired = MIN_GAP + max(0.0, self.speed * HEADWAY + closing)
        return ACCELERATION * (free - (desired / max(gap, 0.1)) ** 2)
