import test from 'node:test';
import assert from 'node:assert/strict';
import { CLOUDS, moonlight, shape } from '../src/sky.js';

test('clouds hide the moon now and then, and slowly', () => {
  let dark = 0; let clear = 0; let most = 0; let longest = 0; let run = 0; let before = moonlight(0); const all = 40000;
  for (let t = 0.25; t < all; t += 0.25) {
    const m = moonlight(t);
    assert.ok(m >= 0 && m <= 1);
    most = Math.max(most, Math.abs(m - before));
    if (m < 0.25) { dark += 0.25; run += 0.25; longest = Math.max(longest, run); } else run = 0;
    if (m > 0.98) clear += 0.25;
    before = m;
  }
  assert.ok(most < 0.09, `${most} in a quarter of a second`);
  assert.ok(dark / all > 0.08 && dark / all < 0.4 && clear / all > 0.5, `dark ${dark / all}, clear ${clear / all}`);
  assert.ok(longest < 90, `${longest} seconds of dark`);
});

test('the same moment gives the same sky', () => {
  assert.equal(moonlight(1798077600.5), moonlight(1798077600.5));
  assert.deepEqual(shape(40, 12, 3), shape(40, 12, 3));
  assert.ok(CLOUDS.length > 5);
});
