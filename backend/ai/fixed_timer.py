"""
Fixed-timer controller (baseline for comparison).
Simple round-robin with fixed 30s per phase.
"""

from typing import Dict, Any, Tuple
from simulation.road import Direction, PHASE_NS, PHASE_EW
from ai.base import BaseAIController

FIXED_GREEN_TIME = 30  # fixed 30-second green for each pair


class FixedTimerController(BaseAIController):
    """
    Simple fixed-timer round-robin controller.
    Used as a baseline to compare against the smart AI controller.
    Alternates between NS and EW with fixed duration.
    """

    def __init__(self):
        self._last_green = "ns"  # track which pair was last green

    def decide(self, lane_metrics: Dict[Direction, Dict[str, Any]]) -> Dict[Direction, Dict[str, Any]]:
        """Always alternate between NS and EW with fixed timer."""

        # Determine which pair was last green from metrics
        ns_was_green = any(
            lane_metrics.get(d, {}).get("signal_state") in ("green", "yellow")
            for d in (Direction.NORTH, Direction.SOUTH)
        )

        if ns_was_green:
            # Switch to EW
            green_pair = PHASE_EW
        else:
            # Switch to NS
            green_pair = PHASE_NS

        result = {}
        red_pair = tuple(d for d in Direction if d not in green_pair)

        for d in green_pair:
            result[d] = {"state": "green", "timer": FIXED_GREEN_TIME}
        for d in red_pair:
            result[d] = {"state": "red", "timer": 0}

        return result
