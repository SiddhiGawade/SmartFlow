// Roads, pavements, and everything that stands beside them.

import { CylinderGeometry, ExtrudeGeometry, Shape } from 'three';

import { LANE_OFFSET, ROAD_HALF_WIDTH, STOP_LINE } from '../../simulation/roads.js';
import { CORNER, DEPTH, EDGE, beside, inside, randomFrom } from './plan.js';

const FAR = 1100; // metres; hidden by the haze
const KERB = 0.18;
// Metres from the kerb. People walk between the two
const BY_THE_ROAD = 0.35;
const BY_THE_PLOTS = 2.65;
const GROUND = { homes: '#8fbf6a', shops: '#cbbfae', offices: '#bfc3bd', park: '#79b357' };
const STOP = 2.3; // metres from the kerb to the middle of a bus stop
const PAINT = 0.03; // metres above the road
const WHITE = '#f1efe8';
const FLOWERS = ['#f4a7c0', '#f7f3e8', '#b79be0', '#f5cf5a'];

const flat = (solids, colour, x, z, width, depth, y = PAINT) =>
  solids.face(colour, [
    [x - width / 2, y, z + depth / 2], [x + width / 2, y, z + depth / 2],
    [x + width / 2, y, z - depth / 2], [x - width / 2, y, z - depth / 2],
  ]);

/** The raised ground between the roads, with round corners at the junctions. */
export function blockGround(plain, block) {
  const { side, district } = block;
  const [x0, x1] = [block.west ? block.x0 : -FAR, block.east ? block.x1 : FAR];
  // Drawn for the north side, and turned around for the south side
  const [west, east] = side < 0 ? [block.west, block.east] : [block.east, block.west];
  const [near, far] = [ROAD_HALF_WIDTH, FAR];
  const outline = new Shape();
  outline.moveTo(x0, far);
  outline.lineTo(x0, near + (west ? CORNER : 0));
  if (west) outline.absarc(x0 + CORNER, near + CORNER, CORNER, Math.PI, Math.PI * 1.5);
  outline.lineTo(x1 - (east ? CORNER : 0), near);
  if (east) outline.absarc(x1 - CORNER, near + CORNER, CORNER, Math.PI * 1.5, Math.PI * 2);
  outline.lineTo(x1, far);
  const slab = new ExtrudeGeometry(outline, { depth: KERB, bevelEnabled: false, curveSegments: 8 });
  slab.rotateX(-Math.PI / 2);
  if (side > 0) slab.rotateY(Math.PI).translate(x0 + x1, 0, 0);
  plain.from(0, 0).shape('#d6cfc0', slab);

  const [left, right] = inside({ ...block, x0, x1 });
  flat(plain, GROUND[district], (left + right) / 2, side * ((EDGE + FAR) / 2), right - left, FAR - EDGE, KERB + 0.02);
}

export function roadMarkings(plain, { junctions }) {
  const places = Object.values(junctions);
  const columns = places.map(({ x }) => x);
  const line = (at, alongX, crossed) => {
    for (let along = -430; along < 430; along += 8) {
      if (crossed.some((c) => Math.abs(along + 2 - c) < STOP_LINE + 4)) continue;
      if (alongX) flat(plain, WHITE, along + 2, at, 4, 0.3);
      else flat(plain, WHITE, at, along + 2, 0.3, 4);
    }
    // Thin lines along both sides
    const stops = [-430, ...crossed.flatMap((c) => [c - STOP_LINE, c + STOP_LINE]), 430];
    for (let i = 0; i < stops.length; i += 2) {
      const [middle, length] = [(stops[i] + stops[i + 1]) / 2, stops[i + 1] - stops[i]];
      for (const side of [-1, 1]) {
        const edge = at + side * (ROAD_HALF_WIDTH - 0.35);
        if (alongX) flat(plain, '#c9c7c0', middle, edge, length, 0.16);
        else flat(plain, '#c9c7c0', edge, middle, 0.16, length);
      }
    }
  };
  line(0, true, columns);
  columns.forEach((x) => line(x, false, [0]));

  for (const { x, z } of places) {
    for (let offset = -5; offset <= 5; offset += 1.25) {
      for (const distance of [-7.8, 7.8]) {
        flat(plain, WHITE, x + offset, z + distance, 0.7, 2.4);
        flat(plain, WHITE, x + distance, z + offset, 2.4, 0.7);
      }
    }
    // Arrows in the lanes that lead to the junction. Traffic drives on the left
    for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      plain.from(x, z, angle);
      const lane = LANE_OFFSET;
      flat(plain, WHITE, lane, -STOP_LINE - 9, 0.26, 3);
      plain.face(WHITE, [
        [lane, PAINT, -STOP_LINE - 6], [lane + 0.75, PAINT, -STOP_LINE - 7.7],
        [lane - 0.75, PAINT, -STOP_LINE - 7.7],
      ]);
    }
    plain.from(0, 0);
  }
}

/** Street lights, bus stops, benches and bins. Returns where light falls on the road. */
export function furnishKerb({ plain, glow }, kerb, index) {
  const pools = [];
  const towardRoad = Math.atan2(-kerb.inward[0], -kerb.inward[1]);
  const at = (distance, inset) => plain.from(...beside(kerb, distance, inset), towardRoad);
  const alongX = kerb.along[0] !== 0;
  const reach = Math.min(kerb.length, 230);

  for (let distance = 17 + (index % 2) * 15; distance < reach; distance += 30) {
    at(distance, BY_THE_ROAD);
    plain.box('#4a5058', [0, KERB, 0], [0.22, 7.4, 0.22]);
    plain.box('#4a5058', [0, 7.4, 1.1], [0.16, 0.16, 2.4]);
    glow.from(...beside(kerb, distance, BY_THE_ROAD), towardRoad);
    glow.box('#ffdca6', [0, 7.2, 2], [0.45, 0.18, 1.1]);
    const [x, z] = beside(kerb, distance, -1.6);
    pools.push({ position: [x, 0.045, z] });
  }
  // One bus stop on every road, just after a junction
  if (index % 8 === (alongX ? 2 : 5)) {
    at(27, STOP);
    for (const x of [-2.6, 2.6]) plain.box('#5b636c', [x, KERB, -0.7], [0.18, 2.6, 0.18]);
    plain.box('#2f7f9f', [0, KERB + 2.6, -0.1], [6, 0.18, 2]);
    plain.box('#a9cfe0', [0, KERB + 0.7, -0.75], [5.2, 1.7, 0.08]);
    plain.box('#8a5a3a', [0, KERB + 0.5, -0.35], [4, 0.12, 0.6]);
    plain.box('#2f7f9f', [4, KERB, STOP - BY_THE_ROAD], [0.12, 3, 0.12]);
    glow.from(...beside(kerb, 27, STOP), towardRoad);
    glow.box('#e8f4ff', [4, KERB + 2.3, STOP - BY_THE_ROAD], [1, 1, 0.16]);
  }
  for (let distance = 40 + (index % 3) * 9; distance < Math.min(reach, 150); distance += 45) {
    at(distance, BY_THE_PLOTS);
    plain.box('#8a5a3a', [0, KERB + 0.45, 0], [2, 0.14, 0.6]);
    plain.box('#8a5a3a', [0, KERB + 0.6, -0.3], [2, 0.6, 0.1]);
    for (const x of [-0.8, 0.8]) plain.box('#3d434a', [x, KERB, 0], [0.12, 0.45, 0.5]);
    plain.shape('#3f7d5a', new CylinderGeometry(0.32, 0.27, 0.95, 8).translate(1.8, KERB + 0.47, 0));
  }
  return pools;
}

/** Trees along the pavement, except where they would hide the road from the city view. */
export function kerbTrees(kerb, index, [cameraX, , cameraZ]) {
  if (kerb.inward[0] * cameraX + kerb.inward[1] * cameraZ > 0) return [];
  const random = randomFrom(index + 31);
  const trees = [];
  for (let distance = 24; distance < Math.min(kerb.length, 230); distance += 15) {
    const [x, z] = beside(kerb, distance + random() * 2, BY_THE_PLOTS + 0.15);
    trees.push({ x, z, size: 0.5 + random() * 0.16, chance: random() });
  }
  return trees;
}

/** Paths, a pond, benches and trees. */
export function park({ plain }, block, index) {
  const [left, right] = inside({ ...block, x0: block.west ? block.x0 : -400, x1: block.east ? block.x1 : 400 });
  const { side } = block;
  // Measured from the corner beside a junction
  const start = block.west ? left : right;
  const out = block.west ? 1 : -1;
  const place = (across, away) => [start + out * across, side * (EDGE + away)];

  const path = '#dccfae';
  const y = KERB + 0.05;
  for (const [across, away, width, depth] of [
    [45, 14, 90, 2.6], [14, 45, 2.6, 90], [50, 38, 2.6, 48], [45, 62, 62, 2.6],
  ]) {
    flat(plain, path, ...place(across, away), width, depth, y);
  }
  const [px, pz] = place(30, 32);
  plain.from(px, pz);
  plain.shape('#cfc4a6', new CylinderGeometry(11.6, 11.6, 0.1, 32).scale(1, 1, 0.8).translate(0, y, 0));
  plain.shape('#5fa9c9', new CylinderGeometry(10.4, 10.4, 0.1, 32).scale(1, 1, 0.8).translate(0, y + 0.04, 0));
  plain.shape('#b9b2a4', new CylinderGeometry(1.4, 1.8, 0.9, 12).translate(0, y + 0.4, 0));
  plain.from(0, 0);

  const random = randomFrom(index + 71);
  for (let i = 0; i < 26; i += 1) {
    plain.from(...place(8 + (i % 13) * 6.6, i < 13 ? 10.4 : 17.6));
    if (random() < 0.45) {
      plain.box('#5b8f45', [0, y - 0.04, 0], [4, 0.55, 1.5]);
      for (let bloom = -3; bloom <= 3; bloom += 1) {
        plain.box(FLOWERS[i % FLOWERS.length], [bloom * 0.52, y + 0.5, (random() - 0.5) * 0.9], [0.3, 0.26, 0.3]);
      }
    } else {
      plain.box('#4d8a3f', [0, y - 0.04, 0], [3.4, 0.9, 1.2]);
    }
  }
  plain.from(0, 0);
  const trees = [];
  for (let i = 0; i < 130; i += 1) {
    const [across, away] = [10 + random() * 210, 10 + random() * (DEPTH - 20)];
    const [size, chance] = [0.7 + random() * 0.45, random()];
    const onPath = [Math.abs(away - 14), Math.abs(across - 14), Math.abs(across - 50), Math.abs(away - 62)];
    if (Math.min(...onPath) < 3.4) continue;
    if (Math.hypot(across - 30, (away - 32) / 0.8) < 17) continue;
    const [x, z] = place(across, away);
    if (x < left + 6 || x > right - 6) continue;
    trees.push({ x, z, size, chance });
  }
  return trees;
}


