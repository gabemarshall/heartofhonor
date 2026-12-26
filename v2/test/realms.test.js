import test from 'node:test';
import assert from 'node:assert/strict';
import { KING, LIVERIES, claim, wearer } from '../src/livery.js';
import { REALMS } from '../src/realms/realms.js';
import { ARENAS, ORDER, pickArena } from '../src/realms/list.js';
import { PLACES } from '../src/realms/map.js';

test('every knight has a realm on the map, and the King is last', () => {
  const all = [...LIVERIES, wearer(KING)].map((l) => l.key).sort();
  for (const list of [Object.keys(REALMS), Object.keys(PLACES), [...ORDER]]) assert.deepEqual(list.sort(), all);
  assert.equal(ORDER.at(-1), 'king');
  assert.equal(new Set(Object.values(REALMS).flatMap((r) => [r.name, r.arena])).size, 24);
});

test('nobody online may be the King', () => {
  assert.notEqual(claim(KING, []), KING);
  assert.equal(claim(KING, LIVERIES.map((_, i) => i)), -1);
});
