// Where the simulated roads are in the 3D scene. 1 unit = 1 metre, x = east, z = south.
//
// The backend describes a vehicle by its lane and its distance along that lane. This file
// turns that into a place and a heading. Traffic drives on the left.

export const LANE_OFFSET = 3; // from the middle of the road to the middle of a lane
export const ROAD_HALF_WIDTH = 6;
export const STOP_LINE = 10; // from the middle of a junction to its stop lines
export const VEHICLE_LENGTH = 5;

const TURN_RADIUS = STOP_LINE - LANE_OFFSET;
const TURN_LENGTH = (TURN_RADIUS * Math.PI) / 2;

const HEADINGS = {
  north: { x: 0, z: -1 },
  south: { x: 0, z: 1 },
  east: { x: 1, z: 0 },
  west: { x: -1, z: 0 },
};

const leftOf = (heading) => ({ x: heading.z, z: -heading.x });

const CROSSING_SPACING = 120;
const CROSSINGS = [-CROSSING_SPACING, 0, CROSSING_SPACING].map((x) => ({ x, z: 0 }));

/**
 * `lanes`: for each lane, its direction, the junctions it passes in driving order, and the
 *   name of its signal at those junctions.
 * `labels`: names to write on the map (optional).
 * `districts`: what stands between the roads, from west to east on each side of the
 *   east-west road, and `hospital` is the middle of the hospital.
 * `view`: how much of the map the camera shows from above, measured from the middle, and
 *   where it stands for the city view: how many metres from the junction, in which direction.
 */
export const MAPS = {
  stage1: {
    junctions: { main: { x: 0, z: 0 } },
    lanes: Object.fromEntries(
      Object.keys(HEADINGS).map((d) => [d, { direction: d, signal: d, junctions: ['main'] }]),
    ),
    districts: { north: ['offices', 'shops'], south: ['homes', 'park'] },
    hospital: { x: 34, z: -28 },
    view: { halfWidth: 72, halfDepth: 68, city: { direction: [0.62, 0.5, 1], distance: 82 } },
  },
  stage2: {
    junctions: Object.fromEntries(CROSSINGS.map((place, i) => [`crossing_${i}`, place])),
    lanes: {
      highway_east: {
        direction: 'east',
        signal: 'highway_east',
        junctions: ['crossing_0', 'crossing_1', 'crossing_2'],
      },
      highway_west: {
        direction: 'west',
        signal: 'highway_west',
        junctions: ['crossing_2', 'crossing_1', 'crossing_0'],
      },
      ...Object.fromEntries(
        CROSSINGS.flatMap((_, i) =>
          ['north', 'south'].map((d) => [
            `service_${d}_${i}`,
            { direction: d, signal: `service_${d}`, junctions: [`crossing_${i}`] },
          ]),
        ),
      ),
    },
    labels: CROSSINGS.map(({ x }, i) => ({
      junction: `crossing_${i}`,
      text: `Crossing ${i + 1}`,
      x: x - 26,
      z: -13,
    })),
    districts: {
      north: ['homes', 'shops', 'offices', 'park'],
      south: ['park', 'homes', 'homes', 'park'],
    },
    hospital: { x: 88, z: -28 },
    view: { halfWidth: 160, halfDepth: 70, city: { direction: [1, 0.5, 0.42], distance: 105 } },
  },
};

const pose = (x, z, heading) => ({ x, z, angle: Math.atan2(heading.x, heading.z) });

/** Combines a map with the measurements sent by the backend. */
export class Roads {
  constructor(map, layout) {
    this.map = map;
    this.layout = layout;
  }

  /** A point on a lane, `distance` metres past the middle of a junction. */
  at(laneId, junction, distance, offset = LANE_OFFSET) {
    const heading = HEADINGS[this.map.lanes[laneId].direction];
    const left = leftOf(heading);
    const middle = this.map.junctions[junction];
    return pose(
      middle.x + heading.x * distance + left.x * offset,
      middle.z + heading.z * distance + left.z * offset,
      heading,
    );
  }

  onLane(laneId, position) {
    const firstStop = this.layout.lanes[laneId].stop_lines[0];
    return this.at(laneId, this.map.lanes[laneId].junctions[0], position - firstStop - STOP_LINE);
  }

  /**
   * Describes a left turn, for a vehicle now at `position` on its new lane.
   * `start` is where the corner begins, measured along the new lane, and `fromStop` is the
   * same place measured along the old lane.
   */
  turn(from, lane, position) {
    const stops = this.layout.lanes[lane].stop_lines;
    const onto = stops.findLastIndex((stop) => stop < position);
    if (onto < 0) return null;
    const junction = this.map.lanes[lane].junctions[onto];
    const at = this.map.lanes[from].junctions.indexOf(junction);
    return {
      from,
      junction,
      start: stops[onto] + this.layout.turn_entry,
      fromStop: this.layout.lanes[from].stop_lines[at],
    };
  }

  /** The middle of a vehicle whose front bumper is at `position`. */
  vehicle(laneId, position, turn) {
    const middle = position - VEHICLE_LENGTH / 2;
    if (!turn) return this.onLane(laneId, middle);

    const progress = middle - turn.start;
    if (progress <= 0) return this.onLane(turn.from, turn.fromStop + progress);
    if (progress >= this.layout.turn_length) return this.onLane(laneId, middle);

    // A quarter circle, from the old stop line to the far side of the junction
    const angle = (progress / this.layout.turn_length) * (Math.PI / 2);
    const before = HEADINGS[this.map.lanes[turn.from].direction];
    const left = leftOf(before);
    const along = -STOP_LINE + TURN_RADIUS * Math.sin(angle);
    const aside = STOP_LINE - TURN_RADIUS * Math.cos(angle);
    const place = this.map.junctions[turn.junction];
    return pose(
      place.x + before.x * along + left.x * aside,
      place.z + before.z * along + left.z * aside,
      {
        x: before.x * Math.cos(angle) + left.x * Math.sin(angle),
        z: before.z * Math.cos(angle) + left.z * Math.sin(angle),
      },
    );
  }

  /** 0 at the very ends of a lane and 1 elsewhere, so vehicles do not pop in and out. */
  visibility(laneId, position) {
    const { length } = this.layout.lanes[laneId];
    const fromEnd = Math.min(position, length - position);
    return Math.min(1, Math.max(0, fromEnd / VEHICLE_LENGTH));
  }

  /** Whether the backend's measurements fit this map. */
  matches() {
    const { lanes, junction_length: junction, turn_length: turn } = this.layout;
    return (
      Object.keys(lanes).every((id) => id in this.map.lanes) &&
      junction === STOP_LINE * 2 &&
      Math.abs(turn - TURN_LENGTH) < 0.1 &&
      Object.entries(lanes).every(([id, { stop_lines: stops }]) =>
        stops.every((stop, i) => {
          const line = this.onLane(id, stop);
          const expected = this.at(id, this.map.lanes[id].junctions[i], -STOP_LINE);
          return Math.hypot(line.x - expected.x, line.z - expected.z) < 0.01;
        }),
      )
    );
  }
}
