"""
Road & Lane data structures.
"""

from enum import Enum
from dataclasses import dataclass, field
from typing import List, Optional


class Direction(str, Enum):
    NORTH = "north"
    SOUTH = "south"
    EAST = "east"
    WEST = "west"


@dataclass
class Lane:
    """A single lane on a road approaching an intersection."""

    lane_id: str
    direction: Direction
    length: float = 200.0  # metres
    speed_limit: float = 40.0  # km/h

    # Runtime state
    vehicle_ids: List[str] = field(default_factory=list)

    @property
    def queue_length(self) -> int:
        """Number of vehicles currently in this lane."""
        return len(self.vehicle_ids)


@dataclass
class Road:
    """A road connecting two intersections (or an edge to an intersection)."""

    road_id: str
    lanes: List[Lane] = field(default_factory=list)
    from_intersection: Optional[str] = None
    to_intersection: Optional[str] = None
