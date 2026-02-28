"""
Simulation Engine — Stage 2: Highway with 3 Service Road Crossings.
Complete tick cycle with yellow transitions, priority-based signals,
and per-crossing independent AI decisions.
"""

import uuid
import random
from typing import Dict, List, Any, Optional
from dataclasses import dataclass, field

from simulation.highway_road import (
    HwyDirection, HwyLane,
    PHASE_HIGHWAY, PHASE_SERVICE,
    NUM_CROSSINGS, CROSSING_SPACING,
)
from simulation.highway_intersection import HighwayIntersection
from simulation.intersection import SignalState, PhaseState

EXIT_DISTANCE = 200.0  # metres past the lane end before removal
VEHICLE_GAP = 8.0


# ── Vehicle (reusable, direction-agnostic) ───────────────

@dataclass
class HwyVehicle:
    """A vehicle on the highway or service road."""
    vehicle_id: str = field(default_factory=lambda: str(uuid.uuid4())[:8])
    lane_id: str = ""
    direction: HwyDirection = HwyDirection.HIGHWAY_EAST
    crossing_id: str = ""         # which crossing this vehicle belongs to

    position: float = 0.0
    speed: float = 40.0

    is_waiting: bool = False
    wait_ticks: int = 0

    def advance(self, dt: float, lane_length: float,
                stop_line: float, can_pass: bool,
                leader_position: float | None = None) -> bool:
        speed_m_per_s = self.speed * (1000.0 / 3600.0)
        desired_position = self.position + speed_m_per_s * dt

        if not can_pass and self.position <= stop_line:
            desired_position = min(desired_position, stop_line)

        if leader_position is not None:
            max_allowed = leader_position - VEHICLE_GAP
            desired_position = min(desired_position, max_allowed)

        if desired_position <= self.position:
            self.is_waiting = True
            self.wait_ticks += 1
            return False

        self.is_waiting = False
        self.position = desired_position

        if self.position >= lane_length:
            return True
        return False


# ── Config ───────────────────────────────────────────────

@dataclass
class HwySimulationConfig:
    """Configuration for Stage 2 simulation."""
    tick_rate: float = 1.0
    speed_multiplier: float = 1.0
    highway_spawn_rate: float = 0.4
    service_spawn_rate: float = 0.2
    lane_length: float = 200.0
    stop_line: float = 180.0
    ai_mode: str = "highway_rule_based"
    initial_green_time: int = 35


# ── Stats ────────────────────────────────────────────────

@dataclass
class HwySimulationStats:
    """Aggregate statistics for Stage 2."""
    total_vehicles_spawned: int = 0
    total_vehicles_passed: int = 0
    total_wait_ticks: int = 0
    current_tick: int = 0

    highway_spawned: int = 0
    highway_passed: int = 0
    highway_wait_ticks: int = 0

    service_spawned: int = 0
    service_passed: int = 0
    service_wait_ticks: int = 0

    @property
    def avg_wait_time(self) -> float:
        if self.total_vehicles_passed == 0:
            return 0.0
        return self.total_wait_ticks / self.total_vehicles_passed

    @property
    def highway_avg_wait(self) -> float:
        if self.highway_passed == 0:
            return 0.0
        return self.highway_wait_ticks / self.highway_passed

    @property
    def service_avg_wait(self) -> float:
        if self.service_passed == 0:
            return 0.0
        return self.service_wait_ticks / self.service_passed


# ── Spawner ──────────────────────────────────────────────

class HwyVehicleSpawner:
    """Spawns vehicles for highway and service roads with separate rates."""

    def __init__(self, highway_rate: float = 0.4, service_rate: float = 0.2):
        self.highway_rate = highway_rate
        self.service_rate = service_rate

    def maybe_spawn_highway(self, direction: HwyDirection) -> Optional[HwyVehicle]:
        if random.random() < self.highway_rate:
            return HwyVehicle(
                direction=direction,
                speed=random.uniform(35.0, 55.0),
            )
        return None

    def maybe_spawn_service(self, direction: HwyDirection, crossing_id: str) -> Optional[HwyVehicle]:
        if random.random() < self.service_rate:
            return HwyVehicle(
                direction=direction,
                crossing_id=crossing_id,
                speed=random.uniform(20.0, 40.0),
            )
        return None

    def set_highway_rate(self, rate: float):
        self.highway_rate = max(0.0, min(1.0, rate))

    def set_service_rate(self, rate: float):
        self.service_rate = max(0.0, min(1.0, rate))


# ── Engine ───────────────────────────────────────────────

class HighwaySimulationEngine:
    """
    Core simulation engine for Stage 2 (Highway + Service Roads).

    Tick cycle:
    1. Spawn vehicles (highway + service)
    2. Move vehicles (respecting per-crossing signals)
    3. Tick signal timers per crossing
    4. AI decision per crossing when its phase expires
    5. Build and return state snapshot
    """

    def __init__(self, config: Optional[HwySimulationConfig] = None):
        self.config = config or HwySimulationConfig()
        self.crossings: Dict[str, HighwayIntersection] = {}
        self.vehicles: Dict[str, HwyVehicle] = {}
        self.spawner = HwyVehicleSpawner(
            highway_rate=self.config.highway_spawn_rate,
            service_rate=self.config.service_spawn_rate,
        )
        self.stats = HwySimulationStats()
        self.is_running = False
        self.ai_controller = None  # set externally

    # ── Setup ─────────────────────────────────────────────

    def create_highway_crossings(self):
        """Create 3 crossings along the highway."""
        for i in range(NUM_CROSSINGS):
            crossing_id = f"crossing_{i}"
            crossing = HighwayIntersection(
                intersection_id=crossing_id,
                x=float(i),   # logical x; frontend maps to pixels
                y=0.0,
            )

            # Create lanes for each direction at this crossing
            for direction in HwyDirection:
                lane = HwyLane(
                    lane_id=f"{crossing_id}_{direction.value}",
                    direction=direction,
                    crossing_id=crossing_id,
                    length=self.config.lane_length,
                    stop_line=self.config.stop_line,
                )
                crossing.incoming_lanes[direction] = lane

            # Start with highway green
            crossing.start_green_phase(PHASE_HIGHWAY, self.config.initial_green_time)
            self.crossings[crossing_id] = crossing

    # ── Core Loop ─────────────────────────────────────────

    def tick(self) -> Dict[str, Any]:
        """Advance simulation by one tick."""
        self.stats.current_tick += 1
        self._spawn_vehicles()
        self._move_vehicles()
        self._tick_signals()
        return self.get_state()

    # ── Spawn ─────────────────────────────────────────────

    def _spawn_vehicles(self):
        """Spawn highway vehicles at edges and service vehicles at each crossing."""
        # Highway vehicles — spawn on eastbound (left edge) and westbound (right edge)
        for direction in [HwyDirection.HIGHWAY_EAST, HwyDirection.HIGHWAY_WEST]:
            v = self.spawner.maybe_spawn_highway(direction)
            if v:
                # Highway vehicles interact with ALL crossings
                # Place them in the FIRST crossing's lane for their direction
                if direction == HwyDirection.HIGHWAY_EAST:
                    first_crossing = "crossing_0"
                else:
                    first_crossing = f"crossing_{NUM_CROSSINGS - 1}"

                v.crossing_id = first_crossing
                lane = self.crossings[first_crossing].incoming_lanes[direction]
                v.lane_id = lane.lane_id
                v.position = 0.0

                lane.vehicle_ids.append(v.vehicle_id)
                lane.incoming_count += 1
                self.vehicles[v.vehicle_id] = v
                self.stats.total_vehicles_spawned += 1
                self.stats.highway_spawned += 1

        # Service road vehicles — spawn at each crossing
        for crossing_id, crossing in self.crossings.items():
            for direction in [HwyDirection.SERVICE_NORTH, HwyDirection.SERVICE_SOUTH]:
                v = self.spawner.maybe_spawn_service(direction, crossing_id)
                if v:
                    lane = crossing.incoming_lanes[direction]
                    v.lane_id = lane.lane_id
                    v.position = 0.0

                    lane.vehicle_ids.append(v.vehicle_id)
                    lane.incoming_count += 1
                    self.vehicles[v.vehicle_id] = v
                    self.stats.total_vehicles_spawned += 1
                    self.stats.service_spawned += 1

    # ── Move ──────────────────────────────────────────────

    def _move_vehicles(self):
        """Move all vehicles respecting per-crossing signals."""
        vehicles_to_remove = []

        for crossing_id, crossing in self.crossings.items():
            for direction, lane in crossing.incoming_lanes.items():
                can_pass = crossing.is_green(direction)
                lane.passed_count = 0

                sorted_vids = sorted(
                    lane.vehicle_ids,
                    key=lambda vid: self.vehicles[vid].position if vid in self.vehicles else 0,
                    reverse=True,
                )

                leader_position = None

                for vid in sorted_vids:
                    vehicle = self.vehicles.get(vid)
                    if vehicle is None:
                        continue

                    exited = vehicle.advance(
                        dt=self.config.tick_rate,
                        lane_length=lane.length + EXIT_DISTANCE,
                        stop_line=lane.stop_line,
                        can_pass=can_pass,
                        leader_position=leader_position,
                    )

                    if exited:
                        vehicles_to_remove.append((vid, lane, vehicle, direction))
                    else:
                        leader_position = vehicle.position

        # Remove exited vehicles
        for vid, lane, vehicle, direction in vehicles_to_remove:
            if vid in lane.vehicle_ids:
                lane.vehicle_ids.remove(vid)
            lane.passed_count += 1
            self.stats.total_vehicles_passed += 1
            self.stats.total_wait_ticks += vehicle.wait_ticks

            is_highway = direction in PHASE_HIGHWAY
            if is_highway:
                self.stats.highway_passed += 1
                self.stats.highway_wait_ticks += vehicle.wait_ticks
            else:
                self.stats.service_passed += 1
                self.stats.service_wait_ticks += vehicle.wait_ticks

            if vid in self.vehicles:
                del self.vehicles[vid]

    # ── Signals ───────────────────────────────────────────

    def _tick_signals(self):
        """Tick each crossing's signals independently. AI decides per crossing."""
        for crossing_id, crossing in self.crossings.items():
            green_expired = crossing.tick_signals()

            if green_expired and self.ai_controller is not None:
                lane_metrics = crossing.get_lane_metrics()
                new_timings = self.ai_controller.decide(lane_metrics)

                next_pair, next_timer = self._parse_ai_decision(new_timings)
                crossing.start_yellow_transition(next_pair, next_timer)

            elif green_expired and self.ai_controller is None:
                other_pair = crossing.get_other_pair()
                crossing.start_yellow_transition(other_pair, 30)

    def _parse_ai_decision(self, timings: Dict):
        """Parse AI output to find which pair gets green and for how long."""
        green_dirs = []
        green_timer = 30

        for direction, timing in timings.items():
            if timing["state"] == "green":
                green_dirs.append(direction)
                green_timer = timing.get("timer", 30)

        hwy_set = set(PHASE_HIGHWAY)
        svc_set = set(PHASE_SERVICE)

        if set(green_dirs) & hwy_set:
            return PHASE_HIGHWAY, green_timer
        elif set(green_dirs) & svc_set:
            return PHASE_SERVICE, green_timer
        else:
            return PHASE_HIGHWAY, green_timer  # fallback

    # ── State Snapshot ────────────────────────────────────

    def get_state(self) -> Dict[str, Any]:
        """Build a JSON-serialisable state snapshot for the frontend."""
        crossings_state = {}
        for cid, crossing in self.crossings.items():
            signals = {}
            lanes = {}
            for d in HwyDirection:
                sig = crossing.signals[d]
                signals[d.value] = {
                    "state": sig.state.value,
                    "timer": sig.timer,
                }
                lane = crossing.incoming_lanes.get(d)
                if lane:
                    lanes[d.value] = {
                        "queue_length": lane.queue_length,
                        "vehicle_ids": lane.vehicle_ids[:],
                    }

            crossings_state[cid] = {
                "x": crossing.x,
                "y": crossing.y,
                "signals": signals,
                "lanes": lanes,
                "phase_state": crossing.phase_state.value,
                "current_green": [d.value for d in crossing.current_green_pair],
            }

        vehicles_state = {}
        for vid, v in self.vehicles.items():
            vehicles_state[vid] = {
                "lane_id": v.lane_id,
                "direction": v.direction.value,
                "crossing_id": v.crossing_id,
                "position": round(v.position, 1),
                "is_waiting": v.is_waiting,
                "wait_ticks": v.wait_ticks,
            }

        return {
            "tick": self.stats.current_tick,
            "stage": "highway",
            "intersections": crossings_state,
            "vehicles": vehicles_state,
            "stats": {
                "total_spawned": self.stats.total_vehicles_spawned,
                "total_passed": self.stats.total_vehicles_passed,
                "avg_wait_time": round(self.stats.avg_wait_time, 2),
                "active_vehicles": len(self.vehicles),
                "highway_spawned": self.stats.highway_spawned,
                "highway_passed": self.stats.highway_passed,
                "highway_avg_wait": round(self.stats.highway_avg_wait, 2),
                "service_spawned": self.stats.service_spawned,
                "service_passed": self.stats.service_passed,
                "service_avg_wait": round(self.stats.service_avg_wait, 2),
            },
        }

    # ── Controls ──────────────────────────────────────────

    def update_config(self, **kwargs):
        """Update simulation config at runtime."""
        for key, value in kwargs.items():
            if hasattr(self.config, key):
                setattr(self.config, key, value)
        self.spawner.set_highway_rate(self.config.highway_spawn_rate)
        self.spawner.set_service_rate(self.config.service_spawn_rate)
