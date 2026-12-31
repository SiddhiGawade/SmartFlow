"""
A signalled intersection with two alternating phases. Used by both stages.

Signal cycle: GREEN -> YELLOW -> ALL RED -> GREEN for the other phase.
The controller only decides when a green should end. A green that continues simply
stays green, and there is always a yellow and an all-red gap before the other road goes.

An ambulance overrides the controller (if the controller allows it): its road gets the
next green, and normal control returns as soon as it has crossed the stop line.
"""

import math
from dataclasses import replace
from enum import Enum
from typing import Any, Dict, Optional, Tuple

from ai.base import PhaseDemand, SignalController, SignalView
from simulation.camera import CAMERA_RANGE, Camera
from simulation.road import Approach, SignalState

YELLOW_TIME = 3.0    # seconds
ALL_RED_TIME = 2.0   # seconds; lets the junction empty
UNUSED_DISTANCE = 30.0  # metres; a green with nobody this close is not being used
EPSILON = 1e-6


class PhaseState(str, Enum):
    GREEN = "green"
    YELLOW = "yellow"
    ALL_RED = "all_red"


class Intersection:
    """Signals and the approaches they control."""

    def __init__(self, phases: Tuple[Tuple[str, ...], Tuple[str, ...]],
                 approaches: Dict[str, Approach]):
        self.phases = phases                 # directions that are green together
        self.approaches = approaches         # direction -> approach
        self.cameras = {d: Camera(approach) for d, approach in approaches.items()}
        self.memory: Dict[str, Any] = {}     # the controller's notes about this green
        self.choice: Optional[Dict[str, int]] = None  # the AI's latest choice about it

        self.phase = 0                       # index of the current phase
        self.phase_state = PhaseState.GREEN
        self.elapsed = 0.0                   # seconds in the current state
        self.conflict_time = 0.0             # seconds the other road has had demand
        self.reason = "starting"             # why the signal is doing what it is doing
        self.emergency: Optional[str] = None  # direction of an approaching ambulance
        self.wasting = 0.0                   # seconds this green has now been wasted for
        self.wasted_green = 0.0              # total since the run began

    # ── Queries ───────────────────────────────────────────

    def signal_state(self, direction: str) -> SignalState:
        if direction not in self.phases[self.phase] or self.phase_state == PhaseState.ALL_RED:
            return SignalState.RED
        return SignalState(self.phase_state.value)

    def view(self, sight: float = math.inf) -> SignalView:
        """What the controller is allowed to see."""
        return SignalView(
            phase=self.phase,
            green_time=self.elapsed,
            conflict_time=self.conflict_time,
            current=self._demand(self.phase, sight),
            other=self._demand(1 - self.phase, sight),
            look=self._look,
            memory=self.memory,
        )

    def _look(self, phase: int):
        return tuple(self.cameras[direction].picture() for direction in self.phases[phase])

    def _demand(self, phase: int, sight: float) -> PhaseDemand:
        vehicles = 0
        nearest = math.inf
        for direction in self.phases[phase]:
            approach = self.approaches[direction]
            if sight == math.inf:
                on_road = approach.vehicles
                vehicles += len(on_road) + len(approach.backlog)
            else:
                on_road = approach.within(sight)
                vehicles += len(on_road)
            if on_road:
                nearest = min(nearest, approach.stop_line - on_road[0].position)
        return PhaseDemand(vehicles, nearest)

    def _is_wasted(self, view: SignalView) -> bool:
        """Whether nobody is using this green while someone on the other road stands still."""
        return view.current.nearest > UNUSED_DISTANCE and any(
            vehicle.is_waiting
            for direction in self.phases[1 - self.phase]
            for vehicle in self.approaches[direction].vehicles
        )

    def _find_ambulance(self) -> Optional[str]:
        """Direction to give priority to. The ambulance already being served keeps it."""
        found = {
            direction: ambulance.position
            for direction, approach in self.approaches.items()
            if (ambulance := approach.ambulance) is not None
        }
        if self.emergency in found:
            return self.emergency
        return max(found, key=found.get, default=None)

    # ── Signals ───────────────────────────────────────────

    def update_signals(self, dt: float, controller: SignalController):
        self.elapsed += dt
        for camera in self.cameras.values():
            camera.update(dt)
        self.emergency = self._find_ambulance()
        priority = self.emergency if controller.emergency_priority else None

        if self.phase_state == PhaseState.GREEN:
            view = self.view(controller.sight)
            self.conflict_time = self.conflict_time + dt if view.other.vehicles else 0.0
            if self._is_wasted(view):
                self.wasting += dt
                self.wasted_green += dt
            else:
                self.wasting = 0.0
            if priority is not None:
                switch = priority not in self.phases[self.phase]
                self.reason = "clearing the way for an ambulance"
            else:
                decision = controller.decide(replace(view, conflict_time=self.conflict_time))
                switch, self.reason = decision.switch, decision.reason
                self.choice = decision.choice or self.choice
            if switch:
                self._enter(PhaseState.YELLOW)
        elif self.phase_state == PhaseState.YELLOW:
            if self.elapsed >= YELLOW_TIME - EPSILON:
                self._enter(PhaseState.ALL_RED)
        elif self.elapsed >= ALL_RED_TIME - EPSILON:
            if priority is None:
                self.phase = 1 - self.phase
            else:
                self.phase = 0 if priority in self.phases[0] else 1
            self._enter(PhaseState.GREEN)

    def _enter(self, state: PhaseState):
        self.phase_state = state
        self.elapsed = 0.0
        self.conflict_time = 0.0
        self.wasting = 0.0
        self.memory = {}
        if state == PhaseState.GREEN:
            self.choice = None

    # ── State snapshot ────────────────────────────────────

    def get_state(self, controller: SignalController) -> Dict[str, Any]:
        """
        JSON-serialisable snapshot. `time_left` is the longest the current state can
        still last, or None when a green has no limit.
        """
        if self.phase_state == PhaseState.YELLOW:
            time_left = YELLOW_TIME - self.elapsed
        elif self.phase_state == PhaseState.ALL_RED:
            time_left = ALL_RED_TIME - self.elapsed
        elif self.emergency is not None and controller.emergency_priority:
            time_left = None
        else:
            time_left = controller.time_left(self.view(controller.sight))

        return {
            "phase": self.phase,
            "phase_state": self.phase_state.value,
            "elapsed": round(self.elapsed, 1),
            "time_left": None if time_left is None else round(max(0.0, time_left), 1),
            "reason": self.reason,
            "emergency": self.emergency,
            "wasting": round(self.wasting, 1),
            "wasted_green": round(self.wasted_green, 1),
            "signals": {d: self.signal_state(d).value for d in self.approaches},
            "choice": self.choice,
            "seen": {d: len(a.within(CAMERA_RANGE)) for d, a in self.approaches.items()},
            "queues": {
                d: sum(v.is_waiting for v in a.vehicles) + len(a.backlog)
                for d, a in self.approaches.items()
            },
            "approaching": {
                d: len(a.vehicles) + len(a.backlog) for d, a in self.approaches.items()
            },
        }
