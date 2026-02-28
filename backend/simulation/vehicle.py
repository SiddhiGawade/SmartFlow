"""
Vehicle model with queuing and stop-line behaviour.
"""

import uuid
from dataclasses import dataclass, field
from simulation.road import Direction


# Minimum gap between vehicles (metres) — prevents overlapping
VEHICLE_GAP = 8.0


@dataclass
class Vehicle:
    """A single vehicle in the simulation."""

    vehicle_id: str = field(default_factory=lambda: str(uuid.uuid4())[:8])
    lane_id: str = ""
    direction: Direction = Direction.NORTH

    # Position along the lane (0 = start, lane.length = at intersection)
    position: float = 0.0
    speed: float = 30.0  # km/h (converted to m/tick in advance())

    # Waiting state
    is_waiting: bool = False
    wait_ticks: int = 0   # total ticks this vehicle has been stopped

    def advance(self, dt: float, lane_length: float,
                stop_line: float, can_pass: bool,
                leader_position: float | None = None) -> bool:
        """
        Move the vehicle forward by one tick.

        Args:
            dt: seconds per tick
            lane_length: total lane length (vehicle exits if beyond this)
            stop_line: position where vehicles must stop at red
            can_pass: True if signal is GREEN for this vehicle's direction
            leader_position: position of the vehicle ahead (None if no leader)

        Returns:
            True if the vehicle has exited the lane (passed through intersection).
        """
        # Calculate max position this vehicle can reach
        speed_m_per_s = self.speed * (1000.0 / 3600.0)
        desired_position = self.position + speed_m_per_s * dt

        # ── Constraint 1: Don't pass through red/yellow ──
        # Vehicles at or before the stop line MUST NOT move past it on red
        if not can_pass and self.position <= stop_line:
            desired_position = min(desired_position, stop_line)

        # ── Constraint 2: Don't collide with leader ──
        if leader_position is not None:
            max_allowed = leader_position - VEHICLE_GAP
            desired_position = min(desired_position, max_allowed)

        # ── Apply movement ──
        if desired_position <= self.position:
            # Can't move forward — waiting
            self.is_waiting = True
            self.wait_ticks += 1
            return False

        self.is_waiting = False
        self.position = desired_position

        # ── Check if exited lane ──
        if self.position >= lane_length:
            return True

        return False
