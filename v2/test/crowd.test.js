import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GESTURES, TEMPERS } from '../src/crowd.js';

const { moves } = JSON.parse(readFileSync(new URL('../public/assets/moves.json', import.meta.url)));

test('the watching knights only make gestures that were drawn', () => {
  for (const { fidgets, pleased } of TEMPERS) for (const name of [...fidgets, pleased]) assert.ok(GESTURES[name], name);
  for (const [name, steps] of Object.entries(GESTURES)) for (const [frame, ticks] of steps) {
    assert.ok(frame < moves.watch.ticks.length && ticks > 0, name);
  }
});
