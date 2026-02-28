"""
Abstract base class for AI signal controllers.
"""

from abc import ABC, abstractmethod
from typing import Dict, Any
from simulation.road import Direction


class BaseAIController(ABC):
    """
    Interface for all AI signal controllers.
    Swap implementations without changing the engine.
    """

    @abstractmethod
    def decide(self, lane_metrics: Dict[Direction, Dict[str, Any]]) -> Dict[Direction, Dict[str, Any]]:
        """
        Given current lane metrics, return new signal timings.

        Args:
            lane_metrics: {
                Direction.NORTH: { "queue_length": 5, "signal_state": "red", "cycles_since_green": 2 },
                ...
            }

        Returns:
            {
                Direction.NORTH: { "state": "green", "timer": 25 },
                Direction.SOUTH: { "state": "green", "timer": 25 },
                Direction.EAST:  { "state": "red",   "timer": 0 },
                Direction.WEST:  { "state": "red",   "timer": 0 },
            }
        """
        pass
