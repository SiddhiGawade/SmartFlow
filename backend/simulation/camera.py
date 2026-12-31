"""
Simulated cameras. Each signal has one that looks down its lane.

There is no video: the simulation already knows where every vehicle is, so a camera
simply reports what a real one with computer vision could count.
"""

import math
from typing import Set

from ai.base import Picture
from simulation.road import Approach
from simulation.vehicle import Vehicle

CAMERA_RANGE = 60.0   # metres before the stop line
CLOSE = 30.0          # metres
MEMORY = 60.0         # seconds over which arrivals are averaged
INTERVAL = 1.0        # seconds between two looks for new arrivals
EPSILON = 1e-6


class Camera:
    def __init__(self, approach: Approach):
        self.approach = approach
        self.arrivals = 0.0            # vehicles per second
        self._known: Set[Vehicle] = set()
        self._since = 0.0

    def update(self, dt: float):
        """Count the vehicles that have come into view."""
        self._since += dt
        if self._since < INTERVAL - EPSILON:
            return
        seen = set(self.approach.within(CAMERA_RANGE))
        part = self._since / MEMORY
        self.arrivals += (len(seen - self._known) / self._since - self.arrivals) * part
        self._known = seen
        self._since = 0.0

    def picture(self) -> Picture:
        line = self.approach.stop_line
        vehicles = self.approach.within(CAMERA_RANGE)
        distances = [line - v.position for v in vehicles]
        waits = [v.wait_time for v in vehicles]
        return Picture(
            vehicles=len(vehicles),
            standing=sum(v.is_waiting for v in vehicles),
            close=sum(d <= CLOSE for d in distances),
            nearest=min(distances, default=CAMERA_RANGE),
            furthest=max(distances, default=0.0),
            longest_wait=max(waits, default=0.0),
            total_wait=math.fsum(waits),
            arrivals=self.arrivals,
        )
