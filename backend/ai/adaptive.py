"""
Adaptive controller: ends a green based on the traffic that is actually there.

This is the controller the website uses. It is a rule-based method, known in traffic
engineering as actuated control. It is not machine learning.
"""

from dataclasses import dataclass
from typing import Optional, Tuple

from ai.base import Decision, SignalController, SignalView


SIGHT = 60.0  # metres before the stop line; the range of the cameras


@dataclass(frozen=True)
class PhaseRules:
    min_green: float   # seconds before a switch is considered
    max_green: float   # seconds the other road can be kept waiting by this green
    detection: float   # metres before the stop line that count as "still arriving"


STAGE1_RULES = (
    PhaseRules(min_green=5, max_green=40, detection=30),   # north-south
    PhaseRules(min_green=5, max_green=40, detection=30),   # east-west
)

HIGHWAY_RULES = (
    PhaseRules(min_green=8, max_green=40, detection=40),   # highway has priority
    PhaseRules(min_green=5, max_green=20, detection=30),   # service road
)


class AdaptiveController(SignalController):
    """
    Rules, in order:
      1. Nobody waiting on the other road: stay green.
      2. Give every green a minimum time.
      3. Other road has waited for the maximum time: switch.
      4. No more vehicles arriving here: switch.
      5. Otherwise keep the traffic moving.
    """

    emergency_priority = True
    sight = SIGHT

    def __init__(self, rules: Tuple[PhaseRules, PhaseRules] = STAGE1_RULES):
        self.rules = rules

    def decide(self, view: SignalView) -> Decision:
        rules = self.rules[view.phase]
        if view.other.vehicles == 0:
            return Decision(False, "other road is empty")
        if view.green_time < rules.min_green:
            return Decision(False, "minimum green time")
        if view.conflict_time >= rules.max_green:
            return Decision(True, "other road has waited long enough")
        if view.current.nearest > rules.detection:
            return Decision(True, "this road is clear")
        return Decision(False, "vehicles still arriving")

    def time_left(self, view: SignalView) -> Optional[float]:
        if view.other.vehicles == 0:
            return None
        rules = self.rules[view.phase]
        return max(rules.min_green - view.green_time, rules.max_green - view.conflict_time)
