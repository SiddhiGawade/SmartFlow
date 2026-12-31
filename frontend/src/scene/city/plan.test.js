import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MAPS, ROAD_HALF_WIDTH } from '../../simulation/roads.js';
import {
  EDGE, planBlocks, planKerbs, planPlots, planWalks, pointOnWalk, walkLength, beside,
} from './plan.js';

const offRoad = (map, x, z) =>
  Math.min(Math.abs(z), ...Object.values(map.junctions).map((j) => Math.abs(x - j.x)));

for (const [name, map] of Object.entries(MAPS)) {
  const blocks = planBlocks(map);

  test(`${name}: every plot is clear of the roads and pavements`, () => {
    const plots = planPlots(blocks, map.hospital);
    assert.ok(plots.length > 100);
    for (const { x, z, size } of plots) {
      assert.ok(offRoad(map, x, z) >= EDGE + size / 2 - 0.5, `${x}, ${z}`);
    }
  });

  test(`${name}: the city is the same every time`, () => {
    assert.deepEqual(planPlots(blocks, map.hospital), planPlots(blocks, map.hospital));
  });

  test(`${name}: people stay on the pavement`, () => {
    for (const walk of planWalks(blocks)) {
      const length = walkLength(walk);
      for (let distance = 0; distance <= length; distance += 1) {
        const { x, z } = pointOnWalk(walk, distance);
        const gap = offRoad(map, x, z);
        assert.ok(gap > ROAD_HALF_WIDTH && gap < EDGE, `${x}, ${z}`);
      }
    }
  });

  test(`${name}: kerbs follow the edge of the roads`, () => {
    const kerbs = planKerbs(map);
    assert.equal(kerbs.length, Object.keys(map.junctions).length * 8);
    for (const kerb of kerbs) {
      const [x, z] = beside(kerb, 10, 0);
      assert.equal(offRoad(map, x, z), ROAD_HALF_WIDTH);
    }
  });
}
