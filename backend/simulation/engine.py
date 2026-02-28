"""
Simulation Engine — Stage 1: Single 4-way intersection.
Complete tick cycle with yellow transitions and proper vehicle queuing.
"""

from typing import Dict, List, Any, Optional
from dataclasses import dataclass, field

from simulation.road import Road, Lane, Direction, PHASE_NS, PHASE_EW

# How far past the intersection a vehicle travels before being removed
EXIT_DISTANCE = 200.0  # metres past the lane end
from simulation.vehicle import Vehicle
from simulation.intersection import Intersection, SignalState, PhaseState
from simulation.spawner import VehicleSpawner


@dataclass
class SimulationConfig:
    """Configuration for a simulation run."""

    tick_rate: float = 1.0        # seconds per tick (simulation time)
    speed_multiplier: float = 1.0 # 2.0 = 2x realtime
    spawn_rate: float = 0.3       # base spawn probability
    lane_length: float = 200.0    # metres
    stop_line: float = 180.0      # where vehicles stop at red
    ai_mode: str = "rule_based"   # "fixed" or "rule_based"
    initial_green_time: int = 30  # first phase green time


@dataclass
class SimulationStats:
    """Aggregate statistics for the simulation."""

    total_vehicles_spawned: int = 0
    total_vehicles_passed: int = 0
    total_wait_ticks: int = 0
    current_tick: int = 0

    # Per-direction stats
    passed_per_direction: Dict[str, int] = field(
        default_factory=lambda: {"north": 0, "south": 0, "east": 0, "west": 0}
    )
    wait_per_direction: Dict[str, int] = field(
        default_factory=lambda: {"north": 0, "south": 0, "east": 0, "west": 0}
    )

    @property
    def avg_wait_time(self) -> float:
        if self.total_vehicles_passed == 0:
            return 0.0
        return self.total_wait_ticks / self.total_vehicles_passed

    def avg_wait_per_direction(self, direction: str) -> float:
        passed = self.passed_per_direction.get(direction, 0)
        if passed == 0:
            return 0.0
        return self.wait_per_direction.get(direction, 0) / passed


class SimulationEngine:
    """
    Core simulation engine for Stage 1 (single 4-way intersection).

    Tick cycle:
    1. Spawn vehicles
    2. Move vehicles (respecting signals + queuing)
    3. Update signal timers (handle yellow transitions)
    4. AI decision (when green phase expires)
    5. Broadcast state snapshot
    """

    def __init__(self, config: Optional[SimulationConfig] = None):
        self.config = config or SimulationConfig()
        self.intersections: Dict[str, Intersection] = {}
        self.vehicles: Dict[str, Vehicle] = {}
        self.spawner = VehicleSpawner(spawn_rate=self.config.spawn_rate)
        self.stats = SimulationStats()
        self.is_running = False
        self.ai_controller = None  # set externally

    # ── Setup ─────────────────────────────────────────────

    def create_default_intersection(self) -> Intersection:
        """Create a simple 4-way intersection as per Stage 1 spec."""
        intersection = Intersection(
            intersection_id="main",
            x=400,
            y=300,
        )

        # Create incoming lanes for each direction
        for direction in Direction:
            lane = Lane(
                lane_id=f"lane_{direction.value}",
                direction=direction,
                length=self.config.lane_length,
                stop_line=self.config.stop_line,
            )
            intersection.incoming_lanes[direction] = lane

        # Start with North-South green
        intersection.start_green_phase(PHASE_NS, self.config.initial_green_time)

        self.intersections[intersection.intersection_id] = intersection
        return intersection

    # ── Core Loop ─────────────────────────────────────────

    def tick(self) -> Dict[str, Any]:
        """Advance the simulation by one tick. Returns full state snapshot."""
        self.stats.current_tick += 1

        # 1. Spawn new vehicles
        self._spawn_vehicles()

        # 2. Move vehicles (respecting signals & queuing)
        self._move_vehicles()

        # 3. Tick signal timers & handle yellow transitions
        self._tick_signals()

        # 4. Build and return state snapshot
        return self.get_state()

    # ── Internal Steps ────────────────────────────────────

    def _spawn_vehicles(self):
        """Spawn vehicles at the start of each lane."""
        for intersection in self.intersections.values():
            directions = list(intersection.incoming_lanes.keys())
            new_vehicles = self.spawner.maybe_spawn(directions)

            for vehicle in new_vehicles:
                lane = intersection.incoming_lanes[vehicle.direction]
                vehicle.lane_id = lane.lane_id
                vehicle.position = 0.0

                lane.vehicle_ids.append(vehicle.vehicle_id)
                lane.incoming_count += 1
                self.vehicles[vehicle.vehicle_id] = vehicle
                self.stats.total_vehicles_spawned += 1

    def _move_vehicles(self):
        """
        Move all vehicles. Vehicles:
        - Queue behind the vehicle ahead (maintain gap)
        - Stop at the stop line if signal is RED or YELLOW
        - Pass through if signal is GREEN
        """
        vehicles_to_remove = []

        for intersection in self.intersections.values():
            for direction, lane in intersection.incoming_lanes.items():
                can_pass = intersection.is_green(direction)

                # Reset per-tick counters
                lane.passed_count = 0

                # Process vehicles in order (first in queue = closest to intersection)
                # We need to sort by position (highest position first = closest to junction)
                sorted_vids = sorted(
                    lane.vehicle_ids,
                    key=lambda vid: self.vehicles[vid].position if vid in self.vehicles else 0,
                    reverse=True,
                )

                leader_position = None  # no leader for the first vehicle

                for vid in sorted_vids:
                    vehicle = self.vehicles.get(vid)
                    if vehicle is None:
                        continue

                    # Vehicles travel past lane.length through the intersection
                    # and exit at lane.length + EXIT_DISTANCE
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
                        # This vehicle becomes the leader for the next one
                        leader_position = vehicle.position

        # Remove exited vehicles
        for vid, lane, vehicle, direction in vehicles_to_remove:
            if vid in lane.vehicle_ids:
                lane.vehicle_ids.remove(vid)
            lane.passed_count += 1
            self.stats.total_vehicles_passed += 1
            self.stats.total_wait_ticks += vehicle.wait_ticks
            self.stats.passed_per_direction[direction.value] += 1
            self.stats.wait_per_direction[direction.value] += vehicle.wait_ticks
            del self.vehicles[vid]

    def _tick_signals(self):
        """
        Tick signal timers. If green phase expired → ask AI for next timings,
        then begin yellow transition.
        """
        for intersection in self.intersections.values():
            green_expired = intersection.tick_signals()

            if green_expired and self.ai_controller is not None:
                # Green phase just ended — AI decides what happens next
                lane_metrics = intersection.get_lane_metrics()
                new_timings = self.ai_controller.decide(lane_metrics)

                # Determine which pair should be green next and for how long
                next_pair, next_timer = self._parse_ai_decision(new_timings)

                # Start yellow transition → then auto-switch to next green
                intersection.start_yellow_transition(next_pair, next_timer)

            elif green_expired and self.ai_controller is None:
                # No AI — just alternate with fixed 30s
                other_pair = intersection.get_other_pair()
                intersection.start_yellow_transition(other_pair, 30)

    def _parse_ai_decision(self, timings: Dict[Direction, dict]):
        """Parse the AI output to find which pair gets green and for how long."""
        green_dirs = []
        green_timer = 30  # default

        for direction, timing in timings.items():
            if timing["state"] == "green":
                green_dirs.append(direction)
                green_timer = timing.get("timer", 30)

        # Determine the pair
        if set(green_dirs) & set(PHASE_NS):
            return PHASE_NS, green_timer
        elif set(green_dirs) & set(PHASE_EW):
            return PHASE_EW, green_timer
        else:
            return PHASE_NS, green_timer  # fallback

    # ── State Snapshot ────────────────────────────────────

    def get_state(self) -> Dict[str, Any]:
        """Build a JSON-serialisable state snapshot for the frontend."""
        intersections_state = {}
        for iid, intersection in self.intersections.items():
            signals = {}
            lanes = {}
            for d in Direction:
                sig = intersection.signals[d]
                signals[d.value] = {
                    "state": sig.state.value,
                    "timer": sig.timer,
                }
                lane = intersection.incoming_lanes.get(d)
                if lane:
                    lanes[d.value] = {
                        "queue_length": lane.queue_length,
                        "vehicle_ids": lane.vehicle_ids[:],
                    }

            intersections_state[iid] = {
                "x": intersection.x,
                "y": intersection.y,
                "signals": signals,
                "lanes": lanes,
                "phase_state": intersection.phase_state.value,
                "current_green": [d.value for d in intersection.current_green_pair],
            }

        vehicles_state = {}
        for vid, v in self.vehicles.items():
            vehicles_state[vid] = {
                "lane_id": v.lane_id,
                "direction": v.direction.value,
                "position": round(v.position, 1),
                "is_waiting": v.is_waiting,
                "wait_ticks": v.wait_ticks,
            }

        return {
            "tick": self.stats.current_tick,
            "intersections": intersections_state,
            "vehicles": vehicles_state,
            "stats": {
                "total_spawned": self.stats.total_vehicles_spawned,
                "total_passed": self.stats.total_vehicles_passed,
                "avg_wait_time": round(self.stats.avg_wait_time, 2),
                "active_vehicles": len(self.vehicles),
                "passed_per_direction": self.stats.passed_per_direction.copy(),
                "avg_wait_per_direction": {
                    d: round(self.stats.avg_wait_per_direction(d), 2)
                    for d in ["north", "south", "east", "west"]
                },
            },
        }

    # ── Controls ──────────────────────────────────────────

    def update_config(self, **kwargs):
        """Update simulation config at runtime."""
        for key, value in kwargs.items():
            if hasattr(self.config, key):
                setattr(self.config, key, value)
        self.spawner.set_spawn_rate(self.config.spawn_rate)
