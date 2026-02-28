"""
Intersection and TrafficSignal models.
"""

from enum import Enum
from dataclasses import dataclass, field
from typing import Dict, List, Optional
from simulation.road import Lane, Direction


class SignalState(str, Enum):
    RED = "red"
    YELLOW = "yellow"
    GREEN = "green"


@dataclass
class TrafficSignal:
    """Traffic signal for one direction at an intersection."""

    direction: Direction
    state: SignalState = SignalState.RED
    timer: int = 0  # remaining ticks for current state
    cycles_since_green: int = 0  # for starvation prevention


@dataclass
class Intersection:
    """A single intersection with signals for each direction."""

    intersection_id: str
    x: float = 0.0  # canvas x position
    y: float = 0.0  # canvas y position

    signals: Dict[Direction, TrafficSignal] = field(default_factory=dict)
    incoming_lanes: Dict[Direction, Lane] = field(default_factory=dict)

    def __post_init__(self):
        # Initialize signals for all four directions if not provided
        if not self.signals:
            for d in Direction:
                self.signals[d] = TrafficSignal(direction=d)

    def get_green_directions(self) -> List[Direction]:
        """Return list of directions currently showing GREEN."""
        return [d for d, s in self.signals.items() if s.state == SignalState.GREEN]

    def set_signal(self, direction: Direction, state: SignalState, timer: int = 0):
        """Set signal state for a direction."""
        sig = self.signals[direction]
        if state == SignalState.GREEN:
            sig.cycles_since_green = 0
        sig.state = state
        sig.timer = timer

    def tick_signals(self):
        """Decrement timers. Returns True if any signal expired."""
        expired = False
        for sig in self.signals.values():
            if sig.timer > 0:
                sig.timer -= 1
                if sig.timer == 0:
                    expired = True
            if sig.state != SignalState.GREEN:
                sig.cycles_since_green += 1
        return expired
