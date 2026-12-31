import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { describeMoment } from './captions.js';
import { HIGHWAY_ROADS, ROADS } from './junction.js';

const moment = (junction, state = {}, roads = ROADS) =>
  describeMoment(
    {
      ai_mode: 'adaptive',
      vehicles: {},
      ...state,
      intersections: {
        main: {
          phase: 0,
          phase_state: 'green',
          reason: 'vehicles still arriving',
          emergency: null,
          wasting: 0,
          signals: {},
          queues: { north: 0, south: 0, east: 2, west: 4 },
          ...junction,
        },
      },
    },
    'main',
    roads,
  );

describe('describeMoment', () => {
  it('points out a green that nobody uses, on the fixed timer', () => {
    assert.deepEqual(moment({ wasting: 3 }, { ai_mode: 'fixed' }), {
      text: 'North-South is green, but nobody is there. 6 vehicles are waiting on East-West.',
      tone: 'alert',
    });
  });

  it('uses the singular for one vehicle', () => {
    const { text } = moment(
      { wasting: 3, queues: { north: 0, south: 0, east: 1, west: 0 } },
      { ai_mode: 'fixed' },
    );
    assert.match(text, /1 vehicle is waiting/);
  });

  it('explains why a signal changes', () => {
    const { text } = moment({ phase_state: 'yellow', reason: 'this road is clear' });
    assert.equal(text, 'North-South is clear, so East-West goes next.');
  });

  it('tells what the AI saw and chose', () => {
    const more = { reason: 'ai gave more time', choice: { seconds: 5, here: 6, other: 1 } };
    assert.equal(
      moment(more, { ai_mode: 'ai' }).text,
      'The AI sees 6 on North-South and 1 on East-West. It adds 5 seconds.',
    );
    const end = { reason: 'ai chose the other road', choice: { seconds: 0, here: 1, other: 4 } };
    assert.equal(
      moment({ ...end, phase_state: 'yellow' }, { ai_mode: 'ai' }).text,
      'The AI sees 1 on North-South and 4 on East-West. East-West goes next.',
    );
  });

  it('starts sentences about the highway with a capital letter', () => {
    const { text } = moment(
      { phase_state: 'all_red', reason: 'other road has waited long enough' },
      {},
      HIGHWAY_ROADS,
    );
    assert.equal(text, 'The service road has waited long enough and goes next.');
  });

  it('follows an ambulance until it has left', () => {
    const signals = { north: 'red' };
    const ambulance = { vehicles: { a: { kind: 'ambulance' } } };
    assert.match(moment({ emergency: 'north', signals }, ambulance).text, /Clearing its road/);
    signals.north = 'green';
    assert.match(moment({ emergency: 'north', signals }, ambulance).text, /Its road is green/);
    assert.match(moment({}, ambulance).text, /is through/);
  });
});
