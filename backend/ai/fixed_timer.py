"""
Fixed-timer controller (baseline for comparison).
"""

from typing import Dict, Any
from simulation.road import Direction
from ai.base import BaseAIController

FIXED_GREEN_TIME = 30  # fixed 30-second green for each pair


class FixedTimerController(BaseAIController):
    """
    Simple fixed-timer round-robin controller.
    Used as a baseline to compare against the AI controller.
    """

    def __init__(self):
        self._current_green = "ns"  # alternates between "ns" and "ew"

    def decide(self, lane_metrics: Dict[Direction, Dict[str, Any]]) -> Dict[Direction, Dict[str, Any]]:
        # Toggle between N-S and E-W
        if self._current_green == "ns":
            self._current_green = "ew"
            return {
                Direction.EAST: {"state": "green", "timer": FIXED_GREEN_TIME},
                Direction.WEST: {"state": "green", "timer": FIXED_GREEN_TIME},
                Direction.NORTH: {"state": "red", "timer": 0},
                Direction.SOUTH: {"state": "red", "timer": 0},
            }
        else:
            self._current_green = "ns"
            return {
                Direction.NORTH: {"state": "green", "timer": FIXED_GREEN_TIME},
                Direction.SOUTH: {"state": "green", "timer": FIXED_GREEN_TIME},
                Direction.EAST: {"state": "red", "timer": 0},
                Direction.WEST: {"state": "red", "timer": 0},
            }
