// Decides where everything in the city goes. The same map always gives the same city.

import { ROAD_HALF_WIDTH, STOP_LINE } from '../../simulation/roads.js';

export const PAVEMENT = 3; // metres on each side of a road
export const EDGE = ROAD_HALF_WIDTH + PAVEMENT; // from the middle of a road to the first plot
export const REACH = 250; // metres of city beyond the outer junctions
export const CORNER = STOP_LINE - ROAD_HALF_WIDTH; // the radius of a pavement at a junction
export const DEPTH = 190; // metres of city on each side of the east-west road

const PLOT = { homes: 18, shops: 20, offices: 34 };
const HOSPITAL_CLEARANCE = [38, 28];

/** A repeatable stand-in for Math.random. */
export function randomFrom(seed) {
  let now = (seed * 7919) % 2147483646 + 1;
  return () => {
    now = (now * 16807) % 2147483647;
    return now / 2147483647;
  };
}

/** The areas between the roads: { district, side, x0, x1, west, east }. */
export function planBlocks({ junctions, districts }) {
  const columns = Object.values(junctions).map(({ x }) => x).sort((a, b) => a - b);
  return ['north', 'south'].flatMap((name) =>
    districts[name].map((district, i) => ({
      district,
      side: name === 'north' ? -1 : 1,
      x0: i > 0 ? columns[i - 1] + ROAD_HALF_WIDTH : columns[0] - REACH,
      x1: i < columns.length ? columns[i] - ROAD_HALF_WIDTH : columns.at(-1) + REACH,
      west: i > 0, // whether a road runs along this side
      east: i < columns.length,
    })),
  );
}

/** The part of a block inside its pavements. */
export const inside = ({ x0, x1, west, east }) => [
  west ? x0 + PAVEMENT : x0,
  east ? x1 - PAVEMENT : x1,
];

/**
 * One plot for each building. `angle` turns its front to the nearest road, `corner` is true
 * beside a junction, `row` counts plots away from the road, and `chance` holds random numbers.
 */
export function planPlots(blocks, hospital) {
  const random = randomFrom(11);
  return blocks.flatMap((block) => {
    const size = PLOT[block.district];
    if (!size) return [];
    const [left, right] = inside(block);
    const across = Math.max(1, Math.round((right - left) / size));
    const width = (right - left) / across;
    const plots = [];
    for (let i = 0; i < across; i += 1) {
      for (let j = 0; EDGE + (j + 1) * size <= DEPTH; j += 1) {
        const x = left + (i + 0.5) * width;
        const z = block.side * (EDGE + (j + 0.5) * size);
        const fromWest = block.west ? i : Infinity;
        const fromEast = block.east ? across - 1 - i : Infinity;
        const row = Math.min(j, fromWest, fromEast);
        let angle = block.side > 0 ? Math.PI : 0;
        if (row < j) angle = fromWest <= fromEast ? -Math.PI / 2 : Math.PI / 2;
        const chance = [random(), random(), random(), random()];
        const taken =
          Math.abs(x - hospital.x) < (HOSPITAL_CLEARANCE[0] + width) / 2 &&
          Math.abs(z - hospital.z) < (HOSPITAL_CLEARANCE[1] + size) / 2;
        if (taken) continue;
        plots.push({
          district: block.district, x, z, angle, size: Math.min(size, width), row, chance,
          corner: j === 0 && Math.min(fromWest, fromEast) === 0,
        });
      }
    }
    return plots;
  });
}

/**
 * Both kerbs that meet at every corner of every junction. `along` leads away from the
 * junction and `inward` leads away from the road.
 */
export function planKerbs({ junctions }) {
  const places = Object.values(junctions);
  return places.flatMap(({ x, z }) =>
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(([sx, sz]) => {
      const corner = [x + sx * ROAD_HALF_WIDTH, z + sz * ROAD_HALF_WIDTH];
      const next = Math.min(
        ...places.map((place) => (place.x - x) * sx).filter((gap) => gap > 0),
        REACH * 2,
      );
      return [
        { corner, along: [sx, 0], inward: [0, sz], length: next / 2 - ROAD_HALF_WIDTH },
        { corner, along: [0, sz], inward: [sx, 0], length: DEPTH - ROAD_HALF_WIDTH },
      ];
    }),
  );
}

/** A point `distance` metres along a kerb and `inset` metres away from the road. */
export const beside = ({ corner, along, inward }, distance, inset) => [
  corner[0] + along[0] * distance + inward[0] * inset,
  corner[1] + along[1] * distance + inward[1] * inset,
];

/** Walks around each block, `inset` metres from the kerb. People never cross a road. */
export function planWalks(blocks, inset = PAVEMENT / 2) {
  return blocks.map(({ x0, x1, side, west, east }) => {
    const near = side * (ROAD_HALF_WIDTH + inset);
    const far = side * DEPTH;
    const left = west ? x0 + inset : x0;
    const right = east ? x1 - inset : x1;
    // Round the corner, like the kerb. `out` points from the middle of the bend to the junction
    const bend = (x, out) =>
      Array.from({ length: 9 }, (_, i) => {
        const turn = (i / 8) * (Math.PI / 2);
        return [
          x + out * (CORNER - inset) * Math.cos(turn),
          side * (ROAD_HALF_WIDTH + CORNER - (CORNER - inset) * Math.sin(turn)),
        ];
      });
    return [
      ...(west ? [[left, far], ...bend(x0 + CORNER, -1)] : [[left, near]]),
      ...(east ? [...bend(x1 - CORNER, 1).reverse(), [right, far]] : [[right, near]]),
    ];
  });
}

export const walkLength = (walk) =>
  walk.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - walk[i][0], z - walk[i][1]), 0);

/** The place and heading `distance` metres along a walk. */
export function pointOnWalk(walk, distance) {
  let left = distance;
  for (let i = 1; i < walk.length; i += 1) {
    const [ax, az] = walk[i - 1];
    const [bx, bz] = walk[i];
    const length = Math.hypot(bx - ax, bz - az);
    if (left <= length || i === walk.length - 1) {
      const part = Math.min(1, left / length);
      return {
        x: ax + (bx - ax) * part,
        z: az + (bz - az) * part,
        angle: Math.atan2(bx - ax, bz - az),
      };
    }
    left -= length;
  }
  return null;
}
