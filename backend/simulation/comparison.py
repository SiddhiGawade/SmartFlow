"""
Fixed timer against the adaptive rules, side by side on identical traffic.
"""

import random
from dataclasses import replace
from typing import Any, Dict, Optional

from simulation.engine import SimulationConfig, stats_state
from simulation.stage1 import Stage1Engine

MODES = ("fixed", "adaptive")


class Comparison:
    """Two Stage 1 simulations that receive exactly the same vehicles."""

    max_speed_multiplier = 20.0
    default_spawn_rate = 0.1

    def __init__(self, config: Optional[SimulationConfig] = None):
        self.config = config or SimulationConfig(spawn_rate=self.default_spawn_rate)
        if self.config.seed is None:
            # Both simulations need the same seed to receive the same vehicles
            self.config = replace(self.config, seed=random.randrange(2 ** 32))
        self.engines = {
            mode: Stage1Engine(replace(self.config, ai_mode=mode)) for mode in MODES
        }

    @property
    def time(self) -> float:
        return self.engines["fixed"].time

    def step(self):
        for engine in self.engines.values():
            engine.step()

    def prefill(self):
        for engine in self.engines.values():
            engine.prefill()

    def add_ambulance(self) -> bool:
        return False

    def get_layout(self) -> Dict[str, Any]:
        return {}

    def get_state(self) -> Dict[str, Any]:
        return {
            "time": round(self.time, 1),
            "speed_multiplier": self.config.speed_multiplier,
            "results": {
                mode: {
                    **stats_state(engine.stats()["total"]),
                    "waiting": sum(v.is_waiting for v in engine.active_vehicles()),
                }
                for mode, engine in self.engines.items()
            },
        }

    def update_config(self, **changes):
        changes.pop("ai_mode", None)
        for name, value in changes.items():
            setattr(self.config, name, value)
        self.config.speed_multiplier = min(
            self.config.speed_multiplier, self.max_speed_multiplier)
        for engine in self.engines.values():
            engine.update_config(**changes)
