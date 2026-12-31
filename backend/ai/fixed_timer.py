"""
Fixed-timer controller: the traditional signal, used as the baseline.
"""

from typing import Tuple

from ai.base import Decision, SignalController, SignalView

FIXED_GREEN = (30.0, 30.0)           # seconds: north-south, east-west
FIXED_HIGHWAY_GREEN = (35.0, 15.0)   # seconds: highway, service road


class FixedTimerController(SignalController):
    """Gives each phase the same green time every cycle, whatever the traffic."""

    def __init__(self, green_times: Tuple[float, float] = FIXED_GREEN):
        self.green_times = green_times

    def decide(self, view: SignalView) -> Decision:
        return Decision(self.time_left(view) <= 1e-6, "fixed timer")

    def time_left(self, view: SignalView) -> float:
        return self.green_times[view.phase] - view.green_time
