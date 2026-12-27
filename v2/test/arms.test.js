// The arms on the banners: src/arms.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ARMS, BLOWS, BROAD, DEEP, FRAMES, GRAND, LEE, LUFF, TALL, WIDE, cloth, flown, hanging } from '../src/arms.js';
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
    assert.equal(charge.length, 7, key);
    for (const row of charge) assert.match(row, /^[.#o]{7}$/, key);
    for (const f of field) assert.ok(Math.abs(light(f) - light(ink[0])) > 45, `${key} ${f} ${ink[0]}`);
    for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) if (charge[y][x] !== '.') assert.ok(ink.includes(cloth(key, x + 2, y + 2)), `${key} is cut off at ${x}, ${y}`);
  }
});

test('the harder it blows the further it streams, from a bar that does not move, and it is never cut off by its picture', () => {
  for (const key of Object.keys(ARMS)) {
    const reach = BLOWS.map((_, s) => {
      let far = 0;
      for (let f = 0; f < FRAMES; f++) {
        for (let x = 0; x < WIDE; x++) assert.equal(flown(key, x, 0, f, s), cloth(key, x, 0));
        for (let y = 0; y < TALL; y++) for (let x = -LUFF - 9; x < WIDE + LEE + 9; x++) if (flown(key, x, y, f, s)) { assert.ok(x >= -LUFF && x < WIDE + LEE, `${key} ${s} ${x}`); far = Math.max(far, x); }
      }
      return far;
    });
    assert.deepEqual(reach, [...reach].sort((a, b) => a - b));
    assert.ok(reach.at(-1) > reach[0] + 4);
  }
});

test('the large ones are whole too, and nobody is without', () => {
  assert.deepEqual(Object.keys(GRAND).sort(), Object.keys(ARMS).sort());
  for (const [key, rows] of Object.entries(GRAND)) {
    assert.equal(rows.length, 11);
    for (const row of rows) assert.match(row, /^[.#o]{11}$/, key);
    for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) if (rows[y][x] !== '.') assert.ok(ARMS[key].ink.includes(hanging(key, x + ((BROAD - 11) >> 1), y + 2)), key);
    assert.equal(hanging(key, 3, DEEP), null);
  }
});
