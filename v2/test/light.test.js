import test from 'node:test';
import assert from 'node:assert/strict';
import { Candle, drift, wind } from '../src/light.js';

test('torchlight wanders gently: no flashing', () => {
  let most = 0; let low = 9; let high = -9;
  for (let t = 1; t < 60000; t++) {
    const level = (at) => 0.92 + 0.12 * drift(at, 17) - 0.25 * Math.max(0, wind(at, 242) - 0.9);
    most = Math.max(most, Math.abs(level(t) - level(t - 1)));
    low = Math.min(low, level(t)); high = Math.max(high, level(t));
  }
  assert.ok(most < 0.03, `${most} in one tick`);
  assert.ok(low > 0.45 && high < 1.1, `${low} to ${high}`);
});

test('windows go out and come back, and always fade', () => {
  const c = new Candle(3);
  let before = c.level; let most = 0; let dark = 0; let relit = 0; let lit = 0; const all = 400000;
  for (let t = 1; t < all; t++) {
    c.draw(1, t);
    most = Math.max(most, Math.abs(c.level - before));
    if (before < 0.1 && c.level >= 0.1) relit++;
    if (c.level < 0.1) dark++;
    if (c.level > 0.8) lit++;
    before = c.level;
  }
  assert.ok(most < 0.06, `${most} in one tick`);
  assert.ok(relit > 5 && dark > all * 0.05 && lit > all * 0.5, `${relit} ${dark} ${lit}`);
});
