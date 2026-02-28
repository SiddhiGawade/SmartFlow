"""
Rule-Based AI Controller — Stage 1.
Proportional green time allocation based on queue density.
Includes starvation prevention and min/max constraints.
"""

from typing import Dict, Any, Tuple
from simulation.road import Direction, PHASE_NS, PHASE_EW, OPPOSITE
from ai.base import BaseAIController


# ── Tuning Constants ──────────────────────────────────
MIN_GREEN = 10          # minimum green duration (seconds/ticks)
MAX_GREEN = 60          # maximum green duration
DEFAULT_GREEN = 30      # fallback when no data
CYCLE_BUDGET = 80       # total seconds to split between phases
MAX_STARVATION = 3      # force green after this many skipped cycles


class RuleBasedController(BaseAIController):
    """
    Smart rule-based traffic signal controller.

    Algorithm:
    1. Check starvation — force green for any direction waiting too long
    2. Sum queue lengths for NS pair and EW pair
    3. Allocate green time proportionally (heavier pair gets more time)
    4. Clamp between MIN_GREEN and MAX_GREEN
    5. Return signal states for the next phase
    """

    def decide(self, lane_metrics: Dict[Direction, Dict[str, Any]]) -> Dict[Direction, Dict[str, Any]]:
        """
        Given lane metrics, decide the next signal phase and durations.
        """

        # ── Step 1: Check for starvation ──────────────
        starved_dir = self._check_starvation(lane_metrics)
        if starved_dir is not None:
            return self._build_phase(
                self._get_pair_for(starved_dir),
                DEFAULT_GREEN
            )

        # ── Step 2: Calculate demand per pair ─────────
        ns_demand = (
            lane_metrics.get(Direction.NORTH, {}).get("queue_length", 0)
            + lane_metrics.get(Direction.SOUTH, {}).get("queue_length", 0)
        )
        ew_demand = (
            lane_metrics.get(Direction.EAST, {}).get("queue_length", 0)
            + lane_metrics.get(Direction.WEST, {}).get("queue_length", 0)
        )

        total_demand = ns_demand + ew_demand

        # ── Step 3: No traffic — default round-robin ──
        if total_demand == 0:
            # Alternate: give green to whichever pair was RED
            current_states = {
                d: m.get("signal_state", "red")
                for d, m in lane_metrics.items()
            }
            # Give green to the pair that was red
            if current_states.get(Direction.NORTH) in ("green", "yellow"):
                return self._build_phase(PHASE_EW, DEFAULT_GREEN)
            else:
                return self._build_phase(PHASE_NS, DEFAULT_GREEN)

        # ── Step 4: Proportional allocation ───────────
        if ns_demand >= ew_demand:
            heavier_pair = PHASE_NS
            proportion = ns_demand / total_demand
        else:
            heavier_pair = PHASE_EW
            proportion = ew_demand / total_demand

        green_time = int(proportion * CYCLE_BUDGET)
        green_time = max(MIN_GREEN, min(MAX_GREEN, green_time))

        return self._build_phase(heavier_pair, green_time)

    # ── Helpers ───────────────────────────────────────────

    def _check_starvation(self, lane_metrics: Dict) -> Direction | None:
        """Return a starved direction, or None."""
        for direction, metrics in lane_metrics.items():
            cycles = metrics.get("cycles_since_green", 0)
            queue = metrics.get("queue_length", 0)
            if cycles >= MAX_STARVATION and queue > 0:
                return direction
        return None

    def _get_pair_for(self, direction: Direction) -> Tuple[Direction, Direction]:
        """Get the phase pair that contains this direction."""
        if direction in PHASE_NS:
            return PHASE_NS
        return PHASE_EW

    def _build_phase(
        self,
        green_pair: Tuple[Direction, Direction],
        green_time: int,
    ) -> Dict[Direction, Dict[str, Any]]:
        """Build the signal output dict."""
        result = {}
        red_pair = tuple(d for d in Direction if d not in green_pair)

        for d in green_pair:
            result[d] = {"state": "green", "timer": green_time}
        for d in red_pair:
            result[d] = {"state": "red", "timer": 0}

        return result
