"""
Stage 1: a single 4-way intersection.
"""

from typing import List

from ai.adaptive import AdaptiveController
from ai.base import SignalController
from ai.fixed_timer import FixedTimerController
from ai.smart import SmartController
from simulation.engine import Engine
from simulation.intersection import Intersection
from simulation.road import JUNCTION_LENGTH, Approach, Lane
from simulation.spawner import Source

APPROACH = 180.0  # metres of road before the stop line
EXIT = 200.0      # metres of road after the junction

PHASES = (("north", "south"), ("east", "west"))
DIRECTIONS = PHASES[0] + PHASES[1]  # the direction vehicles are driving in

# Traffic on each direction relative to the average lane
TRAFFIC_PATTERNS = {
    "balanced": {"north": 1, "south": 1, "east": 1, "west": 1},
    "east_west_heavy": {"north": 1 / 3, "south": 1 / 3, "east": 5 / 3, "west": 5 / 3},
    "north_south_heavy": {"north": 5 / 3, "south": 5 / 3, "east": 1 / 3, "west": 1 / 3},
}


class Stage1Engine(Engine):
    """One junction where all roads are equally important."""

    def _build(self) -> List[Source]:
        lanes = {
            d: Lane(d, stop_lines=(APPROACH,), length=APPROACH + JUNCTION_LENGTH + EXIT)
            for d in DIRECTIONS
        }
        self.lanes = list(lanes.values())
        self.intersections = {
            "main": Intersection(PHASES, {d: Approach(lane) for d, lane in lanes.items()})
        }
        weights = TRAFFIC_PATTERNS[self.config.traffic]
        return [
            Source(lane, group=d, weight=weights[d], min_speed=25, max_speed=45)
            for d, lane in lanes.items()
        ]

    def _make_controller(self) -> SignalController:
        if self.config.ai_mode == "fixed":
            return FixedTimerController()
        if self.config.ai_mode == "adaptive":
            return AdaptiveController()
        return SmartController("junction")

    def update_config(self, **changes):
        super().update_config(**changes)
        for source in self.spawner.sources:
            source.weight = TRAFFIC_PATTERNS[self.config.traffic][source.group]
