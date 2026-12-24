// A thumb on the glass.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STICK, Stick } from '../src/online/stick.js';

/** Runs a thumb through [x, y, ms] points, and lists every change in what it asks for. */
function trace(points, lift = true) {
  const s = new Stick(), out = [];
  let was = { x: 0, y: 0, flick: 0 };
  const note = (now) => {
    if (now.x !== was.x) out.push(['stop', 'right', 'left'].at(now.x));
    if (now.y !== was.y && now.y) out.push(now.y < 0 ? 'raise' : 'lower');
    if (now.flick) out.push(now.flick > 0 ? 'dash right' : 'dash left');
    was = now;
  };
  points.forEach(([x, y, t], i) => {
    if (!i) { note(s.down(x, y, t)); return; }
    const [px, py, pt] = points[i - 1], n = Math.max(1, Math.round((t - pt) / 8));
    for (let k = 1; k <= n; k++) note(s.move(px + (x - px) * k / n, py + (y - py) * k / n, pt + (t - pt) * k / n));
  });
  if (lift) note(s.up(points.at(-1)[2] + 8));
  return out;
}

test('dragging walks, wherever the thumb came down, and turning back is instant', () => {
  assert.deepEqual(trace([[200, 300, 0], [240, 300, 250], [240, 300, 900]]), ['right', 'stop']);
  // Far past the rim, and back by less than the whole way.
  assert.deepEqual(trace([[50, 300, 0], [250, 300, 500], [190, 300, 800]]), ['right', 'stop', 'left', 'stop']);
  assert.deepEqual(trace([[50, 300, 0], [58, 303, 200], [50, 300, 400]]), [], 'a resting thumb does nothing');
});

test('each push up or down is one step, however far or long', () => {
  assert.deepEqual(trace([[100, 300, 0], [100, 200, 200], [100, 200, 2000]]), ['raise']);
  assert.deepEqual(trace([[100, 300, 0], [100, 270, 80], [100, 298, 160], [100, 268, 240]]), ['raise', 'raise']);
  assert.deepEqual(trace([[100, 300, 0], [102, 335, 100], [98, 265, 300]]), ['lower', 'raise']);
});

test('walking with a thumb that wanders does not move the spear, and you can do both at once', () => {
  const sway = Array.from({ length: 40 }, (_, i) => [100 + 40, 300 + Math.sin(i / 3) * 14, 200 + i * 40]);
  assert.deepEqual(trace([[100, 300, 0], ...sway]), ['right', 'stop']);
  assert.deepEqual(trace([[100, 300, 0], [138, 300, 200], [134, 266, 350], [134, 266, 800]]), ['right', 'raise', 'stop']);
  assert.deepEqual(trace([[100, 300, 0], [106, 260, 150]]), ['raise'], 'nearly straight up is not a step forward');
});

test('a flick is a sprint; a push, a nudge or a slow sweep is not', () => {
  const flicks = (p) => trace(p).filter((w) => w.startsWith('dash'));
  assert.deepEqual(flicks([[100, 300, 0], [140, 302, 60]]), ['dash right'], 'out and off');
  assert.deepEqual(flicks([[100, 300, 0], [58, 296, 70], [98, 300, 150], [98, 300, 900]]), ['dash left'], 'out and back');
  assert.deepEqual(flicks([[100, 300, 0], [140, 300, 60], [140, 300, 700]]), [], 'pushed and held');
  assert.deepEqual(flicks([[100, 300, 0], [120, 300, 60]]), [], 'a nudge');
  assert.deepEqual(flicks([[100, 300, 0], [145, 300, 300]]), [], 'slow');
  assert.deepEqual(flicks([[100, 300, 0], [108, 250, 60]]), [], 'upwards');
  // After resting in the middle, without lifting.
  assert.deepEqual(flicks([[100, 300, 0], [101, 300, 1500], [142, 300, 1560], [100, 300, 1640], [100, 300, 2500]]), ['dash right']);
  assert.deepEqual(flicks([[100, 300, 0], [140, 300, 50], [100, 300, 110], [140, 300, 170], [100, 300, 230]]), ['dash right', 'dash right']);
});

test('a thumb that has lain still can flick too', () => {
  const s = new Stick();
  s.down(100, 300, 0);
  s.move(120, 300, 3000); s.move(150, 300, 3016);
  assert.equal(s.up(3060).flick, 1);
});

test('letting go lets everything go', () => {
  const s = new Stick();
  s.down(0, 0, 0); s.move(-30, -40, 300);
  assert.deepEqual([s.hx, s.hy], [-1, -1]);
  assert.deepEqual(s.up(400), { x: 0, y: 0, flick: 0 });
  assert.deepEqual(s.move(50, 50, 500), s.idle);
  assert.ok(STICK.stop < STICK.walk && STICK.rearm < STICK.step);
});
