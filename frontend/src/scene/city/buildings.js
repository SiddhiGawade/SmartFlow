// Builds each kind of building from simple shapes. `solids` holds one collection for every
// material: plain, glow (lit at night), and the facades home, flats and glass.

import { CylinderGeometry } from 'three';

const pick = (list, chance) => list[Math.floor(chance * list.length)];

const HOUSE_WALLS = ['#fff4e0', '#f6d9b8', '#e8ecef', '#f3c9b0', '#dfe8d2', '#cfe0ea'];
const HOUSE_ROOFS = ['#b5523b', '#8f4a3a', '#6d5a55', '#c26d4a', '#52606d'];
const SHOP_WALLS = ['#f7e3c4', '#f2c6a5', '#e6d5ee', '#cfe3e0', '#f5e6a8', '#e9c1bd'];
const SHOP_COLOURS = ['#1f6f8b', '#c75b39', '#4b6e3f', '#7a4b86', '#b8862d', '#2f4858'];
const OFFICE_GLASS = ['#dcebf5', '#cfe6e2', '#e9e4f2', '#f3ead8'];
const CAR_SPACE = '#6b7078';

const WARM = '#ffd9a0';
const COOL = '#cfe4ff';

const tank = (x, y, z) => new CylinderGeometry(0.9, 0.9, 1.7, 10).translate(x, y + 0.85, z);

function home(solids, { size, chance }, parked) {
  const { plain, glow } = solids;
  const floors = chance[0] < 0.55 ? 1 : 2;
  const width = chance[1] < 0.5 ? 9 : 12;
  const height = floors * 3;
  const wall = pick(HOUSE_WALLS, chance[2]);
  const roof = pick(HOUSE_ROOFS, chance[3]);
  const z = -2;

  solids.home.box(wall, [0, 0.2, z], [width, height, 9], Math.floor(chance[1] * 16));
  if (chance[3] < 0.3) {
    // A flat roof with a wall around it and a water tank
    plain.box('#d8d0c2', [0, height + 0.2, z], [width + 0.5, 0.5, 9.5]);
    plain.shape('#2c3138', tank(width / 2 - 2, height + 0.7, z - 2));
    plain.box(wall, [-width / 2 + 1.8, height + 0.7, z - 1.5], [3, 2.2, 3.4]);
  } else {
    plain.gable(roof, [0, height + 0.2, z], [width + 1.2, 2.7, 10.6], wall);
  }
  // Porch, door and path
  plain.box('#6e4630', [-1.5, 0.2, z + 4.55], [1.3, 2.3, 0.2]);
  plain.box(roof, [-1.5, 2.7, z + 5.3], [3, 0.2, 1.8]);
  plain.box('#d9d2c3', [-1.5, 0.15, z + 7.5], [1.5, 0.1, 6]);
  glow.box(WARM, [-0.4, 2.2, z + 4.7], [0.3, 0.4, 0.2]);
  // A drive with a car, and hedges between the gardens
  plain.box('#bcb6a8', [4.6, 0.15, z + 7.6], [3.2, 0.1, 7]);
  if (chance[1] < 0.62) parked(4.6, z + 7.4, 0);
  const edge = size / 2 - 0.4;
  for (const side of [-edge, edge]) plain.box('#4d8a3f', [side, 0.2, 0], [0.7, 1, size - 2]);
}

function shop(solids, { size, chance, row }, parked) {
  const { plain, glow } = solids;
  const width = 18;
  const depth = 12;
  const floors = 1 + Math.floor(chance[0] * 3) + (row > 0 ? 1 : 0);
  const wall = pick(SHOP_WALLS, chance[1]);
  const z = -(size - depth) / 2 + 0.4;
  const front = z + depth / 2;
  const height = 4 + floors * 3;

  plain.box(wall, [0, 0.2, z], [width, 4, depth]);
  solids.flats.box(wall, [0, 4.2, z], [width, floors * 3, depth], Math.floor(chance[2] * 16));
  plain.box('#cfc6b6', [0, height + 0.2, z], [width + 0.4, 0.7, depth + 0.4]);
  plain.box(wall, [-5, height + 0.9, z - 2], [4, 2.4, 4]);
  plain.shape('#2c3138', tank(4, height + 0.9, z - 3));
  if (chance[3] < 0.5) plain.shape('#2c3138', tank(6.2, height + 0.9, z - 3));

  // Three shops, each with a window, an awning and a sign
  for (let i = 0; i < 3; i += 1) {
    const x = (i - 1) * 6;
    const colour = SHOP_COLOURS[(Math.floor(chance[3] * 97) + i * 2) % SHOP_COLOURS.length];
    glow.box(i === 1 ? COOL : WARM, [x, 0.7, front], [4.6, 2, 0.2]);
    plain.box('#40352d', [x + 1.2, 0.2, front + 0.02], [1.1, 2.5, 0.22]);
    plain.box(colour, [x, 3.35, front], [5.4, 0.9, 0.4]);
    glow.box('#fff3d6', [x, 3.6, front + 0.15], [3.2, 0.35, 0.2]);
    for (let stripe = 0; stripe < 4; stripe += 1) {
      const left = x - 2.6 + stripe * 1.3;
      plain.face(stripe % 2 ? '#fdf6e8' : colour, [
        [left, 2.6, front + 1.9], [left + 1.3, 2.6, front + 1.9],
        [left + 1.3, 3.3, front + 0.1], [left, 3.3, front + 0.1],
      ]);
    }
  }
  // Parking in front, away from the road
  if (row > 0) return;
  plain.box(CAR_SPACE, [0, 0.12, front + 4.6], [width, 0.12, 5]);
  for (let i = 0; i < 7; i += 1) {
    plain.box('#e8e6df', [-9 + i * 3, 0.16, front + 4.6], [0.14, 0.1, 5]);
  }
  for (let i = 0; i < 6; i += 1) {
    if ((chance[2] * (7 + i * 5)) % 1 < 0.42) parked(-7.5 + i * 3, front + 4.7, i % 2 ? Math.PI : 0);
  }
}

function office(solids, { chance, row }) {
  const { plain, glow } = solids;
  const width = chance[1] < 0.5 ? 18 : 21;
  const floors = Math.round(5 + chance[0] * 4 + Math.min(row, 3) * 2.5);
  const height = floors * 3;
  const glass = pick(OFFICE_GLASS, chance[2]);
  const shift = Math.floor(chance[3] * 16);

  plain.box('#d5d0c6', [0, 0.12, 0], [31, 0.12, 31]);
  // The entrance floor, the tower, and a smaller part on top
  plain.box('#b9bec4', [0, 0.2, -1], [width + 5, 4.4, width + 3]);
  glow.box(COOL, [0, 0.7, (width + 3) / 2 - 1], [width, 3, 0.2]);
  plain.box('#5c6570', [0, 4.6, (width + 3) / 2 + 0.2], [8, 0.35, 3.4]);
  solids[chance[3] < 0.62 ? 'glass' : 'flats'].box(glass, [0, 4.6, -1], [width, height, width], shift);
  const top = height + 4.6;
  plain.box('#c4c8cc', [0, top, -1], [width + 0.5, 0.8, width + 0.5]);
  if (chance[1] > 0.35) {
    solids.glass.box(glass, [0, top + 0.8, -1], [12, 6, 12], shift);
    plain.box('#c4c8cc', [0, top + 6.8, -1], [12.4, 0.6, 12.4]);
  } else {
    plain.box('#8d959d', [-3, top + 0.8, -3], [5, 2, 4]);
    plain.box('#a5acb3', [4, top + 0.8, 2], [3, 1.4, 5]);
  }
  for (const x of [-12.5, 12.5]) plain.box('#4d8a3f', [x, 0.2, 13], [4, 0.9, 2]);
}

/** White, with a sign that can be read from the road and from above. */
export function hospital(solids, parked) {
  const { plain, glow, flats } = solids;
  plain.box('#d5d0c6', [0, 0.12, 0], [37, 0.12, 27]);
  flats.box('#ffffff', [0, 0.2, -4], [30, 12, 12], 3);
  flats.box('#f4f7f9', [9, 0.2, 3.5], [12, 6, 6], 7);
  plain.box('#dfe5e8', [0, 12.2, -4], [30.6, 0.8, 12.6]);
  plain.box('#dfe5e8', [9, 6.2, 3.5], [12.4, 0.5, 6.4]);
  // The entrance
  plain.box('#2f7f9f', [-8, 3.6, 5], [11, 0.5, 6.4]);
  for (const x of [-12.8, -3.2]) plain.box('#c9ced2', [x, 0.2, 7.8], [0.35, 3.4, 0.35]);
  glow.box(COOL, [-8, 0.6, 2.05], [7, 2.6, 0.2]);
  // Crosses on the front and on the roof
  plain.box('#ffffff', [-8, 8, 2.1], [5.4, 5.4, 0.3]);
  glow.box('#ff4a3d', [-8, 8.7, 2.3], [1.3, 4, 0.2]);
  glow.box('#ff4a3d', [-8, 10.05, 2.3], [4, 1.3, 0.21]);
  plain.shape('#ffffff', new CylinderGeometry(4.6, 4.6, 0.1, 28).translate(6, 13.05, -4));
  glow.box('#ff4a3d', [6, 13.1, -4], [1.7, 0.1, 6]);
  glow.box('#ff4a3d', [6, 13.1, -4], [6, 0.11, 1.7]);
  plain.box('#8d959d', [-8, 13, -5], [5, 2, 4]);
  parked(-15.6, 9.6, 0, 'ambulance');
  parked(-0.6, 9.6, 0, 'ambulance');
}

export const BUILDERS = { homes: home, shops: shop, offices: office };
