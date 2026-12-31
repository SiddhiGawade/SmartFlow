// People on the pavements. They keep left, like the traffic, so there are two lines on every
// pavement, and everyone in a line walks at the same pace. That way nobody meets anybody.

import { planWalks, pointOnWalk, randomFrom, walkLength } from './plan.js';

export const SHOULDERS = 0.72; // metres from arm to arm
/** Metres from the kerb to the middle of each line, clear of street lights and benches. */
export const LINES = [0.95, 1.9];

const CLOSEST = 2.6; // metres between two people in a line
const DRIFT = 0.5; // metres by which each of them runs ahead or falls behind
const TURN = 0.4; // metres before and after a corner in which someone turns
const PACE = [1.15, 1.5]; // metres per second

/** Everyone in the city: about `count` people, spread evenly over all the lines. */
export function planWalkers(blocks, count) {
  const random = randomFrom(5);
  const [outer, inner] = LINES.map((inset) => planWalks(blocks, inset));
  const lines = blocks.flatMap(({ side }, i) => {
    // The line beside the road has the road on its left
    const pair = [outer[i], inner[i]];
    pair[side > 0 ? 1 : 0] = [...pair[side > 0 ? 1 : 0]].reverse();
    return pair.map((walk) => ({ walk, length: walkLength(walk) }));
  });
  const total = lines.reduce((sum, { length }) => sum + length, 0);

  return lines.flatMap(({ walk, length }) => {
    const people = Math.max(1, Math.round((count * length) / total));
    const pace = PACE[0] + random() * (PACE[1] - PACE[0]);
    const gaps = Array.from({ length: people }, () => random() ** 2);
    const share = (length - people * CLOSEST) / gaps.reduce((sum, gap) => sum + gap, 0);
    let start = random() * length;
    return gaps.map((gap) => {
      start += CLOSEST + gap * share;
      return { walk, length, start, pace, rhythm: 0.2 + random() * 0.15, phase: random() * 7 };
    });
  });
}

/** Where someone is after `time` seconds, how far they have walked, and how near an end they are. */
export function placeWalker({ walk, length, start, pace, rhythm, phase }, time) {
  const walked = start + pace * time + DRIFT * Math.sin(rhythm * time + phase);
  const distance = ((walked % length) + length) % length;
  const { x, z } = pointOnWalk(walk, distance);
  const behind = pointOnWalk(walk, Math.max(0, distance - TURN));
  const ahead = pointOnWalk(walk, Math.min(length, distance + TURN));
  return {
    x, z, walked,
    heading: Math.atan2(ahead.x - behind.x, ahead.z - behind.z),
    toEnd: Math.min(distance, length - distance),
  };
}
