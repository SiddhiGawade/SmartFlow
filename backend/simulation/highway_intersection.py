"""
Highway Intersection — Stage 2.

Each crossing where a service road meets the highway.
Manages 2-phase signal cycle: Highway ↔ Service with yellow transitions.
Highway has PRIORITY (gets more green time by default).
"""

from dataclasses import dataclass, field
from typing import Dict, List, Tuple, Optional

from simulation.highway_road import (
    HwyDirection, HwyLane,
    PHASE_HIGHWAY, PHASE_SERVICE,
)
from simulation.intersection import SignalState, PhaseState, TrafficSignal, YELLOW_DURATION


@dataclass
class HighwayIntersection:
    """
    A single crossing where a service road meets the highway.
    Manages independent signal cycles with highway priority.
    """

    intersection_id: str            # "crossing_0", "crossing_1", "crossing_2"
    x: float = 0.0                  # canvas x position
    y: float = 0.0                  # canvas y position (highway centre)

    signals: Dict[HwyDirection, TrafficSignal] = field(default_factory=dict)
    incoming_lanes: Dict[HwyDirection, HwyLane] = field(default_factory=dict)

    # Phase management
    current_green_pair: Tuple[HwyDirection, HwyDirection] = PHASE_HIGHWAY
    phase_state: PhaseState = PhaseState.GREEN_ACTIVE
    _pending_green_pair: Optional[Tuple[HwyDirection, HwyDirection]] = None
    _pending_green_timer: int = 30

    def __post_init__(self):
        if not self.signals:
            for d in HwyDirection:
                self.signals[d] = TrafficSignal(direction=d)

    # ── Query ─────────────────────────────────────────────

    def get_green_directions(self) -> List[HwyDirection]:
        return [d for d, s in self.signals.items() if s.state == SignalState.GREEN]

    def is_green(self, direction: HwyDirection) -> bool:
        return self.signals[direction].state == SignalState.GREEN

    def is_highway_green(self) -> bool:
        return set(self.current_green_pair) == set(PHASE_HIGHWAY)

    # ── Phase Control ────────────────────────────────────

    def start_green_phase(self, green_pair: Tuple[HwyDirection, HwyDirection], green_time: int):
        """Set a pair of directions to GREEN and the others to RED."""
        self.current_green_pair = green_pair
        self.phase_state = PhaseState.GREEN_ACTIVE

        red_pair = tuple(d for d in HwyDirection if d not in green_pair)

        for d in green_pair:
            self.signals[d].state = SignalState.GREEN
            self.signals[d].timer = green_time
            self.signals[d].cycles_since_green = 0

        for d in red_pair:
            self.signals[d].state = SignalState.RED
            self.signals[d].timer = 0

    def start_yellow_transition(
        self,
        next_green_pair: Tuple[HwyDirection, HwyDirection],
        next_green_time: int,
    ):
        """Begin yellow transition: current greens → YELLOW, then switch."""
        self.phase_state = PhaseState.YELLOW_TRANSITION
        self._pending_green_pair = next_green_pair
        self._pending_green_timer = next_green_time

        for d in self.current_green_pair:
            self.signals[d].state = SignalState.YELLOW
            self.signals[d].timer = YELLOW_DURATION

    def tick_signals(self) -> bool:
        """
        Decrement timers by 1.
        Returns True if the green phase EXPIRED and we need an AI decision.
        """
        green_expired = False

        for sig in self.signals.values():
            if sig.timer > 0:
                sig.timer -= 1
            if sig.state == SignalState.RED:
                sig.cycles_since_green += 1

        if self.phase_state == PhaseState.GREEN_ACTIVE:
            for d in self.current_green_pair:
                if self.signals[d].state == SignalState.GREEN and self.signals[d].timer == 0:
                    green_expired = True
                    break
        elif self.phase_state == PhaseState.YELLOW_TRANSITION:
            all_yellow_done = all(
                self.signals[d].timer == 0
                for d in self.current_green_pair
                if self.signals[d].state == SignalState.YELLOW
            )
            if all_yellow_done and self._pending_green_pair is not None:
                self.start_green_phase(self._pending_green_pair, self._pending_green_timer)
                self._pending_green_pair = None

        return green_expired

    def get_other_pair(self) -> Tuple[HwyDirection, HwyDirection]:
        """Get the pair that is NOT currently green."""
        if set(self.current_green_pair) == set(PHASE_HIGHWAY):
            return PHASE_SERVICE
        return PHASE_HIGHWAY

    def get_lane_metrics(self) -> Dict[HwyDirection, dict]:
        """Collect metrics from all lanes for AI decision."""
        metrics = {}
        for direction, lane in self.incoming_lanes.items():
            metrics[direction] = {
                "queue_length": lane.queue_length,
                "signal_state": self.signals[direction].state.value,
                "cycles_since_green": self.signals[direction].cycles_since_green,
                "is_highway": direction in PHASE_HIGHWAY,
            }
        return metrics
