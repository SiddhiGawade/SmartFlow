"""
Road & Lane data structures for Stage 2 — Highway with Service Roads.

Layout:
  - 1 horizontal highway (2 lanes: eastbound + westbound)
  - 3 vertical service roads crossing the highway
  - 3 intersections (crossings) where service roads meet highway
"""

from enum import Enum
from dataclasses import dataclass, field
from typing import List, Optional


class HwyDirection(str, Enum):
    """Directions for Stage 2 highway layout."""
    HIGHWAY_EAST = "highway_east"      # Highway → right
    HIGHWAY_WEST = "highway_west"      # Highway ← left
    SERVICE_NORTH = "service_north"    # Service road ↑ (from bottom)
    SERVICE_SOUTH = "service_south"    # Service road ↓ (from top)


# Phase pairs — directions that can be green simultaneously
PHASE_HIGHWAY = (HwyDirection.HIGHWAY_EAST, HwyDirection.HIGHWAY_WEST)
PHASE_SERVICE = (HwyDirection.SERVICE_NORTH, HwyDirection.SERVICE_SOUTH)

# Opposite direction mapping
HWY_OPPOSITE = {
    HwyDirection.HIGHWAY_EAST: HwyDirection.HIGHWAY_WEST,
    HwyDirection.HIGHWAY_WEST: HwyDirection.HIGHWAY_EAST,
    HwyDirection.SERVICE_NORTH: HwyDirection.SERVICE_SOUTH,
    HwyDirection.SERVICE_SOUTH: HwyDirection.SERVICE_NORTH,
}


@dataclass
class HwyLane:
    """A single lane in the highway/service road system."""

    lane_id: str
    direction: HwyDirection
    crossing_id: str              # which crossing this lane belongs to
    length: float = 200.0         # metres (total lane length)
    speed_limit: float = 50.0     # km/h
    stop_line: float = 180.0      # position where vehicles stop at red

    # Runtime state — ordered list of vehicle IDs (front of queue first)
    vehicle_ids: List[str] = field(default_factory=list)

    # Traffic metrics
    incoming_count: int = 0
    passed_count: int = 0

    @property
    def queue_length(self) -> int:
        """Number of vehicles currently in this lane."""
        return len(self.vehicle_ids)


# ── Layout constants ──────────────────────────────────────
NUM_CROSSINGS = 3
CROSSING_SPACING = 250.0  # metres between crossings

# Priority shares
HIGHWAY_PRIORITY_SHARE = 0.70
SERVICE_PRIORITY_SHARE = 0.30
