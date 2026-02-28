"""
Simulation Engine — the main loop that ties everything together.
"""

import time
from typing import Dict, List, Any, Optional
from dataclasses import dataclass, field

from simulation.road import Road, Lane, Direction
from simulation.vehicle import Vehicle
from simulation.intersection import Intersection, SignalState
from simulation.spawner import VehicleSpawner


@dataclass
class SimulationConfig:
    """Configuration for a simulation run."""

    tick_rate: float = 1.0  # seconds per tick (simulation time)
    speed_multiplier: float = 1.0  # 2.0 = 2x speed
    spawn_rate: float = 0.3
    lane_length: float = 200.0
    ai_mode: str = "rule_based"  # "fixed", "rule_based", "optimizer"


@dataclass
class SimulationStats:
    """Aggregate statistics for the simulation."""

    total_vehicles_spawned: int = 0
    total_vehicles_passed: int = 0
    total_wait_ticks: int = 0
    current_tick: int = 0

    @property
    def avg_wait_time(self) -> float:
        if self.total_vehicles_passed == 0:
            return 0.0
        return self.total_wait_ticks / self.total_vehicles_passed


class SimulationEngine:
    """
    Core simulation engine.

    Manages intersections, vehicles, signals, and the clock.
    Designed to be driven externally (call `tick()` each step).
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
        """Create a simple 4-way intersection for initial demo."""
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
            )
            intersection.incoming_lanes[direction] = lane

        # Start with North-South green
        intersection.set_signal(Direction.NORTH, SignalState.GREEN, timer=30)
        intersection.set_signal(Direction.SOUTH, SignalState.GREEN, timer=30)
        intersection.set_signal(Direction.EAST, SignalState.RED)
        intersection.set_signal(Direction.WEST, SignalState.RED)

        self.intersections[intersection.intersection_id] = intersection
        return intersection

    # ── Core Loop ─────────────────────────────────────────

    def tick(self) -> Dict[str, Any]:
        """
        Advance the simulation by one tick.
        Returns the full state snapshot for the frontend.
        """
        self.stats.current_tick += 1

        # 1. Spawn new vehicles
        self._spawn_vehicles()

        # 2. Move vehicles & handle signals
        self._move_vehicles()

        # 3. Tick signal timers
        self._tick_signals()

        # 4. Let AI decide new signal timings (if a signal expired)
        self._run_ai()

        # 5. Build and return state snapshot
        return self.get_state()

    # ── Internal Steps ────────────────────────────────────

    def _spawn_vehicles(self):
        """Spawn vehicles into intersection lanes."""
        for intersection in self.intersections.values():
            directions = list(intersection.incoming_lanes.keys())
            new_vehicles = self.spawner.maybe_spawn(directions)

            for vehicle in new_vehicles:
                lane = intersection.incoming_lanes[vehicle.direction]
                vehicle.lane_id = lane.lane_id
                lane.vehicle_ids.append(vehicle.vehicle_id)
                self.vehicles[vehicle.vehicle_id] = vehicle
                self.stats.total_vehicles_spawned += 1

    def _move_vehicles(self):
        """Move all vehicles and handle stopping at red lights."""
        vehicles_to_remove = []

        for intersection in self.intersections.values():
            green_dirs = intersection.get_green_directions()

            for direction, lane in intersection.incoming_lanes.items():
                for vid in lane.vehicle_ids:
                    vehicle = self.vehicles.get(vid)
                    if vehicle is None:
                        continue

                    # Check if near intersection and signal is red
                    near_intersection = vehicle.position >= (lane.length - 20)

                    if near_intersection and direction not in green_dirs:
                        vehicle.is_waiting = True
                    else:
                        vehicle.is_waiting = False

                    exited = vehicle.advance(
                        dt=self.config.tick_rate,
                        lane_length=lane.length,
                    )

                    if exited:
                        vehicles_to_remove.append((vid, lane, vehicle))

        # Remove exited vehicles
        for vid, lane, vehicle in vehicles_to_remove:
            if vid in lane.vehicle_ids:
                lane.vehicle_ids.remove(vid)
            self.stats.total_vehicles_passed += 1
            self.stats.total_wait_ticks += vehicle.wait_ticks
            del self.vehicles[vid]

    def _tick_signals(self):
        """Tick down signal timers."""
        for intersection in self.intersections.values():
            intersection.tick_signals()

    def _run_ai(self):
        """Invoke the AI controller to update signals if needed."""
        if self.ai_controller is None:
            return

        for intersection in self.intersections.values():
            # Check if any signal has expired (timer == 0 with GREEN)
            needs_update = any(
                s.state == SignalState.GREEN and s.timer == 0
                for s in intersection.signals.values()
            )
            if needs_update:
                # Collect lane metrics
                lane_metrics = {}
                for direction, lane in intersection.incoming_lanes.items():
                    lane_metrics[direction] = {
                        "queue_length": lane.queue_length,
                        "signal_state": intersection.signals[direction].state.value,
                        "cycles_since_green": intersection.signals[direction].cycles_since_green,
                    }

                # Ask AI for new timings
                new_timings = self.ai_controller.decide(lane_metrics)

                # Apply new signal states
                for direction, timing in new_timings.items():
                    intersection.set_signal(
                        direction,
                        SignalState(timing["state"]),
                        timer=timing["timer"],
                    )

    # ── State Snapshot ────────────────────────────────────

    def get_state(self) -> Dict[str, Any]:
        """Build a JSON-serialisable state snapshot."""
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
            },
        }

    # ── Controls ──────────────────────────────────────────

    def update_config(self, **kwargs):
        """Update simulation config at runtime."""
        for key, value in kwargs.items():
            if hasattr(self.config, key):
                setattr(self.config, key, value)
        self.spawner.set_spawn_rate(self.config.spawn_rate)
