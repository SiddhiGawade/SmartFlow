"""
Interface for signal controllers.
"""

import math
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, Optional, Tuple


@dataclass(frozen=True)
class PhaseDemand:
    """Traffic on the roads of one phase that has not crossed the stop line."""

    vehicles: int
    nearest: float    # metres from the stop line to the closest vehicle (inf if none)


@dataclass(frozen=True)
class Picture:
    """What the simulated camera above one lane sees now."""

    vehicles: int
    standing: int
    close: int            # vehicles in the first 30 metres
    nearest: float        # metres from the stop line (the camera's range if there is nobody)
    furthest: float       # the same for the last vehicle (0 if there is nobody)
    longest_wait: float   # seconds
    total_wait: float
    arrivals: float       # vehicles per second, averaged over about the last minute


@dataclass(frozen=True)
class SignalView:
    """What a controller sees while a phase is green."""

    phase: int                # index of the green phase
    green_time: float         # seconds it has been green
    conflict_time: float      # seconds the other road has had demand during this green
    current: PhaseDemand
    other: PhaseDemand
    look: Callable[[int], Tuple[Picture, ...]] = lambda phase: ()  # both lanes of a phase
    memory: Dict[str, Any] = field(default_factory=dict)  # kept until this green ends


@dataclass(frozen=True)
class Decision:
    switch: bool
    reason: str               # shown to viewers
    # A new choice by the AI: the seconds it adds (0 ends the green), and how many vehicles
    # the cameras saw on this road and on the other one
    choice: Optional[Dict[str, int]] = None


class SignalController(ABC):
    """Decides, many times per second, whether the current green should end."""

    emergency_priority = False  # whether ambulances override this controller
    sight = math.inf            # metres of road it can see; vehicles further away are unknown

    @abstractmethod
    def decide(self, view: SignalView) -> Decision:
        ...

    @abstractmethod
    def time_left(self, view: SignalView) -> Optional[float]:
        """Longest the current green can still last, or None if there is no limit."""
