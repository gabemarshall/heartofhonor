import test from 'node:test';
import assert from 'node:assert/strict';
import { CHOICES, KINDS, forks, glare, haze, overcast, pick, settle, strike } from '../src/weather.js';
import { DEEP, Snowfield, ledges } from '../src/drift.js';
import { Ring } from '../server/ring.js';
import { Cup } from '../server/cup.js';

test('a choice is what it says, and random is always some weather', () => {
  for (const k of KINDS) assert.equal(pick(k), k);
  assert.deepEqual([0, 0.3, 0.6, 0.99].map((r) => pick('random', () => r)), ['snow', 'rain', 'thunderstorm', 'fog']);
  for (const junk of ['hail', '', null, undefined, '__proto__']) assert.equal(pick(junk), 'none');
  assert.ok(CHOICES.includes('random') && !KINDS.includes('random'));
});

test('fog joins up with itself', () => {
  for (const y of [0, 20, 57]) assert.ok(Math.abs(haze(0, y, 58, 3) - haze(512, y, 58, 3)) < 1e-9);
});

test('so does the overcast', () => {
  for (const y of [0, 40, 100]) assert.ok(Math.abs(overcast(0, y) - overcast(512, y)) < 1e-9);
});

test('walking ploughs a furrow with a heap in front, and never one tall enough to hide a low spear', () => {
  const f = new Snowfield(-100, 400), at = (x) => f.h[Math.round(x) + 100];
  for (let x = 0; x < 80; x += 0.7) f.plough(x, x + 0.7);
  assert.ok(at(40) < 2.5, 'trodden down behind');
  assert.ok(at(85) > f.full[185] + 0.5, 'heaped up ahead');
  for (let i = 0; i < 200; i++) { f.plough(80, 120); f.plough(120, 80); }
  assert.ok(Math.max(...f.h) <= DEEP);
  f.plough(-90, -140); f.plough(290, 330); // over the edge
  assert.ok(f.h.every(Number.isFinite));
  for (let i = 0; i < 10000; i++) f.settle(1);
  assert.ok(Math.abs(at(40) - f.full[140]) < 0.5, 'and it fills again');
});

test('snow settles on helmets before it gets under arms', () => {
  const w = 1, h = 8, data = new Uint8ClampedArray(w * h * 4);
  for (const y of [2, 3, 6]) data[y * 4 + 3] = 255;
  const [top, under] = ledges(data, w, h);
  assert.deepEqual([top[1], under[1]], [2, 6]);
  assert.ok(top[2] <= 0.5 && under[2] >= 0.45);
});

test('lightning comes now and then, and never flashes fast enough to do harm', () => {
  const lit = (t) => { const s = strike(t); return s ? glare(s.age) : 0; };
  const rises = [];
  let was = 0;
  for (let i = 0; i < 1800 * 50; i++) {
    const now = lit(1.79e9 + i / 50);
    if (now > was + 0.3) rises.push(i / 50);
    was = now;
  }
  assert.ok(rises.length / 2 > 100 && rises.length / 2 < 200, `${rises.length / 2} strikes in half an hour`);
  rises.forEach((t, i) => assert.ok(!(rises[i + 2] - t < 3), 'more than two flashes close together'));
  assert.equal(glare(-1) + glare(1), 0);
});

test('a bolt reaches the ground and stays in its picture', () => {
  for (let n = 1; n <= 5; n++) {
    const line = forks(n, 118);
    assert.equal(Math.max(...line.map((p) => p[1])), 117);
    assert.ok(line.every(([x, , wide]) => wide < 2 || (x > 1 && x < 93)), `bolt ${n}`);
  }
});

test('snow lies on top of things, and never beside them', () => {
  const w = 4, h = 6, data = new Uint8ClampedArray(w * h * 4);
  for (let y = 3; y < h; y++) for (const x of [1, 2]) data.set([20, 20, 20, 255], (y * w + x) << 2);
  const out = settle(data, w, h);
  for (let i = 0; i < w * h; i++) if (out[i * 4 + 3]) assert.ok(data[i * 4 + 3], 'nothing under it');
  assert.equal(out[((3 * w + 1) << 2) + 3], 255);
  assert.equal(out[((2 * w + 1) << 2) + 3], 0);
});

const sit = (room, n) => {
  const got = [], sock = { send: (d) => got.push(JSON.parse(d)), close() {} };
  room.join(sock, `${n}`.padEnd(16, 'x'), `P${n}`, n);
  return { got, say: (m) => room.message(sock, JSON.stringify(m)) };
};

test('a room gives everyone the same weather, and random may change it between fights', () => {
  const room = new Ring('BCDF', true, undefined, 'random');
  const a = sit(room, 1), first = room.weather;
  const b = sit(room, 2), c = sit(room, 3);
  assert.equal(room.weather, first, 'not as the challenger walks in');
  assert.deepEqual([a, b, c].map((p) => p.got.filter((m) => m.t === 'ring').at(-1).weather), [first, first, first]);
  const seen = new Set();
  for (let i = 0; i < 80; i++) { for (const p of [a, b]) p.say({ t: 'again', m: room.m }); seen.add(room.weather); }
  assert.deepEqual([...seen].sort(), ['fog', 'rain', 'snow', 'thunderstorm']);
  room.hush();
});

test('a tournament has the weather it was given, and a strange request gets none', () => {
  const cup = new Cup('BCDF', true, undefined, 'fog');
  const a = sit(cup, 1), b = sit(cup, 2);
  for (const p of [a, b]) p.say({ t: 'lock', on: true });
  a.say({ t: 'start' });
  cup.fight();
  assert.equal(b.got.filter((m) => m.t === 'cup').at(-1).weather, 'fog');
  clearInterval(cup.timer);
  assert.equal(new Ring('BCDF', true, undefined, 'frogs').weather, 'none');
});
