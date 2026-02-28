"""
Intersection and TrafficSignal with proper phase management and yellow transitions.
"""

from enum import Enum
from dataclasses import dataclass, field
from typing import Dict, List, Tuple
from simulation.road import Lane, Direction, PHASE_NS, PHASE_EW


class SignalState(str, Enum):
    RED = "red"
    YELLOW = "yellow"
    GREEN = "green"


# Yellow duration between phase switches (ticks / seconds)
YELLOW_DURATION = 3


@dataclass
class TrafficSignal:
    """Traffic signal for one direction at an intersection."""

    direction: Direction
    state: SignalState = SignalState.RED
    timer: int = 0               # remaining ticks for current state
    cycles_since_green: int = 0  # for starvation prevention


class PhaseState(str, Enum):
    """Which phase of the signal cycle we are in."""
    GREEN_ACTIVE = "green_active"     # a pair has GREEN
    YELLOW_TRANSITION = "yellow_transition"  # transitioning (YELLOW)


@dataclass
class Intersection:
    """
    A single 4-way intersection with signals for each direction.
    Manages 2-phase signal cycle: NS ↔ EW with yellow transitions.
    """

    intersection_id: str
    x: float = 0.0  # canvas x position
    y: float = 0.0  # canvas y position

    signals: Dict[Direction, TrafficSignal] = field(default_factory=dict)
    incoming_lanes: Dict[Direction, Lane] = field(default_factory=dict)

    # Phase management
    current_green_pair: Tuple[Direction, Direction] = PHASE_NS
    phase_state: PhaseState = PhaseState.GREEN_ACTIVE
    _pending_green_pair: Tuple[Direction, Direction] | None = None
    _pending_green_timer: int = 30

    def __post_init__(self):
        # Initialize signals for all four directions
        if not self.signals:
            for d in Direction:
                self.signals[d] = TrafficSignal(direction=d)

    # ── Query ─────────────────────────────────────────────

    def get_green_directions(self) -> List[Direction]:
        """Return list of directions currently showing GREEN."""
        return [d for d, s in self.signals.items() if s.state == SignalState.GREEN]

    def is_green(self, direction: Direction) -> bool:
        """Check if a specific direction is GREEN."""
        return self.signals[direction].state == SignalState.GREEN

    # ── Phase Control ────────────────────────────────────

    def start_green_phase(self, green_pair: Tuple[Direction, Direction], green_time: int):
        """
        Set a pair of directions to GREEN and the others to RED.
        """
        self.current_green_pair = green_pair
        self.phase_state = PhaseState.GREEN_ACTIVE

        red_pair = tuple(d for d in Direction if d not in green_pair)

        for d in green_pair:
            self.signals[d].state = SignalState.GREEN
            self.signals[d].timer = green_time
            self.signals[d].cycles_since_green = 0

        for d in red_pair:
            self.signals[d].state = SignalState.RED
            self.signals[d].timer = 0

    def start_yellow_transition(self, next_green_pair: Tuple[Direction, Direction], next_green_time: int):
        """
        Begin yellow transition: current greens → YELLOW, then switch.
        """
        self.phase_state = PhaseState.YELLOW_TRANSITION
        self._pending_green_pair = next_green_pair
        self._pending_green_timer = next_green_time

        # Current green pair → YELLOW
        for d in self.current_green_pair:
            self.signals[d].state = SignalState.YELLOW
            self.signals[d].timer = YELLOW_DURATION

    def tick_signals(self) -> bool:
        """
        Decrement timers by 1.
        Returns True if the green phase has EXPIRED (timer hit 0)
        and we need an AI decision.
        """
        green_expired = False
        yellow_expired = False

        for sig in self.signals.values():
            if sig.timer > 0:
                sig.timer -= 1

            # Track starvation for directions that aren't green
            if sig.state == SignalState.RED:
                sig.cycles_since_green += 1

        # Check phase state
        if self.phase_state == PhaseState.GREEN_ACTIVE:
            # Check if any GREEN signal timer expired
            for d in self.current_green_pair:
                if self.signals[d].state == SignalState.GREEN and self.signals[d].timer == 0:
                    green_expired = True
                    break

        elif self.phase_state == PhaseState.YELLOW_TRANSITION:
            # Check if YELLOW expired
            all_yellow_done = all(
                self.signals[d].timer == 0
                for d in self.current_green_pair
                if self.signals[d].state == SignalState.YELLOW
            )
            if all_yellow_done and self._pending_green_pair is not None:
                # Yellow done → activate the pending green phase
                self.start_green_phase(self._pending_green_pair, self._pending_green_timer)
                self._pending_green_pair = None

        return green_expired

    def get_other_pair(self) -> Tuple[Direction, Direction]:
        """Get the pair that is NOT currently green."""
        if set(self.current_green_pair) == set(PHASE_NS):
            return PHASE_EW
        return PHASE_NS

    def get_lane_metrics(self) -> Dict[Direction, dict]:
        """Collect metrics from all lanes for AI decision."""
        metrics = {}
        for direction, lane in self.incoming_lanes.items():
            metrics[direction] = {
                "queue_length": lane.queue_length,
                "signal_state": self.signals[direction].state.value,
                "cycles_since_green": self.signals[direction].cycles_since_green,
            }
        return metrics
