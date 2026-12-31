"""
Roads: lanes, the approaches to each signal, and turns between lanes.

Traffic drives on the left, so a "near-side" turn is a left turn. It never crosses
another moving stream: the lane it joins is always held at red.
"""

import math
from dataclasses import dataclass, field
from enum import Enum
from typing import List, Optional, Sequence, Tuple

from simulation.vehicle import (
    AMBULANCE, COMFORT_BRAKING, MIN_GAP, VEHICLE_LENGTH, Vehicle,
)

JUNCTION_LENGTH = 20.0  # metres from a stop line to the far side of the junction

# A turn follows a quarter circle that starts at the vehicle's own stop line and joins
# the new lane at the far side of the junction.
TURN_LENGTH = 11.0      # metres driven round the corner
TURN_ENTRY = JUNCTION_LENGTH - TURN_LENGTH  # where the corner starts, past the new stop line
TURN_SPEED = 6.0        # m/s
QUEUE_SPEED = 2.0       # m/s; slower traffic beyond a junction counts as a queue


class SignalState(str, Enum):
    RED = "red"
    YELLOW = "yellow"
    GREEN = "green"


@dataclass(frozen=True)
class Turn:
    """Leave the current lane at stop line `at` and join `lane` at its stop line `onto`."""

    at: int
    lane: "Lane"
    onto: int

    @property
    def start(self) -> float:
        """Position on the new lane that corresponds to the old stop line."""
        return self.lane.stop_lines[self.onto] + TURN_ENTRY


@dataclass(eq=False)
class Lane:
    """One direction of a road, with a stop line at every signal it passes."""

    lane_id: str
    stop_lines: Tuple[float, ...]   # metres from the start
    length: float                   # vehicles leave the simulation here

    vehicles: List[Vehicle] = field(default_factory=list)  # furthest along first
    backlog: List[Vehicle] = field(default_factory=list)   # no room to enter yet
    corners: List[Tuple[Vehicle, Turn]] = field(default_factory=list)  # turning off now

    def advance(self, dt: float, signals: Sequence[SignalState]) -> List[Vehicle]:
        """Move every vehicle by dt seconds and return those that left the simulation."""
        self._admit(dt)
        self.corners = [(v, t) for v, t in self.corners if v.turning_from is self]

        leader = None
        for vehicle in self.vehicles:
            self._move(vehicle, leader, dt, signals)
            leader = vehicle

        exited = [v for v in self.vehicles if v.position >= self.length]
        if exited:
            self.vehicles = [v for v in self.vehicles if v.position < self.length]
        return exited

    def _move(self, vehicle: Vehicle, leader: Optional[Vehicle], dt: float,
              signals: Sequence[SignalState]):
        obstacles = []
        if leader is not None:
            obstacles.append((leader.rear, leader.speed))
        # Vehicles turning off still block the lane until they are round the corner
        for other, turn in self.corners:
            rear = self.stop_lines[turn.at] + other.position - turn.start - VEHICLE_LENGTH
            if vehicle.position <= rear + VEHICLE_LENGTH:
                obstacles.append((rear, other.speed))

        stop_at = None
        speed_limit = math.inf
        index = self.next_stop(vehicle.position)
        if index is not None:
            line = self.stop_lines[index]
            distance = line - vehicle.position
            is_first = leader is None or leader.position > line
            turn = vehicle.turn if vehicle.turn and vehicle.turn.at == index else None

            blocked, merging_behind = False, None
            if turn is not None:
                speed_limit = math.sqrt(TURN_SPEED ** 2 + 2 * COMFORT_BRAKING * distance)
                ahead = turn.lane.last_past(turn.onto)
                if ahead is not None:
                    # Where that vehicle would be if this lane led straight round the corner
                    merging_behind = (ahead.rear - turn.start + line, ahead.speed)
                    blocked = merging_behind[0] < line + MIN_GAP
            if is_first:
                lane, onto = (turn.lane, turn.onto) if turn else (self, index)
                blocked = blocked or not lane.has_room_after(onto)

            committed = not vehicle.can_stop_within(distance)
            if signals[index] == SignalState.RED or (
                not committed and (blocked or signals[index] == SignalState.YELLOW)
            ):
                stop_at = line
            elif merging_behind is not None:
                obstacles.append(merging_behind)

        if vehicle.turning_from is not None:
            speed_limit = TURN_SPEED

        vehicle.advance(dt, obstacles, stop_at, speed_limit)

        if vehicle.turning_from is not None:
            previous = max(s for s in self.stop_lines if s < vehicle.position)
            if vehicle.position >= previous + JUNCTION_LENGTH:
                vehicle.turning_from = None

    def has_room_after(self, index: int) -> bool:
        """
        Whether one more vehicle can clear the junction at stop line `index`. If a queue
        beyond it is full, entering would mean standing in the way of the other road.
        """
        line = self.stop_lines[index]
        far_side = line + JUNCTION_LENGTH
        needed = VEHICLE_LENGTH + MIN_GAP
        for vehicle in reversed(self.vehicles):
            if vehicle.position <= line:
                continue
            if vehicle.position > far_side and vehicle.speed < QUEUE_SPEED:
                return vehicle.rear - far_side >= needed
            needed += VEHICLE_LENGTH + MIN_GAP
        return True

    def transfer_turning(self):
        """Hand vehicles that have started to turn to their new lane."""
        staying = []
        for vehicle in self.vehicles:
            turn = vehicle.turn
            if turn is None or vehicle.position <= self.stop_lines[turn.at]:
                staying.append(vehicle)
                continue
            vehicle.position += turn.start - self.stop_lines[turn.at]
            vehicle.turn = None
            vehicle.turning_from = self
            self.corners.append((vehicle, turn))
            turn.lane._insert(vehicle)
        self.vehicles = staying

    def _insert(self, vehicle: Vehicle):
        index = next((i for i, v in enumerate(self.vehicles) if v.position < vehicle.position),
                     len(self.vehicles))
        self.vehicles.insert(index, vehicle)

    def next_stop(self, position: float) -> Optional[int]:
        """Index of the next stop line, or None after the last one."""
        for index, line in enumerate(self.stop_lines):
            if position <= line:
                return index
        return None

    def last_past(self, index: int) -> Optional[Vehicle]:
        """The rearmost vehicle that has crossed stop line `index`."""
        line = self.stop_lines[index]
        return next((v for v in reversed(self.vehicles) if v.position > line), None)

    def _admit(self, dt: float):
        """Let the first backlogged vehicle in if there is room at the start of the lane."""
        if not self.backlog:
            return
        last = self.vehicles[-1] if self.vehicles else None
        if last is None or last.rear >= MIN_GAP:
            vehicle = self.backlog.pop(0)
            vehicle.speed = vehicle.max_speed
            if last is not None:
                safe = math.sqrt(last.speed ** 2 + 2 * COMFORT_BRAKING * (last.rear - MIN_GAP))
                vehicle.speed = min(vehicle.max_speed, safe)
            self.vehicles.append(vehicle)
        for vehicle in self.backlog:
            vehicle.wait_time += dt


class Approach:
    """The stretch of a lane leading up to one signal."""

    def __init__(self, lane: Lane, index: int = 0):
        self.lane = lane
        self.index = index
        self.stop_line = lane.stop_lines[index]
        self.start = lane.stop_lines[index - 1] if index else -math.inf

    @property
    def vehicles(self) -> List[Vehicle]:
        """Vehicles on the road that have not crossed the stop line, nearest first."""
        return [v for v in self.lane.vehicles if self.start < v.position <= self.stop_line]

    def within(self, distance: float) -> List[Vehicle]:
        """The same, but only up to `distance` metres before the stop line."""
        start = max(self.start, self.stop_line - distance)
        return [v for v in self.lane.vehicles if start < v.position <= self.stop_line]

    @property
    def backlog(self) -> List[Vehicle]:
        return self.lane.backlog if self.index == 0 else []

    @property
    def ambulance(self) -> Optional[Vehicle]:
        return next((v for v in self.vehicles + self.backlog if v.kind == AMBULANCE), None)
