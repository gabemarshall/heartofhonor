import test from 'node:test';
import assert from 'node:assert/strict';
import { ARENA, TUNE } from '../src/combat.js';
import { VIEW, WORLD, follow, span } from '../src/view.js';

test('the field is as long to the left as to the right, and three screens wide', () => {
  assert.equal(ARENA.left + ARENA.right, VIEW);
  assert.ok(ARENA.right - ARENA.left > VIEW * 2.8);
  assert.equal(follow(0, 105, 215, 1000), 0, 'and the fight starts in the middle');
});

test('the camera never loses a fighter, nor shows past the walls', () => {
  let scroll = 0;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let [a, b] = [105, 215];
  for (let t = 0; t < 40000; t++) {
    const drift = Math.sin(t / 700) * 1.75;
    a = Math.max(ARENA.left, a + drift + (rnd() - 0.5) * 4);
    b = Math.min(ARENA.right, Math.max(a + TUNE.minGap, Math.min(a + TUNE.maxGap, b + drift + (rnd() - 0.5) * 4)));
    a = Math.min(a, b - TUNE.minGap);
    scroll = follow(scroll, a, b, 1);
    const at = Math.round(scroll);
    assert.ok(a - at >= 8 && b - at <= VIEW - 8, `${a} ${b} ${at}`);
    assert.ok(at >= WORLD.left && at + VIEW <= WORLD.right);
  }
});

test('every plane is painted as far as the camera can see', () => {
  for (const plane of ['sky', 'far', 'town']) {
    const [left, width] = span(plane);
    assert.ok(left < 0 && left + width > VIEW);
    assert.equal(left * 2 + width, VIEW, 'evenly to both sides');
  }
});
