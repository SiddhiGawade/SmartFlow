"""
Road layout for Stage 2 — one two-way highway crossed by three service roads.
"""

from enum import Enum


class HwyDirection(str, Enum):
    HIGHWAY_EAST = "highway_east"      # Highway → right
    HIGHWAY_WEST = "highway_west"      # Highway ← left
    SERVICE_NORTH = "service_north"    # Service road ↑ (from bottom)
    SERVICE_SOUTH = "service_south"    # Service road ↓ (from top)


# Directions that can be green at the same time
PHASE_HIGHWAY = (HwyDirection.HIGHWAY_EAST, HwyDirection.HIGHWAY_WEST)
PHASE_SERVICE = (HwyDirection.SERVICE_NORTH, HwyDirection.SERVICE_SOUTH)

NUM_CROSSINGS = 3
