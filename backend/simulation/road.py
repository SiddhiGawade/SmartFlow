"""
Road layout for Stage 1 (single 4-way intersection), and the Lane shared by both stages.
"""

from dataclasses import dataclass, field
from enum import Enum
from typing import List

from simulation.vehicle import MIN_GAP, VEHICLE_LENGTH, Vehicle, entry_speed


class Direction(str, Enum):
    NORTH = "north"
    SOUTH = "south"
    EAST = "east"
    WEST = "west"


# Directions that can be green at the same time
PHASE_NS = (Direction.NORTH, Direction.SOUTH)
PHASE_EW = (Direction.EAST, Direction.WEST)


@dataclass
class Lane:
    """One approach to an intersection, continuing through it to the exit."""

    lane_id: str
    direction: Enum
    stop_line: float    # where vehicles stop on red (metres from the start)
    exit_at: float      # where vehicles leave the simulation

    vehicles: List[Vehicle] = field(default_factory=list)  # front of the queue first
    backlog: List[Vehicle] = field(default_factory=list)   # no room to enter yet

    @property
    def approaching(self) -> List[Vehicle]:
        """Vehicles on the lane that have not crossed the stop line."""
        return [v for v in self.vehicles if v.position <= self.stop_line]

    @property
    def demand(self) -> int:
        """Vehicles that still need the signal, including any with no room to enter."""
        return len(self.approaching) + len(self.backlog)

    def advance(self, dt: float, may_go: bool, must_clear: bool) -> List[Vehicle]:
        """
        Move every vehicle by dt seconds and return those that left.

        may_go: the signal is green.
        must_clear: the signal is yellow, so vehicles too close to stop may continue.
        """
        self._admit(dt)

        leader = None
        for vehicle in self.vehicles:
            stop_at = None
            if not may_go and vehicle.position <= self.stop_line:
                distance = self.stop_line - vehicle.position
                if not (must_clear and vehicle.braking_distance > distance):
                    stop_at = self.stop_line
            vehicle.advance(dt, leader, stop_at)
            leader = vehicle

        exited = [v for v in self.vehicles if v.position >= self.exit_at]
        if exited:
            self.vehicles = [v for v in self.vehicles if v.position < self.exit_at]
        return exited

    def _admit(self, dt: float):
        """Let the first backlogged vehicle in if there is room at the start of the lane."""
        if self.backlog:
            last = self.vehicles[-1] if self.vehicles else None
            if last is None or last.position >= VEHICLE_LENGTH + MIN_GAP:
                vehicle = self.backlog.pop(0)
                vehicle.speed = entry_speed(vehicle, last)
                self.vehicles.append(vehicle)
        for vehicle in self.backlog:
            vehicle.wait_time += dt
