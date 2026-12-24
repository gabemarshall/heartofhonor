import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GESTURES, TEMPERS } from '../src/crowd.js';
import { LIVERIES } from '../src/livery.js';

const { moves } = JSON.parse(readFileSync(new URL('../public/assets/moves.json', import.meta.url)));

test('every knight has a temper, and only makes gestures that were drawn', () => {
  assert.ok(TEMPERS.length >= LIVERIES.length);
  for (const { fidgets, pleased } of TEMPERS) for (const name of [...fidgets, pleased]) assert.ok(GESTURES[name], name);
  for (const [name, steps] of Object.entries(GESTURES)) for (const [frame, ticks] of steps) {
    assert.ok(frame < moves.watch.ticks.length && ticks > 0, name);
  }
});
