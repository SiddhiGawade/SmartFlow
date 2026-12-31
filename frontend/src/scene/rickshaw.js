import { CylinderGeometry } from 'three';

import { Solids } from './city/solids.js';
import { PAINTWORK } from './model.js';

const wheel = (x, z) =>
  new CylinderGeometry(0.3, 0.3, 0.18, 12).rotateZ(Math.PI / 2).translate(x, 0.3, z);

/** An auto-rickshaw, 3.4 metres long, in the same form as the result of buildModel. */
export function buildRickshaw() {
  const solids = new Solids();
  const [green, yellow, dark, glass] = ['#1f7a4d', '#f2b705', '#23272d', '#7fa3b5'];
  // The front narrows to one wheel
  solids.box(green, [0, 0.35, -0.55], [1.5, 0.75, 2]);
  solids.box(green, [0, 0.35, 0.85], [1.1, 0.7, 0.9]);
  solids.box(green, [0, 0.4, 1.4], [0.7, 0.75, 0.4]);
  solids.box(dark, [0, 1.1, -0.9], [1.3, 0.55, 0.7]); // seats
  solids.box(dark, [0, 1.1, 0.35], [0.8, 0.35, 0.4]);
  for (const x of [-0.7, 0.7]) {
    solids.box(yellow, [x, 1.1, -1.45], [0.08, 0.95, 0.2]);
    solids.box(yellow, [x, 1.1, -0.1], [0.08, 0.95, 0.12]);
  }
  solids.box(yellow, [0, 1.05, -1.5], [1.4, 0.9, 0.08]);
  solids.box(glass, [0, 1.35, -1.55], [0.8, 0.4, 0.06]);
  solids.face(glass, [[-0.6, 1.05, 1.3], [0.6, 1.05, 1.3], [0.55, 2, 0.95], [-0.55, 2, 0.95]]);
  solids.box(yellow, [0, 2, -0.3], [1.56, 0.16, 2.6]);
  solids.box(yellow, [0, 2.15, -0.45], [1.3, 0.1, 2]);
  for (const [x, z] of [[-0.68, -1], [0.68, -1], [0, 1.4]]) solids.shape(dark, wheel(x, z));
  return [{ geometry: solids.geometry(), material: PAINTWORK, tinted: false }];
}
