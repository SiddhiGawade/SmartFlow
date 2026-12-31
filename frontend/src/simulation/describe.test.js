import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { describeDecision } from './describe.js';
import { ROADS } from './junction.js';

const decide = (values) =>
  describeDecision(
    {
      phase: 0,
      phase_state: 'green',
      reason: 'ai gave more time',
      choice: { seconds: 5, here: 6, other: 1 },
      emergency: null,
      seen: { north: 4, south: 2, east: 1, west: 0 },
      ...values,
    },
    ROADS,
  );

describe('describeDecision', () => {
  it('adds up what the cameras see on each road', () => {
    assert.equal(decide({}).seen, '6 on North-South, 1 on East-West');
  });

  it('says what happens to the green', () => {
    assert.equal(decide({}).decision, '5 s more for North-South');
    assert.equal(decide({ reason: 'other road is empty' }).decision, 'Keep North-South green');
    assert.equal(decide({ phase_state: 'yellow' }).decision, 'East-West goes next');
    assert.equal(decide({ emergency: 'east' }).decision, 'Ambulance first');
  });
});
