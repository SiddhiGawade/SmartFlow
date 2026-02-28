"""
Road & Lane data structures for Stage 1 (4-way single intersection).
"""

from enum import Enum
from dataclasses import dataclass, field
from typing import List, Optional
from collections import deque


class Direction(str, Enum):
    NORTH = "north"
    SOUTH = "south"
    EAST = "east"
    WEST = "west"


# Opposite direction mapping
OPPOSITE = {
    Direction.NORTH: Direction.SOUTH,
    Direction.SOUTH: Direction.NORTH,
    Direction.EAST: Direction.WEST,
    Direction.WEST: Direction.EAST,
}

# Phase pairs — directions that can be green simultaneously
PHASE_NS = (Direction.NORTH, Direction.SOUTH)
PHASE_EW = (Direction.EAST, Direction.WEST)


@dataclass
class Lane:
    """A single lane on a road approaching an intersection."""

    lane_id: str
    direction: Direction
    length: float = 200.0        # metres (total lane length)
    speed_limit: float = 40.0    # km/h
    stop_line: float = 180.0     # position where vehicles stop at red

    # Runtime state — ordered list of vehicle IDs (front of queue first)
    vehicle_ids: List[str] = field(default_factory=list)

    # Traffic metrics (updated each tick)
    incoming_count: int = 0       # vehicles that entered this tick
    passed_count: int = 0         # vehicles that exited this tick

    @property
    def queue_length(self) -> int:
        """Number of vehicles currently in this lane."""
        return len(self.vehicle_ids)


@dataclass
class Road:
    """A road connecting two points (edge → intersection)."""

    road_id: str
    lanes: List[Lane] = field(default_factory=list)
    from_intersection: Optional[str] = None
    to_intersection: Optional[str] = None
