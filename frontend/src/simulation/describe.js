// Turns the backend's values into words.

export const count = (number, thing) => `${number} ${thing}${number === 1 ? '' : 's'}`;

export const seconds = (value = 0) => `${value.toFixed(1)} s`;

export function clock(time) {
  const whole = Math.floor(time);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** Vehicles standing still on each of the two roads at a junction. */
export function waiting(intersection, roads) {
  return roads.map(({ directions }) =>
    directions.reduce((total, direction) => total + intersection.queues[direction], 0),
  );
}

/** What the signal is doing: { colour, short, timer }. */
export function describeSignal(intersection, roads, aiMode) {
  const { phase, phase_state: phaseState, elapsed, time_left: timeLeft } = intersection;
  const { name } = roads[phase];
  if (phaseState === 'green') {
    const timer =
      aiMode === 'fixed'
        ? { label: 'Changes in', value: `${Math.ceil(timeLeft)} s` }
        : { label: 'Green for', value: `${Math.floor(elapsed)} s` };
    return { colour: 'green', short: name, timer };
  }
  const timer = { label: 'Changes in', value: `${Math.ceil(timeLeft)} s` };
  return phaseState === 'yellow'
    ? { colour: 'yellow', short: name, timer }
    : { colour: 'red', short: 'Changing over', timer };
}
