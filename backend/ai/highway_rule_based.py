"""
Priority-Aware Rule-Based AI Controller — Stage 2 (Highway + Service Roads).

Key differences from Stage 1:
  - Highway directions get PRIORITY (more green time)
  - Service roads have stricter starvation prevention
  - Per-crossing independent decisions
"""

from typing import Dict, Any, Tuple
from simulation.highway_road import (
    HwyDirection,
    PHASE_HIGHWAY, PHASE_SERVICE,
    HIGHWAY_PRIORITY_SHARE, SERVICE_PRIORITY_SHARE,
)
from ai.base import BaseAIController

# ── Tuning Constants ──────────────────────────────────
MIN_HIGHWAY_GREEN = 15
MAX_HIGHWAY_GREEN = 60
MIN_SERVICE_GREEN = 10
MAX_SERVICE_GREEN = 30
DEFAULT_HIGHWAY_GREEN = 35
DEFAULT_SERVICE_GREEN = 15
CYCLE_BUDGET = 80
MAX_SERVICE_STARVATION = 4  # force service green after this many skipped cycles


class HighwayRuleBasedController(BaseAIController):
    """
    Priority-aware traffic signal controller for highway crossings.

    Algorithm:
    1. Check starvation — force green for service if waiting too long
    2. Highway gets priority (larger share of cycle budget)
    3. Service road gets green only when highway demand is low or service is heavy
    4. Proportional allocation within priority-weighted bounds
    """

    def decide(self, lane_metrics: Dict) -> Dict:
        """
        Given lane metrics for a crossing, decide the next signal phase.
        Accepts both HwyDirection keys and string keys.
        """
        # Normalise keys to HwyDirection
        normalised = {}
        for k, v in lane_metrics.items():
            if isinstance(k, str):
                try:
                    k = HwyDirection(k)
                except ValueError:
                    pass
            normalised[k] = v
        lane_metrics = normalised

        # ── Step 1: Check for service road starvation ──
        for direction in PHASE_SERVICE:
            metrics = lane_metrics.get(direction, {})
            cycles = metrics.get("cycles_since_green", 0)
            queue = metrics.get("queue_length", 0)
            if cycles >= MAX_SERVICE_STARVATION and queue > 0:
                return self._build_phase(PHASE_SERVICE, DEFAULT_SERVICE_GREEN)

        # ── Step 2: Calculate demand ──
        hwy_demand = sum(
            lane_metrics.get(d, {}).get("queue_length", 0)
            for d in PHASE_HIGHWAY
        )
        svc_demand = sum(
            lane_metrics.get(d, {}).get("queue_length", 0)
            for d in PHASE_SERVICE
        )
        total_demand = hwy_demand + svc_demand

        # ── Step 3: No traffic — keep highway green (default) ──
        if total_demand == 0:
            current_states = {
                d: m.get("signal_state", "red")
                for d, m in lane_metrics.items()
            }
            if current_states.get(HwyDirection.HIGHWAY_EAST) in ("green", "yellow"):
                return self._build_phase(PHASE_SERVICE, DEFAULT_SERVICE_GREEN)
            else:
                return self._build_phase(PHASE_HIGHWAY, DEFAULT_HIGHWAY_GREEN)

        # ── Step 4: Highway empty, service heavy → give service green ──
        if hwy_demand == 0 and svc_demand > 0:
            green_time = min(MAX_SERVICE_GREEN, max(MIN_SERVICE_GREEN,
                int(svc_demand / max(total_demand, 1) * CYCLE_BUDGET * SERVICE_PRIORITY_SHARE * 2)
            ))
            return self._build_phase(PHASE_SERVICE, green_time)

        # ── Step 5: Both have demand → priority-weighted allocation ──
        hwy_ratio = hwy_demand / total_demand
        svc_ratio = svc_demand / total_demand

        # Weight by priority
        hwy_weighted = hwy_ratio * HIGHWAY_PRIORITY_SHARE
        svc_weighted = svc_ratio * SERVICE_PRIORITY_SHARE

        # Decide who gets green
        if hwy_weighted >= svc_weighted:
            green_time = int((hwy_ratio * HIGHWAY_PRIORITY_SHARE + 0.3) * CYCLE_BUDGET)
            green_time = max(MIN_HIGHWAY_GREEN, min(MAX_HIGHWAY_GREEN, green_time))
            return self._build_phase(PHASE_HIGHWAY, green_time)
        else:
            green_time = int(svc_ratio * CYCLE_BUDGET * SERVICE_PRIORITY_SHARE * 1.5)
            green_time = max(MIN_SERVICE_GREEN, min(MAX_SERVICE_GREEN, green_time))
            return self._build_phase(PHASE_SERVICE, green_time)

    def _build_phase(
        self,
        green_pair: Tuple[HwyDirection, HwyDirection],
        green_time: int,
    ) -> Dict:
        """Build the signal output dict."""
        result = {}
        red_pair = tuple(d for d in HwyDirection if d not in green_pair)

        for d in green_pair:
            result[d] = {"state": "green", "timer": green_time}
        for d in red_pair:
            result[d] = {"state": "red", "timer": 0}

        return result
