"""
Rule-Based AI Controller — Level 1.
Allocates green time proportionally to queue length.
"""

from typing import Dict, Any
from simulation.road import Direction
from ai.base import BaseAIController


# Constraints
MIN_GREEN = 10  # minimum green time (ticks/seconds)
MAX_GREEN = 60  # maximum green time
DEFAULT_GREEN = 30
TOTAL_CYCLE_TIME = 90  # total cycle budget in ticks
MAX_STARVATION_CYCLES = 3  # force green if waiting this many cycles


class RuleBasedController(BaseAIController):
    """
    Simple but effective rule-based signal controller.

    Rules:
    1. Green time is proportional to queue length.
    2. Green time is clamped between MIN_GREEN and MAX_GREEN.
    3. Starvation prevention: if any direction waits too long, force it green.
    4. Opposite directions get green together (N+S or E+W).
    """

    def decide(self, lane_metrics: Dict[Direction, Dict[str, Any]]) -> Dict[Direction, Dict[str, Any]]:
        # ── Step 1: Check starvation ──────────────────────
        starved = self._check_starvation(lane_metrics)

        if starved:
            return self._give_green_to(starved, lane_metrics)

        # ── Step 2: Proportional allocation ───────────────
        # Group into NS and EW pairs
        ns_queue = (
            lane_metrics.get(Direction.NORTH, {}).get("queue_length", 0)
            + lane_metrics.get(Direction.SOUTH, {}).get("queue_length", 0)
        )
        ew_queue = (
            lane_metrics.get(Direction.EAST, {}).get("queue_length", 0)
            + lane_metrics.get(Direction.WEST, {}).get("queue_length", 0)
        )

        total = ns_queue + ew_queue

        if total == 0:
            # No vehicles — default round-robin
            return self._give_green_to(Direction.NORTH, lane_metrics)

        # Which pair gets green?
        if ns_queue >= ew_queue:
            green_pair = (Direction.NORTH, Direction.SOUTH)
            red_pair = (Direction.EAST, Direction.WEST)
            proportion = ns_queue / total
        else:
            green_pair = (Direction.EAST, Direction.WEST)
            red_pair = (Direction.NORTH, Direction.SOUTH)
            proportion = ew_queue / total

        green_time = int(proportion * TOTAL_CYCLE_TIME)
        green_time = max(MIN_GREEN, min(MAX_GREEN, green_time))

        result = {}
        for d in green_pair:
            result[d] = {"state": "green", "timer": green_time}
        for d in red_pair:
            result[d] = {"state": "red", "timer": 0}

        return result

    def _check_starvation(self, lane_metrics: Dict) -> Direction | None:
        """Return a starved direction, or None."""
        for direction, metrics in lane_metrics.items():
            if metrics.get("cycles_since_green", 0) >= MAX_STARVATION_CYCLES:
                return direction
        return None

    def _give_green_to(self, direction: Direction, lane_metrics: Dict) -> Dict:
        """Give green to a direction and its opposite."""
        opposites = {
            Direction.NORTH: Direction.SOUTH,
            Direction.SOUTH: Direction.NORTH,
            Direction.EAST: Direction.WEST,
            Direction.WEST: Direction.EAST,
        }

        green_pair = (direction, opposites[direction])
        red_pair = tuple(d for d in Direction if d not in green_pair)

        result = {}
        for d in green_pair:
            result[d] = {"state": "green", "timer": DEFAULT_GREEN}
        for d in red_pair:
            result[d] = {"state": "red", "timer": 0}

        return result
