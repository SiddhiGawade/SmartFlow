"""
The simulation loop shared by every stage.
"""

import random
from dataclasses import dataclass
from typing import Any, Dict, List, Literal, Optional

from ai.base import SignalController
from simulation.intersection import Intersection
from simulation.road import JUNCTION_LENGTH, TURN_ENTRY, TURN_LENGTH, Lane
from simulation.spawner import Source, VehicleSpawner
from simulation.vehicle import AMBULANCE, Vehicle

AMBULANCE_SPEED = 60 / 3.6  # m/s
PREFILL_DENSITY = 2.5  # traffic at the start of a run, compared with the rate that follows

# "adaptive" is the simple rules the website uses, "fixed" a timer, and "ai" a trained model
# that is kept for comparison
AiMode = Literal["ai", "adaptive", "fixed"]
Traffic = Literal["balanced", "east_west_heavy", "north_south_heavy"]


@dataclass
class SimulationConfig:
    """Settings for one simulation run."""

    ai_mode: AiMode = "adaptive"
    traffic: Traffic = "balanced"               # Stage 1 only
    spawn_rate: float = 0.12                    # vehicles per second on a normal lane
    speed_multiplier: float = 1.0               # 2.0 = twice real time
    ambulance_interval: Optional[float] = None  # seconds between automatic ambulances
    tick_rate: float = 0.1                      # simulated seconds per step
    seed: Optional[int] = None                  # same seed = same traffic


@dataclass
class TrafficStats:
    """
    Totals for a group of vehicles. Waits are in seconds and include vehicles that are
    still on the road, so a jam cannot hide by never letting its vehicles leave.
    """

    spawned: int = 0
    passed: int = 0
    wait_time: float = 0.0
    longest_wait: float = 0.0

    @property
    def avg_wait(self) -> float:
        return self.wait_time / self.spawned if self.spawned else 0.0

    def add_wait(self, wait_time: float):
        self.wait_time += wait_time
        self.longest_wait = max(self.longest_wait, wait_time)


class Engine:
    """
    Base simulation. Subclasses build the roads and choose the controller.

    Each step: vehicles arrive, vehicles move, signals update.
    """

    max_speed_multiplier = 5.0
    default_spawn_rate = 0.12

    def __init__(self, config: Optional[SimulationConfig] = None):
        self.config = config or SimulationConfig(spawn_rate=self.default_spawn_rate)
        self.steps = 0
        self.lanes: List[Lane] = []
        self.intersections: Dict[str, Intersection] = {}
        self.finished: Dict[str, TrafficStats] = {}   # vehicles that have left, by group
        self.ambulance_stats = TrafficStats()

        self.spawner = VehicleSpawner(self._build(), self.config.seed)
        for source in self.spawner.sources:
            self.finished.setdefault(source.group, TrafficStats())
        self.controller = self._make_controller()

        # Which signal each stop line of each lane obeys
        self._signals = {
            lane.lane_id: sorted(
                ((a.index, intersection, direction)
                 for intersection in self.intersections.values()
                 for direction, a in intersection.approaches.items() if a.lane is lane),
                key=lambda item: item[0],
            )
            for lane in self.lanes
        }
        self._ambulance_random = random.Random(self.config.seed)
        self._next_ambulance = self._schedule_ambulance(first=True)

    # ── For subclasses ────────────────────────────────────

    def _build(self) -> List[Source]:
        """Create self.lanes and self.intersections; return where vehicles enter."""
        raise NotImplementedError

    def _make_controller(self) -> SignalController:
        raise NotImplementedError

    # ── Core loop ─────────────────────────────────────────

    @property
    def time(self) -> float:
        return self.steps * self.config.tick_rate

    def step(self):
        """Advance the simulation by one step of `tick_rate` seconds."""
        dt = self.config.tick_rate
        self.steps += 1

        self.spawner.spawn(self.config.spawn_rate, dt)
        if self._next_ambulance is not None and self.time >= self._next_ambulance:
            self.add_ambulance()
            self._next_ambulance = self._schedule_ambulance()

        # Read every signal before anything moves, so all lanes see the same moment
        signals = {
            lane.lane_id: [i.signal_state(d) for _, i, d in self._signals[lane.lane_id]]
            for lane in self.lanes
        }
        for lane in self.lanes:
            for vehicle in lane.advance(dt, signals[lane.lane_id]):
                self._record_exit(vehicle)
        for lane in self.lanes:
            lane.transfer_turning()
        for intersection in self.intersections.values():
            intersection.update_signals(dt, self.controller)

    def prefill(self):
        """Begin with a busy road, so viewers do not wait for the first vehicle."""
        self.spawner.prefill(self.config.spawn_rate * PREFILL_DENSITY)

    def _record_exit(self, vehicle: Vehicle):
        if vehicle.kind == AMBULANCE:
            stats = self.ambulance_stats
        else:
            stats = self.finished[vehicle.group]
        stats.spawned += 1
        stats.passed += 1
        stats.add_wait(vehicle.wait_time)

    # ── Ambulances ────────────────────────────────────────

    def add_ambulance(self) -> bool:
        """Send one ambulance down a random road. Only one can be on its way at a time."""
        if any(i.emergency for i in self.intersections.values()) or any(
            v.kind == AMBULANCE for lane in self.lanes for v in lane.vehicles + lane.backlog
        ):
            return False
        source = self._ambulance_random.choice(self.spawner.sources)
        ambulance = Vehicle(source.group, AMBULANCE_SPEED, kind=AMBULANCE)
        source.lane.backlog.insert(0, ambulance)
        return True

    def _schedule_ambulance(self, first: bool = False) -> Optional[float]:
        if self.config.ambulance_interval is None:
            return None
        # Show the first one soon, so viewers do not have to wait
        return self.time + (8.0 if first else self.config.ambulance_interval)

    # ── Results ───────────────────────────────────────────

    def active_vehicles(self) -> List[Vehicle]:
        """Vehicles that have arrived and not left, including any waiting to enter."""
        return [v for lane in self.lanes for v in lane.vehicles + lane.backlog]

    def stats(self) -> Dict[str, TrafficStats]:
        """Statistics so far for each group, plus "total". Ambulances are separate."""
        groups = {
            name: TrafficStats(s.spawned, s.passed, s.wait_time, s.longest_wait)
            for name, s in self.finished.items()
        }
        for vehicle in self.active_vehicles():
            if vehicle.kind != AMBULANCE:
                groups[vehicle.group].spawned += 1
                groups[vehicle.group].add_wait(vehicle.wait_time)

        total = TrafficStats(
            spawned=sum(g.spawned for g in groups.values()),
            passed=sum(g.passed for g in groups.values()),
            wait_time=sum(g.wait_time for g in groups.values()),
            longest_wait=max(g.longest_wait for g in groups.values()),
        )
        return {"total": total, **groups}

    def get_layout(self) -> Dict[str, Any]:
        """Fixed measurements the frontend needs to draw the roads, in metres."""
        return {
            "junction_length": JUNCTION_LENGTH,
            "turn_entry": TURN_ENTRY,
            "turn_length": TURN_LENGTH,
            "lanes": {
                lane.lane_id: {"stop_lines": lane.stop_lines, "length": lane.length}
                for lane in self.lanes
            },
        }

    def get_state(self) -> Dict[str, Any]:
        """JSON-serialisable snapshot for the frontend."""
        return {
            "time": round(self.time, 1),
            "ai_mode": self.config.ai_mode,
            "speed_multiplier": self.config.speed_multiplier,
            "spawn_rate": self.config.spawn_rate,
            "intersections": {
                name: i.get_state(self.controller) for name, i in self.intersections.items()
            },
            "vehicles": {
                v.vehicle_id: self._vehicle_state(v, lane)
                for lane in self.lanes for v in lane.vehicles
            },
            "stats": {name: stats_state(s) for name, s in self.stats().items()},
            "ambulances": stats_state(self.ambulance_stats),
        }

    @staticmethod
    def _vehicle_state(vehicle: Vehicle, lane: Lane) -> Dict[str, Any]:
        state = {
            "lane": lane.lane_id,
            "position": round(vehicle.position, 2),
            "speed": round(vehicle.speed, 1),
            "waiting": vehicle.is_waiting,
        }
        if vehicle.kind != "car":
            state["kind"] = vehicle.kind
        if vehicle.turning_from is not None:
            state["turning_from"] = vehicle.turning_from.lane_id
        return state

    # ── Controls ──────────────────────────────────────────

    def update_config(self, **changes):
        """Change settings while running."""
        for name, value in changes.items():
            setattr(self.config, name, value)
        self.config.speed_multiplier = min(
            self.config.speed_multiplier, self.max_speed_multiplier)
        if "ai_mode" in changes:
            self.controller = self._make_controller()
        if "ambulance_interval" in changes:
            self._next_ambulance = self._schedule_ambulance(first=True)


def stats_state(stats: TrafficStats) -> Dict[str, Any]:
    return {
        "spawned": stats.spawned,
        "passed": stats.passed,
        "avg_wait": round(stats.avg_wait, 1),
        "longest_wait": round(stats.longest_wait, 1),
    }
