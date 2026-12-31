import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MAPS, ROAD_HALF_WIDTH } from '../../simulation/roads.js';
import { EDGE, planBlocks } from './plan.js';
import { SHOULDERS, placeWalker, planWalkers } from './walkers.js';

for (const [name, map] of Object.entries(MAPS)) {
  const people = planWalkers(planBlocks(map), 160);
  const everyone = (time) => people.map((person) => placeWalker(person, time));

  test(`${name}: nobody walks through anybody else`, () => {
    assert.ok(people.length > 140 && people.length < 180, `${people.length} people`);
    for (let time = 0; time < 900; time += 0.5) {
      const places = everyone(time).filter(({ toEnd }) => toEnd > 0.5);
      places.sort((a, b) => a.x - b.x);
      for (let i = 0; i < places.length; i += 1) {
        for (let j = i + 1; j < places.length && places[j].x - places[i].x < SHOULDERS; j += 1) {
          const gap = Math.hypot(places[j].x - places[i].x, places[j].z - places[i].z);
          assert.ok(gap > SHOULDERS, `${gap} m apart after ${time} s`);
        }
      }
    }
  });

  test(`${name}: people walk smoothly, forwards and on the pavement`, () => {
    let before = everyone(0);
    for (let time = 0.1; time < 400; time += 0.1) {
      const now = everyone(time);
      now.forEach(({ x, z, heading, toEnd }, i) => {
        if (toEnd < 1) return;
        const [dx, dz] = [x - before[i].x, z - before[i].z];
        assert.ok(Math.hypot(dx, dz) < 0.2, 'a jump');
        assert.ok(dx * Math.sin(heading) + dz * Math.cos(heading) > 0, 'backwards');
        const road = Math.min(
          Math.abs(z), ...Object.values(map.junctions).map((junction) => Math.abs(x - junction.x)),
        );
        assert.ok(road > ROAD_HALF_WIDTH + SHOULDERS / 2 && road < EDGE, `${x}, ${z}`);
      });
      before = now;
    }
  });
}
