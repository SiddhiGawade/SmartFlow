import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MAPS, STOP_LINE, VEHICLE_LENGTH } from '../simulation/roads.js';
import { DemoTraffic } from './demoTraffic.js';

for (const mode of ['timer', 'smart']) {
  test(`${mode}: vehicles keep apart, and stop at red`, () => {
    const traffic = new DemoTraffic(MAPS.stage1);
    traffic.mode = mode;
    const greens = new Set();
    for (let i = 0; i < 20 * 240; i += 1) {
      const before = Object.fromEntries(
        Object.entries(traffic.lanes).map(([id, { cars }]) => [id, new Map(cars.map((c) => [c, c.position]))]),
      );
      traffic.step();
      const { signals } = traffic.picture().intersections.main;
      for (const [id, { cars }] of Object.entries(traffic.lanes)) {
        if (signals[id] === 'green') greens.add(id);
        cars.forEach((car, n) => {
          if (n) assert.ok(cars[n - 1].position - car.position > VEHICLE_LENGTH, 'too close');
          const crossed = (before[id].get(car) ?? -999) < -STOP_LINE && car.position >= -STOP_LINE;
          if (crossed) assert.notEqual(signals[id], 'red');
        });
      }
    }
    assert.equal(greens.size, 4);
  });
}

test('it begins with a queue that is about to get green', () => {
  const traffic = new DemoTraffic(MAPS.stage1);
  assert.equal(traffic.current.intersections.main.signals.north, 'red');
  assert.ok(traffic.lanes.north.cars.filter((car) => car.speed < 0.5).length >= 2);
});
