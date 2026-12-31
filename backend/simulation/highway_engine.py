"""
Simulation Engine — Stage 2: highway with 3 service road crossings.

Known gap (B6 in MD/FIX_PLAN.md): highway vehicles still use only the first crossing
they reach. Phase 2 of the plan makes them drive through all three.
"""

from dataclasses import dataclass
from typing import Any, Dict, List, Optional

from ai.adaptive import HIGHWAY_RULES, AdaptiveController
from ai.base import SignalController
from ai.fixed_timer import FIXED_HIGHWAY_GREEN, FixedTimerController
from simulation.engine import (
    EXIT_DISTANCE, JUNCTION_LENGTH, TrafficStats, combine, vehicle_state,
)
from simulation.highway_road import NUM_CROSSINGS, PHASE_HIGHWAY, PHASE_SERVICE, HwyDirection
from simulation.intersection import Intersection
from simulation.road import Lane
from simulation.spawner import VehicleSpawner
from simulation.vehicle import Vehicle


@dataclass
class HwySimulationConfig:
    """Configuration for a Stage 2 run."""

    tick_rate: float = 0.1              # simulated seconds per step
    speed_multiplier: float = 1.0
    highway_spawn_rate: float = 0.2     # vehicles per second in each lane
    service_spawn_rate: float = 0.1
    lane_length: float = 200.0
    ai_mode: str = "adaptive"           # "adaptive" or "fixed"
    seed: Optional[int] = None

    @property
    def stop_line(self) -> float:
        return self.lane_length - JUNCTION_LENGTH


class HighwaySimulationEngine:
    """Stage 2 simulation. Every crossing makes its own signal decisions."""

    def __init__(self, config: Optional[HwySimulationConfig] = None):
        self.config = config or HwySimulationConfig()
        self.is_running = False
        self.steps = 0
        self.stats = {"highway": TrafficStats(), "service": TrafficStats()}
        self.ai_controller = self._make_controller()

        seed = self.config.seed
        self.highway_spawner = VehicleSpawner(self.config.highway_spawn_rate, 35, 55, seed)
        self.service_spawner = VehicleSpawner(self.config.service_spawn_rate, 20, 40, seed)

        self.crossings: Dict[str, Intersection] = {
            f"crossing_{i}": self._make_crossing(i) for i in range(NUM_CROSSINGS)
        }

    def _make_controller(self) -> SignalController:
        if self.config.ai_mode == "fixed":
            return FixedTimerController(FIXED_HIGHWAY_GREEN)
        return AdaptiveController(HIGHWAY_RULES)

    def _make_crossing(self, index: int) -> Intersection:
        crossing_id = f"crossing_{index}"
        lanes = {
            d: Lane(
                lane_id=f"{crossing_id}_{d.value}",
                direction=d,
                stop_line=self.config.stop_line,
                exit_at=self.config.lane_length + EXIT_DISTANCE,
            )
            for d in HwyDirection
        }
        return Intersection(crossing_id, (PHASE_HIGHWAY, PHASE_SERVICE), lanes, x=float(index))

    # ── Core loop ─────────────────────────────────────────

    def step(self):
        """Advance the simulation by one step of `tick_rate` seconds."""
        dt = self.config.tick_rate
        self.steps += 1

        for vehicle in self.highway_spawner.spawn(PHASE_HIGHWAY, dt):
            eastbound = vehicle.direction == HwyDirection.HIGHWAY_EAST
            self._add(vehicle, "crossing_0" if eastbound else f"crossing_{NUM_CROSSINGS - 1}")
        for crossing_id in self.crossings:
            for vehicle in self.service_spawner.spawn(PHASE_SERVICE, dt):
                self._add(vehicle, crossing_id)

        for crossing in self.crossings.values():
            for vehicle in crossing.step(dt, self.ai_controller):
                self.stats[self._group(vehicle)].record_exit(vehicle)

    def _add(self, vehicle: Vehicle, crossing_id: str):
        lane = self.crossings[crossing_id].lanes[vehicle.direction]
        vehicle.lane_id = lane.lane_id
        lane.backlog.append(vehicle)
        self.stats[self._group(vehicle)].spawned += 1

    @staticmethod
    def _group(vehicle: Vehicle) -> str:
        return "highway" if vehicle.direction in PHASE_HIGHWAY else "service"

    def tick(self) -> Dict[str, Any]:
        """Advance by one step and return the new state."""
        self.step()
        return self.get_state()

    # ── State snapshot ────────────────────────────────────

    def active_vehicles(self) -> List[Vehicle]:
        """Vehicles that have arrived and not left, including any waiting to enter."""
        return [v for crossing in self.crossings.values()
                for lane in crossing.lanes.values()
                for v in lane.vehicles + lane.backlog]

    def get_state(self) -> Dict[str, Any]:
        """JSON-serialisable snapshot for the frontend."""
        total = combine(self.stats.values())
        highway, service = self.stats["highway"], self.stats["service"]
        return {
            "tick": self.steps,
            "time": round(self.steps * self.config.tick_rate, 1),
            "stage": "highway",
            "ai_mode": self.config.ai_mode,
            "intersections": {
                cid: c.get_state(self.ai_controller) for cid, c in self.crossings.items()
            },
            "vehicles": {
                v.vehicle_id: {**vehicle_state(v), "crossing_id": cid}
                for cid, crossing in self.crossings.items()
                for lane in crossing.lanes.values()
                for v in lane.vehicles
            },
            "stats": {
                "total_spawned": total.spawned,
                "total_passed": total.passed,
                "avg_wait_time": round(total.avg_wait, 2),
                "longest_wait": round(total.longest_wait, 1),
                "active_vehicles": len(self.active_vehicles()),
                "highway_spawned": highway.spawned,
                "highway_passed": highway.passed,
                "highway_avg_wait": round(highway.avg_wait, 2),
                "service_spawned": service.spawned,
                "service_passed": service.passed,
                "service_avg_wait": round(service.avg_wait, 2),
            },
        }

    # ── Controls ──────────────────────────────────────────

    def update_config(self, spawn_rate: Optional[float] = None,
                      speed_multiplier: Optional[float] = None,
                      ai_mode: Optional[str] = None):
        """Change settings while running. Service roads get half the highway's traffic."""
        if spawn_rate is not None:
            self.config.highway_spawn_rate = spawn_rate
            self.config.service_spawn_rate = spawn_rate / 2
            self.highway_spawner.set_spawn_rate(spawn_rate)
            self.service_spawner.set_spawn_rate(spawn_rate / 2)
        if speed_multiplier is not None:
            self.config.speed_multiplier = speed_multiplier
        if ai_mode is not None:
            self.config.ai_mode = ai_mode
            self.ai_controller = self._make_controller()
