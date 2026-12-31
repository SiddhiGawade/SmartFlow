"""
A signalled intersection with two alternating phases. Used by both stages.

Signal cycle: GREEN -> YELLOW -> ALL RED -> GREEN for the other phase.
The controller only decides when a green should end. A green that continues simply
stays green, and there is always a yellow and an all-red gap before the other road goes.
"""

import math
from enum import Enum
from typing import Any, Dict, List, Tuple

from ai.base import PhaseDemand, SignalController, SignalView
from simulation.road import Lane
from simulation.vehicle import Vehicle

YELLOW_TIME = 3.0    # seconds
ALL_RED_TIME = 2.0   # seconds; lets the junction empty
EPSILON = 1e-6


class SignalState(str, Enum):
    RED = "red"
    YELLOW = "yellow"
    GREEN = "green"


class PhaseState(str, Enum):
    GREEN = "green"
    YELLOW = "yellow"
    ALL_RED = "all_red"


class Intersection:
    """Lanes plus the signals that control them."""

    def __init__(self, intersection_id: str, phases: Tuple[Tuple[Enum, ...], ...],
                 lanes: Dict[Enum, Lane], x: float = 0.0, y: float = 0.0):
        self.intersection_id = intersection_id
        self.phases = phases
        self.lanes = lanes
        self.x = x
        self.y = y

        self.phase = 0                       # index of the current phase
        self.phase_state = PhaseState.GREEN
        self.elapsed = 0.0                   # seconds in the current state
        self.conflict_time = 0.0             # seconds the other road has had demand
        self.reason = "starting"             # why the signal is doing what it is doing

    # ── Queries ───────────────────────────────────────────

    def signal_state(self, direction: Enum) -> SignalState:
        if direction not in self.phases[self.phase] or self.phase_state == PhaseState.ALL_RED:
            return SignalState.RED
        return SignalState(self.phase_state.value)

    def view(self) -> SignalView:
        """What the controller is allowed to see."""
        return SignalView(
            phase=self.phase,
            green_time=self.elapsed,
            conflict_time=self.conflict_time,
            current=self._demand(self.phase),
            other=self._demand(1 - self.phase),
        )

    def _demand(self, phase: int) -> PhaseDemand:
        vehicles = 0
        nearest = math.inf
        for direction in self.phases[phase]:
            lane = self.lanes[direction]
            vehicles += lane.demand
            for vehicle in lane.vehicles:
                if vehicle.position <= lane.stop_line:
                    nearest = min(nearest, lane.stop_line - vehicle.position)
                    break
        return PhaseDemand(vehicles, nearest)

    # ── Simulation ────────────────────────────────────────

    def step(self, dt: float, controller: SignalController) -> List[Vehicle]:
        """Move vehicles, then update the signals. Returns vehicles that left."""
        exited = []
        for direction, lane in self.lanes.items():
            state = self.signal_state(direction)
            exited += lane.advance(
                dt,
                may_go=state == SignalState.GREEN,
                must_clear=state == SignalState.YELLOW,
            )
        self._update_signals(dt, controller)
        return exited

    def _update_signals(self, dt: float, controller: SignalController):
        self.elapsed += dt

        if self.phase_state == PhaseState.GREEN:
            other_has_demand = any(
                self.lanes[d].demand for d in self.phases[1 - self.phase]
            )
            self.conflict_time = self.conflict_time + dt if other_has_demand else 0.0
            decision = controller.decide(self.view())
            self.reason = decision.reason
            if decision.switch:
                self._enter(PhaseState.YELLOW)
        elif self.phase_state == PhaseState.YELLOW:
            if self.elapsed >= YELLOW_TIME - EPSILON:
                self._enter(PhaseState.ALL_RED)
        elif self.elapsed >= ALL_RED_TIME - EPSILON:
            self.phase = 1 - self.phase
            self._enter(PhaseState.GREEN)

    def _enter(self, state: PhaseState):
        self.phase_state = state
        self.elapsed = 0.0
        self.conflict_time = 0.0

    # ── State snapshot ────────────────────────────────────

    def get_state(self, controller: SignalController) -> Dict[str, Any]:
        """
        JSON-serialisable snapshot. `time_left` is the longest the current state can
        still last, or None when a green can stay on because nobody else is waiting.
        """
        if self.phase_state == PhaseState.GREEN:
            time_left = controller.time_left(self.view())
        elif self.phase_state == PhaseState.YELLOW:
            time_left = YELLOW_TIME - self.elapsed
        else:
            time_left = ALL_RED_TIME - self.elapsed

        return {
            "x": self.x,
            "y": self.y,
            "phase_state": self.phase_state.value,
            "current_phase": [d.value for d in self.phases[self.phase]],
            "elapsed": round(self.elapsed, 1),
            "time_left": None if time_left is None else round(max(0.0, time_left), 1),
            "reason": self.reason,
            "signals": {d.value: {"state": self.signal_state(d).value} for d in self.lanes},
            "lanes": {
                d.value: {
                    "queue_length": len(lane.approaching),
                    "waiting_to_enter": len(lane.backlog),
                    "vehicle_ids": [v.vehicle_id for v in lane.vehicles],
                }
                for d, lane in self.lanes.items()
            },
        }
