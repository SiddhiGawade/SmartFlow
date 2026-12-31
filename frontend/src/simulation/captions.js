// One sentence about what is happening now, for the caption under the city.

import { count, waiting } from './describe.js';

const capital = (text) => text[0].toUpperCase() + text.slice(1);
const areWaiting = (number) => `${count(number, 'vehicle')} ${number === 1 ? 'is' : 'are'} waiting`;

/** Returns { text, tone }, where tone is 'normal', 'alert' or 'emergency'. */
export function describeMoment(state, junction, roads) {
  const now = state.intersections[junction];
  const road = roads[now.phase].spoken;
  const other = roads[1 - now.phase].spoken;
  const say = (text, tone = 'normal') => ({ text: capital(text), tone });

  if (state.ai_mode === 'fixed') {
    if (now.phase_state !== 'green') return say(`The time is up. ${capital(other)} goes next.`);
    if (now.wasting >= 2) {
      const queue = waiting(now, roads)[1 - now.phase];
      return say(`${road} is green, but nobody is there. ${areWaiting(queue)} on ${other}.`, 'alert');
    }
    return say(`${road} gets the same green time every round, whatever the traffic.`);
  }

  if (now.emergency) {
    return now.signals[now.emergency] === 'green'
      ? say(`Ambulance heading ${now.emergency}. Its road is green.`, 'emergency')
      : say(`Ambulance heading ${now.emergency}. Clearing its road now.`, 'emergency');
  }
  if (Object.values(state.vehicles).some((vehicle) => vehicle.kind === 'ambulance')) {
    return say('The ambulance is through. Normal traffic continues.');
  }

  if (now.choice && now.reason.startsWith('ai ')) {
    const { seconds: extra, here, other: there } = now.choice;
    return say(
      extra
        ? `The AI sees ${here} on ${road} and ${there} on ${other}. It adds ${extra} seconds.`
        : `The AI sees ${here} on ${road} and ${there} on ${other}. ${capital(other)} goes next.`,
    );
  }
  if (now.phase_state !== 'green') {
    return now.reason === 'this road is clear'
      ? say(`${road} is clear, so ${other} goes next.`)
      : say(`${capital(other)} has waited long enough and goes next.`);
  }
  switch (now.reason) {
    case 'other road is empty':
      return say(`Nobody is waiting on ${other}, so ${road} stays green.`);
    case 'a vehicle here has waited long':
      return say(`Someone on ${road} has already waited long, so it stays green.`);
    case 'vehicles still arriving':
      return say(`Vehicles are still coming on ${road}, so it stays green.`);
    default:
      return say(`${road} has just turned green.`);
  }
}
