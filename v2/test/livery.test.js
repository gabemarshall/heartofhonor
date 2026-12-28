import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HEADS } from '../src/heads.js';
import { KING, MASTER, wearer, LIVERIES, outfit } from '../src/livery.js';

test('the dyed art carries no colour profile', () => {
  for (const name of ['red', 'red_moves', 'blue', 'blue_moves', 'red_moves_bare', 'heads', 'stains']) {
    const png = readFileSync(new URL(`../public/assets/${name}.png`, import.meta.url));
    assert.ok(!png.includes('iCCP') && !png.includes('gAMA'), `${name}.png has one; see scripts/make_assets.py`);
  }
});

test('there is somebody under every helmet, and no two alike', () => {
  const { heads } = JSON.parse(readFileSync(new URL('../public/assets/moves.json', import.meta.url)));
  assert.deepEqual(Object.keys(HEADS).sort(), [...LIVERIES, wearer(KING), wearer(MASTER)].map((l) => l.key).sort());
  for (const [style] of Object.values(HEADS)) assert.ok(heads.styles.includes(style), style);
  assert.equal(new Set(Object.values(HEADS).map(([style, hair]) => `${style} ${hair}`)).size, LIVERIES.length + 2);
  assert.ok(heads.at.length > 0);
});

test('there is a livery for every place in a tournament, all different', () => {
  assert.ok(LIVERIES.length >= 4);
  assert.equal(new Set(LIVERIES.map((l) => l.dye[3])).size, LIVERIES.length);
  for (const l of LIVERIES) assert.equal(l.dye.length, 5);
});

test('red on the left and blue on the right are the original art', () => {
  assert.deepEqual(outfit(0, 0), { walk: 'red', moves: 'red_moves', flip: false });
  assert.deepEqual(outfit(1, 1), { walk: 'blue', moves: 'blue_moves', flip: false });
  assert.ok(outfit(0, 1).flip && !outfit(3, 0).flip);
});
