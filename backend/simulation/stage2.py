"""
Stage 2: a two-way highway crossed by three service roads.

Highway vehicles drive through all three crossings. Some turn off onto a service road,
and some service-road vehicles turn onto the highway. Every crossing makes its own
signal decisions.
"""

import random
from typing import List, Optional

from ai.adaptive import HIGHWAY_RULES, AdaptiveController
from ai.base import SignalController
from ai.fixed_timer import FIXED_HIGHWAY_GREEN, FixedTimerController
from simulation.engine import Engine
from simulation.intersection import Intersection
from simulation.road import JUNCTION_LENGTH, Approach, Lane, Turn
from simulation.spawner import Source

CROSSINGS = 3
SPACING = 120.0          # metres between crossings
APPROACH = 180.0         # metres of road before the first stop line
EXIT = 150.0             # metres of road after the last junction

SERVICE_TRAFFIC = 1 / 3  # traffic on a service lane relative to a highway lane
TURN_OFF_CHANCE = 0.1    # per crossing, for a highway vehicle
TURN_ON_CHANCE = 0.35    # for a service-road vehicle

PHASES = (("highway_east", "highway_west"), ("service_north", "service_south"))

# Which direction a left turn leads to (traffic drives on the left)
LEFT_TURN = {
    "highway_east": "service_north",
    "service_north": "highway_west",
    "highway_west": "service_south",
    "service_south": "highway_east",
}


class Stage2Engine(Engine):
    """A highway with priority over the roads that cross it."""

    default_spawn_rate = 0.15

    def _build(self) -> List[Source]:
        stops = tuple(APPROACH + SPACING * i for i in range(CROSSINGS))
        highway = {
            d: Lane(d, stop_lines=stops, length=stops[-1] + JUNCTION_LENGTH + EXIT)
            for d in PHASES[0]
        }
        service = {
            (d, i): Lane(f"{d}_{i}", stop_lines=(APPROACH,),
                         length=APPROACH + JUNCTION_LENGTH + EXIT)
            for i in range(CROSSINGS) for d in PHASES[1]
        }
        self.lanes = [*highway.values(), *service.values()]

        # Crossing 0 is the westernmost, so westbound traffic reaches it last
        def stop_index(direction: str, crossing: int) -> int:
            return crossing if direction == "highway_east" else CROSSINGS - 1 - crossing

        self.intersections = {
            f"crossing_{i}": Intersection(PHASES, {
                **{d: Approach(lane, stop_index(d, i)) for d, lane in highway.items()},
                **{d: Approach(service[d, i]) for d in PHASES[1]},
            })
            for i in range(CROSSINGS)
        }

        def highway_turn(direction: str):
            def choose(rng: random.Random) -> Optional[Turn]:
                for i in range(CROSSINGS):
                    if rng.random() < TURN_OFF_CHANCE:
                        return Turn(stop_index(direction, i),
                                    service[LEFT_TURN[direction], i], onto=0)
                return None
            return choose

        def service_turn(direction: str, crossing: int):
            def choose(rng: random.Random) -> Optional[Turn]:
                if rng.random() < TURN_ON_CHANCE:
                    onto = LEFT_TURN[direction]
                    return Turn(0, highway[onto], stop_index(onto, crossing))
                return None
            return choose

        return [
            *(Source(lane, "highway", 1.0, 35, 55, highway_turn(d))
              for d, lane in highway.items()),
            *(Source(lane, "service", SERVICE_TRAFFIC, 20, 40, service_turn(d, i))
              for (d, i), lane in service.items()),
        ]

    def _make_controller(self) -> SignalController:
        if self.config.ai_mode == "fixed":
            return FixedTimerController(FIXED_HIGHWAY_GREEN)
        return AdaptiveController(HIGHWAY_RULES)
