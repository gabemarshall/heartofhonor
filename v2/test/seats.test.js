import test from 'node:test';
import assert from 'node:assert/strict';
import { LEFT, PAD, RIGHT, Seats } from '../src/seats.js';

/** Somebody alone, who has just pressed something on `src`. */
const alone = (src) => { const s = new Seats(); s.solo(0); s.used(src, 0); return s; };

test('when nobody has joined in, each half and each pad has its usual side', () => {
  const s = new Seats();
  assert.deepEqual(s.of, [0, 1, 0, 1]);
  for (let i = 0; i < 4; i++) assert.ok(s.used(i, 0) && s.heeds(i));
});

test('alone, both halves of the keyboard are yours', () => {
  const s = alone(LEFT);
  assert.ok(s.used(RIGHT, 10));
  assert.ok(s.heeds(LEFT) && s.heeds(RIGHT));
});

test('somebody trying out a pad does not move the knight of whoever is busy, but they may change to it themselves', () => {
  const s = alone(LEFT);
  assert.equal(s.used(PAD, 1000), false);
  assert.equal(s.heeds(PAD), false);
  assert.ok(s.used(PAD, 6000));
  assert.ok(s.heeds(PAD) && !s.heeds(LEFT));
});

test('whoever was playing keeps what they had when another joins', () => {
  for (const [hand, joins, of] of [
    [LEFT, RIGHT, [0, 1, 0, 1]], [RIGHT, RIGHT, [1, 0, 0, 1]],      // two at one keyboard, whichever half the first was using
    [PAD, RIGHT, [1, 1, 0, 1]], [PAD + 1, RIGHT, [1, 1, 1, 0]],     // a pad, and somebody at the keyboard
    [LEFT, PAD, [0, 0, 1, 0]], [RIGHT, PAD, [0, 0, 1, 0]],          // the keyboard, and somebody with the only pad
    [PAD, PAD + 1, [0, 0, 0, 1]], [PAD + 1, PAD, [0, 0, 1, 0]],     // two pads, either way round
  ]) {
    const s = alone(hand);
    s.join(joins);
    assert.deepEqual(s.of, of, `${hand} then ${joins}`);
    assert.equal(s.has(0), hand);
    assert.equal(s.of[s.has(1)], 1);
    assert.equal(s.alone, false);
  }
});

test('a pad that has only been used in the menus is known at once', () => {
  const s = new Seats();
  s.used(PAD, 0);
  s.solo(100);
  assert.equal(s.used(PAD + 1, 200), false);
});
