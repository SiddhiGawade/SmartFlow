// Turns the backend's values into words.

const REASONS = {
  starting: 'Starting',
  'other road is empty': 'Nobody is waiting on the other road',
  'minimum green time': 'Every green lasts a few seconds at least',
  'other road has waited long enough': 'The other road has waited long enough',
  'this road is clear': 'This road is clear, so the other road goes next',
  'vehicles still arriving': 'Vehicles are still arriving',
  'fixed timer': 'The timer decides, whatever the traffic',
  'clearing the way for an ambulance': 'Clearing the way for an ambulance',
};

export const describeReason = (reason) => REASONS[reason] ?? reason;

export const count = (number, thing) => `${number} ${thing}${number === 1 ? '' : 's'}`;

export const seconds = (value) => `${value.toFixed(1)} s`;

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

/** What the signal is doing: { colour, road, text, timer }. */
export function describeSignal(intersection, roads, aiMode) {
  const { phase, phase_state: phaseState, elapsed, time_left: timeLeft } = intersection;
  const road = roads[phase].name;
  if (phaseState === 'green') {
    const timer =
      aiMode === 'fixed'
        ? { label: 'Time left', value: `${Math.ceil(timeLeft)} s` }
        : { label: 'Green for', value: `${Math.floor(elapsed)} s` };
    return { colour: 'green', road, text: `${road} green`, timer };
  }
  const timer = { label: 'Changes in', value: `${Math.ceil(timeLeft)} s` };
  return phaseState === 'yellow'
    ? { colour: 'yellow', road, text: `${road} yellow`, timer }
    : { colour: 'red', road, text: 'All red, changing over', timer };
}
