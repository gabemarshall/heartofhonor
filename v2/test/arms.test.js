// The arms on the banners: src/arms.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMS, TALL, WIDE, cloth } from '../src/arms.js';
import { LIVERIES } from '../src/livery.js';

const light = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).reduce((n, v, i) => n + v * [0.3, 0.59, 0.11][i], 0);

test('every knight has a realm with arms of its own, and no two are alike', () => {
  assert.deepEqual(Object.keys(ARMS).sort(), LIVERIES.map((l) => l.key).sort());
  const drawn = Object.keys(ARMS).map((k) => Array.from({ length: WIDE * TALL }, (_, i) => cloth(k, i % WIDE, Math.floor(i / WIDE))).join());
  assert.equal(new Set(drawn).size, drawn.length);
  assert.equal(new Set(Object.values(ARMS).map((a) => a.charge.join())).size, drawn.length);
});

test('they are drawn whole, and can be made out against the cloth', () => {
  for (const [key, { field, ink, charge }] of Object.entries(ARMS)) {
    assert.equal(charge.length, 11, key);
    for (const row of charge) assert.match(row, /^[.#o]{11}$/, key);
    for (const f of field) assert.ok(Math.abs(light(f) - light(ink[0])) > 45, `${key} ${f} ${ink[0]}`);
    for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) if (charge[y][x] !== '.') assert.ok(ink.includes(cloth(key, x + ((WIDE - 11) >> 1), y + 2)), `${key} is cut off at ${x}, ${y}`);
  }
});
