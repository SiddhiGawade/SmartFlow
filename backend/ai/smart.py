"""
Smart controller: a trained AI chooses the green time, with fixed rules around it.

The website does not use it: the simple rules in ai/adaptive.py do almost as well. It is
kept for comparison, and runs with ai_mode="ai".

When a green has lasted its minimum, and again each time the granted seconds run out, a
small neural network looks at what the cameras see and chooses between ending the green
and adding 2, 5 or 10 seconds. It learned this by trying the choices in the simulation and
seeing how long vehicles waited afterwards (training/train.py).

The rules are never left to the AI:
  - every green has a minimum time, and nobody waits longer than the maximum time
  - a green that nobody is using ends as soon as someone waits on the other road
  - a green stays for a vehicle that has waited long, unless someone on the other road
    has waited longer. Otherwise the end of a long queue could miss several greens
  - if the AI gives no usable answer, the rules in ai/adaptive.py decide
"""

import logging
import math
from functools import lru_cache
from typing import Callable, List, Optional, Sequence, Tuple

from ai.adaptive import SIGHT, STAGE1_RULES, AdaptiveController, PhaseRules
from ai.base import Decision, Picture, SignalController, SignalView
from ai.network import Network

OPTIONS = (0, 2, 5, 10)     # seconds to add; 0 ends the green
LONG_WAIT = 20.0            # seconds after which a vehicle is let through first

logger = logging.getLogger(__name__)

Policy = Callable[[List[float]], Sequence[float]]  # features -> expected cost of each option


def describe_road(lanes: Tuple[Picture, ...]) -> List[float]:
    """Numbers of about the same size, which is what a neural network needs."""
    return [
        sum(p.vehicles for p in lanes) / 10,
        max(p.vehicles for p in lanes) / 6,
        sum(p.standing for p in lanes) / 10,
        max(p.standing for p in lanes) / 6,
        sum(p.close for p in lanes) / 6,
        min(p.nearest for p in lanes) / SIGHT,
        max(p.furthest for p in lanes) / SIGHT,
        min(max(p.longest_wait for p in lanes), 60) / 30,
        min(sum(p.total_wait for p in lanes), 300) / 100,
        sum(p.arrivals for p in lanes) * 4,
        max(p.arrivals for p in lanes) * 6,
    ]


def features(view: SignalView) -> List[float]:
    return [
        *describe_road(view.look(view.phase)),
        *describe_road(view.look(1 - view.phase)),
        min(view.green_time, 60) / 30,
        min(view.conflict_time, 60) / 30,
        float(view.phase),
    ]


class SmartController(SignalController):
    emergency_priority = True
    sight = SIGHT

    def __init__(self, model: str = "junction",
                 rules: Tuple[PhaseRules, PhaseRules] = STAGE1_RULES,
                 policy: Optional[Policy] = None):
        self.rules = rules
        self.backup = AdaptiveController(rules)
        self.policy = policy or load_policy(model)

    def decide(self, view: SignalView) -> Decision:
        rules = self.rules[view.phase]
        if view.other.vehicles == 0:
            return Decision(False, "other road is empty")
        if view.green_time < rules.min_green:
            return Decision(False, "minimum green time")
        if view.conflict_time >= rules.max_green:
            return Decision(True, "other road has waited long enough")
        if view.current.nearest > rules.detection and any(
            lane.standing for lane in view.look(1 - view.phase)
        ):
            return Decision(True, "this road is clear")
        if view.green_time < view.memory.get("until", 0.0):
            return Decision(False, "ai gave more time")

        here, there = (
            max(lane.longest_wait for lane in view.look(phase))
            for phase in (view.phase, 1 - view.phase)
        )
        if here >= LONG_WAIT and here > there:
            return Decision(False, "a vehicle here has waited long")

        seconds = self._choose(view)
        if seconds is None:
            return self.backup.decide(view)
        choice = {
            "seconds": seconds, "here": view.current.vehicles, "other": view.other.vehicles,
        }
        if seconds == 0:
            return Decision(True, "ai chose the other road", choice)
        view.memory["until"] = view.green_time + seconds
        return Decision(False, "ai gave more time", choice)

    def _choose(self, view: SignalView) -> Optional[int]:
        """The seconds with the lowest expected waiting, or None if the AI cannot say."""
        if self.policy is None:
            return None
        costs = self.policy(features(view))
        if len(costs) != len(OPTIONS) or not all(map(math.isfinite, costs)):
            return None
        return OPTIONS[min(range(len(OPTIONS)), key=costs.__getitem__)]

    def time_left(self, view: SignalView) -> Optional[float]:
        return self.backup.time_left(view)


@lru_cache(maxsize=None)  # the same file serves every visitor
def load_policy(model: str) -> Optional[Policy]:
    try:
        return Network.load(model)
    except (OSError, ValueError, KeyError):
        logger.exception("The AI model %r could not be loaded; using the rules instead", model)
        return None
