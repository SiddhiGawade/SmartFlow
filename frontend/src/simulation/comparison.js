// The live comparison and the published benchmark, prepared for the Analytics page.

import { seconds } from './describe.js';

export const RUN_LENGTH = 15 * 60; // simulated seconds, the same as in the benchmark
const SAMPLE_EVERY = 5;

/** Adds an update from /ws/compare to the points of the chart. */
export function addToHistory(history, { status, time, results }) {
  const last = history.at(-1);
  if (status === 'stopped' || (last && time < last.time)) return [];
  if (time === 0 || (last && time - last.time < SAMPLE_EVERY)) return history;
  return [...history, { time, fixed: results.fixed.avg_wait, adaptive: results.adaptive.avg_wait }];
}

/** How much lower `smart` is than `fixed`, as a whole percentage. */
export const reduction = (fixed, smart) => Math.round((1 - smart / fixed) * 100);

const AMOUNTS = ['Light', 'Normal', 'Heavy'];
const GROUPS = [
  { name: 'One junction, all roads equally busy', stage: 'stage1', traffic: 'balanced' },
  { name: 'One junction, one road five times busier', stage: 'stage1', traffic: 'east_west_heavy' },
  { name: 'Highway with three crossings', stage: 'stage2', traffic: 'balanced' },
];

/** Groups the results in benchmark.json, from light to heavy traffic. */
export function groupResults(scenarios) {
  return GROUPS.map(({ name, stage, traffic }) => ({
    name,
    stage,
    rows: scenarios
      .filter((s) => s.stage === stage && s.traffic === traffic)
      .sort((a, b) => a.rate - b.rate)
      .map((s, i) => ({
        ...s,
        amount: AMOUNTS[i],
        reduction: reduction(s.fixed.avg_wait, s.adaptive.avg_wait),
      })),
  }));
}

/** A wait that may be too short to show as a number, such as "under 0.1 s". */
export const shortWait = (value) => (value < 0.1 ? 'under 0.1 s' : seconds(value));

/** The smallest and largest reduction for one stage, such as "26% to 91%". */
export function reductionRange(groups, stage) {
  const values = groups
    .filter((group) => group.stage === stage)
    .flatMap(({ rows }) => rows.map((row) => row.reduction));
  return `${Math.min(...values)}% to ${Math.max(...values)}%`;
}
