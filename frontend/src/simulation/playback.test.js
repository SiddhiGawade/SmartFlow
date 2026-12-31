import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Playback } from './playback.js';
import { MAPS, Roads } from './roads.js';

// The same measurements that the backend sends (checked by test_api.py)
const LAYOUTS = {
  stage1: layout({ north: [180], south: [180], east: [180], west: [180] }, 400),
  stage2: layout(
    {
      highway_east: [180, 300, 420],
      highway_west: [180, 300, 420],
      ...Object.fromEntries(
        [0, 1, 2].flatMap((i) => [[`service_north_${i}`, [180]], [`service_south_${i}`, [180]]]),
      ),
    },
    590,
  ),
};

function layout(lanes, length) {
  return {
    junction_length: 20,
    turn_entry: 9,
    turn_length: 11,
    lanes: Object.fromEntries(
      Object.entries(lanes).map(([id, stop_lines]) => [id, { stop_lines, length }]),
    ),
  };
}

const roads = (stage) => new Roads(MAPS[stage], LAYOUTS[stage]);
const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} is not ${expected}`);

function frame(time, vehicles = {}, extra = {}) {
  return { time, status: 'running', speed_multiplier: 1, intersections: {}, vehicles, ...extra };
}

function play(stage) {
  const playback = new Playback();
  playback.roads = roads(stage);
  return playback;
}

describe('roads', () => {
  it('match the measurements from the backend', () => {
    assert.ok(roads('stage1').matches());
    assert.ok(roads('stage2').matches());
  });

  it('notice when the backend has changed', () => {
    const changed = structuredClone(LAYOUTS.stage2);
    changed.lanes.highway_east.stop_lines[1] = 310;
    assert.ok(!new Roads(MAPS.stage2, changed).matches());
  });

  it('keep traffic on the left', () => {
    const map = roads('stage1');
    assert.ok(map.onLane('north', 100).x < 0);
    assert.ok(map.onLane('south', 100).x > 0);
    assert.ok(map.onLane('east', 100).z < 0);
    assert.ok(map.onLane('west', 100).z > 0);
  });

  it('bring westbound traffic to the easternmost crossing first', () => {
    near(roads('stage2').onLane('highway_west', 180).x, 130);
    near(roads('stage2').onLane('highway_east', 180).x, -130);
  });

  const turns = [
    ['highway_east', 'service_north_1', 180],
    ['service_north_2', 'highway_west', 180],
    ['highway_west', 'service_south_0', 180],
    ['service_south_1', 'highway_east', 300],
  ];
  for (const [from, lane, stop] of turns) {
    it(`turn smoothly from ${from} to ${lane}`, () => {
      const map = roads('stage2');
      const turn = map.turn(from, lane, stop + 9.5);
      let previous = map.vehicle(from, turn.fromStop - 5);
      for (let p = turn.start - 4.9; p < turn.start + 25; p += 0.1) {
        const next = map.vehicle(lane, p, turn);
        const moved = Math.hypot(next.x - previous.x, next.z - previous.z);
        assert.ok(moved > 0.09 && moved < 0.11, `moved ${moved} m instead of 0.1 at ${p}`);
        const swing = Math.sin(next.angle - previous.angle);
        assert.ok(swing > -1e-6 && swing < 0.02, `swung by ${swing} at ${p}`);
        previous = next;
      }
    });
  }
});

describe('playback', () => {
  const car = (position, more) => ({ car: { lane: 'east', position, ...more } });

  it('moves at a steady speed between updates', () => {
    const playback = play('stage1');
    let previous;
    for (let i = 0; i < 180; i += 1) {
      if (i % 6 === 0) playback.push(frame(i / 60, car(50 + (i / 60) * 10)));
      const x = playback.advance(1 / 60).vehicles[0]?.x;
      if (i > 60) assert.ok(Math.abs(x - previous - 1 / 6) < 0.02, `moved ${x - previous}`);
      previous = x;
    }
  });

  it('never moves backwards when updates arrive late', () => {
    const playback = play('stage1');
    let previous = -Infinity;
    const late = new Set([12, 13, 14, 15]);
    for (let i = 0; i < 180; i += 1) {
      if (i % 6 === 0 && !late.has(i / 6)) playback.push(frame(i / 60, car(50 + i / 6)));
      const { x } = playback.advance(1 / 60).vehicles[0];
      assert.ok(x >= previous);
      previous = x;
    }
  });

  it('stops exactly where the backend paused', () => {
    const playback = play('stage1');
    playback.push(frame(1, car(50)));
    playback.push(frame(1.1, car(51), { status: 'paused' }));
    for (let i = 0; i < 60; i += 1) playback.advance(1 / 60);
    const stopped = playback.advance(1 / 60);
    near(stopped.time, 1.1);
    near(stopped.vehicles[0].x, roads('stage1').vehicle('east', 51).x);
  });

  it('clears the road when a run is stopped or restarted', () => {
    const playback = play('stage1');
    playback.push(frame(20, car(50)));
    playback.push(frame(0, {}, { status: 'stopped' }));
    assert.deepEqual(playback.advance(0.1).vehicles, []);
    playback.push(frame(20, car(50)));
    playback.push(frame(0.1, {}));
    near(playback.advance(0.01).time, 0.1);
  });

  it('follows a vehicle round a corner without a jump', () => {
    const playback = play('stage2');
    let previous;
    // 6 m/s: reaches the stop line at 300 on the highway, then joins the service road
    for (let i = 0; i < 480; i += 1) {
      if (i % 6 === 0) {
        const travelled = (i / 60) * 6;
        const position = 280 + travelled;
        const turned = position > 300;
        const along = position - 300 + 189;
        playback.push(frame(i / 60, {
          car: turned
            ? { lane: 'service_north_1', position: along,
                ...(along < 200 && { turning_from: 'highway_east' }) }
            : { lane: 'highway_east', position },
        }));
      }
      const next = playback.advance(1 / 60).vehicles[0];
      if (i > 60) {
        const moved = Math.hypot(next.x - previous.x, next.z - previous.z);
        assert.ok(moved > 0.07 && moved < 0.13, `moved ${moved} at step ${i}`);
      }
      previous = next;
    }
    near(previous.x, -3);
    assert.ok(previous.z < -15);
  });
});
