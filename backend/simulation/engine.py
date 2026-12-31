"""
Simulation Engine — Stage 1: single 4-way intersection.
"""

from dataclasses import dataclass
from typing import Any, Dict, List, Optional

from ai.adaptive import AdaptiveController
from ai.base import SignalController
from ai.fixed_timer import FixedTimerController
from simulation.intersection import Intersection
from simulation.road import PHASE_EW, PHASE_NS, Direction, Lane
from simulation.spawner import VehicleSpawner
from simulation.vehicle import Vehicle

EXIT_DISTANCE = 200.0   # metres driven past the junction before a vehicle is removed
JUNCTION_LENGTH = 20.0  # metres from the stop line to the far side of the junction


@dataclass
class SimulationConfig:
    """Configuration for a simulation run."""

    tick_rate: float = 0.1         # simulated seconds per step
    speed_multiplier: float = 1.0  # 2.0 = twice real time
    spawn_rate: float = 0.12       # vehicles per second in each lane
    lane_length: float = 200.0     # metres, including the junction
    ai_mode: str = "adaptive"      # "adaptive" or "fixed"
    seed: Optional[int] = None     # same seed = same traffic

    @property
    def stop_line(self) -> float:
        return self.lane_length - JUNCTION_LENGTH


@dataclass
class TrafficStats:
    """Totals for a group of vehicles. Waits are in seconds."""

    spawned: int = 0
    passed: int = 0
    wait_time: float = 0.0      # total over vehicles that have left
    longest_wait: float = 0.0

    @property
    def avg_wait(self) -> float:
        return self.wait_time / self.passed if self.passed else 0.0

    def record_exit(self, vehicle: Vehicle):
        self.passed += 1
        self.wait_time += vehicle.wait_time
        self.longest_wait = max(self.longest_wait, vehicle.wait_time)


class SimulationEngine:
    """
    Stage 1 simulation. Each step: vehicles arrive, vehicles move, signals update.
    """

    def __init__(self, config: Optional[SimulationConfig] = None):
        self.config = config or SimulationConfig()
        self.is_running = False
        self.steps = 0
        self.stats = {d: TrafficStats() for d in Direction}
        self.spawner = VehicleSpawner(self.config.spawn_rate, 25, 45, self.config.seed)
        self.ai_controller = self._make_controller()

        lanes = {
            d: Lane(
                lane_id=f"lane_{d.value}",
                direction=d,
                stop_line=self.config.stop_line,
                exit_at=self.config.lane_length + EXIT_DISTANCE,
            )
            for d in Direction
        }
        self.intersection = Intersection("main", (PHASE_NS, PHASE_EW), lanes, x=400, y=300)

    def _make_controller(self) -> SignalController:
        if self.config.ai_mode == "fixed":
            return FixedTimerController()
        return AdaptiveController()

    # ── Core loop ─────────────────────────────────────────

    def step(self):
        """Advance the simulation by one step of `tick_rate` seconds."""
        dt = self.config.tick_rate
        self.steps += 1

        for vehicle in self.spawner.spawn(Direction, dt):
            lane = self.intersection.lanes[vehicle.direction]
            vehicle.lane_id = lane.lane_id
            lane.backlog.append(vehicle)
            self.stats[vehicle.direction].spawned += 1

        for vehicle in self.intersection.step(dt, self.ai_controller):
            self.stats[vehicle.direction].record_exit(vehicle)

    def tick(self) -> Dict[str, Any]:
        """Advance by one step and return the new state."""
        self.step()
        return self.get_state()

    # ── State snapshot ────────────────────────────────────

    def active_vehicles(self) -> List[Vehicle]:
        """Vehicles that have arrived and not left, including any waiting to enter."""
        return [v for lane in self.intersection.lanes.values()
                for v in lane.vehicles + lane.backlog]

    def get_state(self) -> Dict[str, Any]:
        """JSON-serialisable snapshot for the frontend."""
        total = combine(self.stats.values())
        return {
            "tick": self.steps,
            "time": round(self.steps * self.config.tick_rate, 1),
            "ai_mode": self.config.ai_mode,
            "intersections": {"main": self.intersection.get_state(self.ai_controller)},
            "vehicles": {
                v.vehicle_id: vehicle_state(v)
                for lane in self.intersection.lanes.values()
                for v in lane.vehicles
            },
            "stats": {
                "total_spawned": total.spawned,
                "total_passed": total.passed,
                "avg_wait_time": round(total.avg_wait, 2),
                "longest_wait": round(total.longest_wait, 1),
                "active_vehicles": len(self.active_vehicles()),
                "passed_per_direction": {d.value: s.passed for d, s in self.stats.items()},
                "avg_wait_per_direction": {
                    d.value: round(s.avg_wait, 2) for d, s in self.stats.items()
                },
            },
        }

    # ── Controls ──────────────────────────────────────────

    def update_config(self, spawn_rate: Optional[float] = None,
                      speed_multiplier: Optional[float] = None,
                      ai_mode: Optional[str] = None):
        """Change settings while running."""
        if spawn_rate is not None:
            self.config.spawn_rate = spawn_rate
            self.spawner.set_spawn_rate(spawn_rate)
        if speed_multiplier is not None:
            self.config.speed_multiplier = speed_multiplier
        if ai_mode is not None:
            self.config.ai_mode = ai_mode
            self.ai_controller = self._make_controller()


def combine(groups) -> TrafficStats:
    """Add several TrafficStats together."""
    groups = list(groups)
    return TrafficStats(
        spawned=sum(g.spawned for g in groups),
        passed=sum(g.passed for g in groups),
        wait_time=sum(g.wait_time for g in groups),
        longest_wait=max(g.longest_wait for g in groups),
    )


def vehicle_state(vehicle: Vehicle) -> Dict[str, Any]:
    return {
        "lane_id": vehicle.lane_id,
        "direction": vehicle.direction.value,
        "position": round(vehicle.position, 1),
        "speed": round(vehicle.speed, 1),
        "is_waiting": vehicle.is_waiting,
        "wait_time": round(vehicle.wait_time, 1),
    }
