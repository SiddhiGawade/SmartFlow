"""
Vehicle model.
"""

import uuid
from dataclasses import dataclass, field
from simulation.road import Direction


@dataclass
class Vehicle:
    """A single vehicle in the simulation."""

    vehicle_id: str = field(default_factory=lambda: str(uuid.uuid4())[:8])
    lane_id: str = ""
    direction: Direction = Direction.NORTH

    # Position along the lane (0 = start, lane.length = at intersection)
    position: float = 0.0
    speed: float = 30.0  # km/h (will be converted to m/tick internally)

    # Waiting state
    is_waiting: bool = False
    wait_ticks: int = 0  # how many ticks this vehicle has been waiting

    def advance(self, dt: float, lane_length: float) -> bool:
        """
        Move the vehicle forward by one tick.
        Returns True if the vehicle has exited the lane.
        """
        if self.is_waiting:
            self.wait_ticks += 1
            return False

        # Convert km/h → m/s → m/tick
        speed_m_per_s = self.speed * (1000 / 3600)
        self.position += speed_m_per_s * dt

        if self.position >= lane_length:
            return True  # vehicle exits
        return False
