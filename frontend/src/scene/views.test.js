import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { MAPS } from '../simulation/roads.js';
import { cityView, mapView, rideView, signalView } from './views.js';

const LAPTOP = { width: 1440, height: 810, top: 70, bottom: 140, fov: 40 };
const PHONE = { width: 390, height: 844, top: 56, bottom: 220, fov: 40 };

const distance = ({ from, to }) => Math.hypot(...from.map((value, i) => value - to[i]));

describe('camera views', () => {
  it('stands further back on a phone', () => {
    const place = { x: 0, z: 0 };
    const { view } = MAPS.stage1;
    assert.ok(distance(cityView(view, place, PHONE)) > distance(cityView(view, place, LAPTOP)));
  });

  it('looks at the chosen crossing', () => {
    const { junctions, view } = MAPS.stage2;
    assert.deepEqual(cityView(view, junctions.crossing_2, LAPTOP).to, [120, 0, 0]);
  });

  it('fits the whole map', () => {
    for (const window of [LAPTOP, PHONE]) {
      const { view } = MAPS.stage2;
      const visible = distance(mapView(view, window)) * Math.tan((40 * Math.PI) / 360);
      assert.ok(visible * (window.width / window.height) >= view.halfWidth - 1e-6);
    }
  });

  it('points the signal camera against the traffic', () => {
    // The first lane drives north, towards smaller z, so its vehicles come from larger z
    const { from, to } = signalView(MAPS.stage1, 'main');
    assert.ok(to[2] > from[2] + 20);
  });

  it('rides behind the vehicle', () => {
    const { from, to } = rideView({ x: 0, z: 0, angle: Math.PI / 2 }); // heading east
    assert.ok(from[0] < -10 && to[0] > 0);
  });
});
