"""
Interface for signal controllers.
"""

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Optional


@dataclass(frozen=True)
class PhaseDemand:
    """Traffic on the roads of one phase that has not crossed the stop line."""

    vehicles: int
    nearest: float    # metres from the stop line to the closest vehicle (inf if none)


@dataclass(frozen=True)
class SignalView:
    """What a controller sees while a phase is green."""

    phase: int                # index of the green phase
    green_time: float         # seconds it has been green
    conflict_time: float      # seconds the other road has had demand during this green
    current: PhaseDemand
    other: PhaseDemand


@dataclass(frozen=True)
class Decision:
    switch: bool
    reason: str               # shown to viewers


class SignalController(ABC):
    """Decides, many times per second, whether the current green should end."""

    emergency_priority = False  # whether ambulances override this controller

    @abstractmethod
    def decide(self, view: SignalView) -> Decision:
        ...

    @abstractmethod
    def time_left(self, view: SignalView) -> Optional[float]:
        """Longest the current green can still last, or None if there is no limit."""
