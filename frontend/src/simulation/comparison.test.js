import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { addToHistory, groupResults, reduction, reductionRange } from './comparison.js';

const benchmark = JSON.parse(
  readFileSync(new URL('../data/benchmark.json', import.meta.url), 'utf8'),
);
const update = (time, status = 'running') => ({
  time,
  status,
  results: { fixed: { avg_wait: 10 }, adaptive: { avg_wait: 4 } },
});

describe('published results', () => {
  const groups = groupResults(benchmark.scenarios);

  it('include every scenario exactly once, from light to heavy', () => {
    const rows = groups.flatMap((group) => group.rows);
    assert.equal(rows.length, benchmark.scenarios.length);
    for (const group of groups) {
      assert.deepEqual(group.rows.map((row) => row.amount), ['Light', 'Normal', 'Heavy']);
    }
  });

  it('calculate the reduction from the measured waits', () => {
    assert.equal(reduction(10, 4), 60);
    const values = benchmark.scenarios
      .filter((s) => s.stage === 'stage1')
      .map((s) => Math.round(100 - (100 * s.adaptive.avg_wait) / s.fixed.avg_wait));
    assert.equal(
      reductionRange(groups, 'stage1'),
      `${Math.min(...values)}% to ${Math.max(...values)}%`,
    );
  });
});

describe('live history', () => {
  it('keeps one point for every five simulated seconds', () => {
    let history = [];
    for (let time = 0; time <= 60; time += 1) history = addToHistory(history, update(time));
    assert.deepEqual(history.map((point) => point.time), [1, 6, 11, 16, 21, 26, 31, 36, 41, 46, 51, 56]);
    assert.deepEqual(history[0], { time: 1, fixed: 10, adaptive: 4 });
  });

  it('starts again after Stop and with a new run', () => {
    const history = [{ time: 50, fixed: 1, adaptive: 1 }];
    assert.deepEqual(addToHistory(history, update(0, 'stopped')), []);
    assert.deepEqual(addToHistory(history, update(1)), []);
  });
});
