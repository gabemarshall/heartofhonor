// The tax cart: src/cart.js, and its place in the story.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CartRound, LIMIT } from '../src/cart.js';
import { Journey } from '../src/story.js';

/** Plays it through. `way` is given the round, the knight and the tick, and says what is pressed. */
const play = (way) => {
  const r = new CartRound(), seen = [];
  for (let i = 0; i < LIMIT * 2; i++) {
    const events = r.step(way(r, r.fighters[0], i));
    seen.push(...events);
    const end = events.find((e) => e.type === 'tally');
    if (end) return { ...end, seen, r };
  }
  return null;
};
const mash = (guard) => (r, f, i) => ({ right: true, up: f.guard < guard, down: f.guard > guard, attack: i % 6 === 0 });
/** Thrusts until they are puffed, then throws, and goes to fetch it. */
const clever = (r, f, i) => {
  if (!f.armed) return { right: true };
  if (f.state === 'throw') return { upHeld: true, attack: f.t >= 16 };
  if (f.state !== 'guard') return {};
  if (f.bpm > 135 || f.lift) return { upHeld: true };
  return { right: true, attack: r.dummy.x - f.x < 60 && i % 5 === 0 };
};

test('fought well it is firewood in time, more ways than one', () => {
  for (const way of [clever, mash(0)]) {
    const end = play(way);
    assert.ok(end.smashed);
    assert.ok(end.t > 15 * 60 && end.t < LIMIT, `${end.t} ticks`);
    assert.equal(end.r.standing.length, 0);
  }
});

test('hammering at one height does most of it, and standing about does nothing', () => {
  for (const guard of [1, 2]) { const { smashed, ruin } = play(mash(guard)); assert.ok(!smashed && ruin > 0.7, `${ruin}`); }
  const idle = play(() => ({}));
  assert.deepEqual([idle.smashed, idle.ruin, idle.t], [false, 0, LIMIT]);
});

test('given long enough, any height gets through all of it', () => {
  for (const guard of [0, 1, 2]) {
    const r = new CartRound();
    for (let i = 0; i < 20000 && !r.done; i++) { r.clock = LIMIT; r.step(mash(guard)(r, r.fighters[0], i)); }
    assert.ok(r.done?.smashed, `guard ${guard}, ${r.standing.map((p) => p.name)}`);
  }
});

test('whatever is pressed, every piece goes once, each floor goes after what stood on it, and it ends', () => {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 0x7fffffff) / 0x7fffffff;
  for (let n = 0; n < 25; n++) {
    let held = {};
    const { seen, r } = play((_, f, i) => {
      if (i % 20 === 0) held = { right: rnd() < 0.7, left: rnd() < 0.2, upHeld: rnd() < 0.3 };
      return { ...held, up: rnd() < 0.03, down: rnd() < 0.03, attack: rnd() < 0.1 ? 1 : 0, dodge: rnd() < 0.01, cry: rnd() < 0.003, sprint: rnd() < 0.01 ? 1 : 0 };
    });
    const gone = seen.filter((e) => e.type === 'chop' && e.stage === 3).map((e) => e.name);
    assert.equal(new Set(gone).size, gone.length);
    const floors = seen.filter((e) => e.type === 'clear').map((e) => e.bay);
    assert.equal(new Set(floors).size, floors.length);
    assert.ok(Number.isFinite(r.fighters[0].x) && r.fighters[0].state !== 'dead');
  }
});

test('nothing is pressed for them, or counted against them, before it starts', () => {
  const r = new CartRound();
  for (let i = 0; i < 99; i++) r.step({ right: true, attack: 1 });
  assert.deepEqual([r.fighters[0].x, r.clock, r.ruin], [new CartRound().fighters[0].x, LIMIT, 0]);
});

const box = () => { const kept = {}; return { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } }; };

test('it comes once a run, after the first fight, and waits for anyone who leaves', () => {
  const b = box(), j = new Journey(b);
  j.begin(0);
  assert.equal(j.outing, null);
  j.won();
  assert.equal(j.outing, 'cart');
  assert.equal(new Journey(b).outing, 'cart');
  j.passed();
  assert.equal(new Journey(b).outing, null);
  j.won();
  assert.equal(j.outing, null);
  j.begin(0);
  j.won();
  assert.equal(j.outing, 'cart', 'and again on the next run');
});

test('the best time outlives a run, and a run from before there was a cart is not sent back to it', () => {
  const b = box(), j = new Journey(b);
  assert.equal(j.feat('cart', null), undefined);
  assert.equal(j.feat('cart', 1500), 1500);
  assert.equal(j.feat('cart', 1800), 1500);
  j.begin(3);
  assert.equal(new Journey(b).feat('cart', 1200), 1200);
  const old = box();
  old.setItem('heart-of-honor-story', JSON.stringify({ me: 0, step: 1, seed: 5, fight: { wins: [1, 0], round: 2, live: false } }));
  assert.deepEqual([new Journey(old).outing, new Journey(old).fight.wins], [null, [1, 0]]);
});

test('every picture the cart is drawn with is there', () => {
  const { frames } = JSON.parse(readFileSync(new URL('../public/assets/cart.json', import.meta.url)));
  const wanted = ['shaft', 'hoop', 'husk', 'lid', 'rib', 'spoke', 'gold0', 'gold1', 'wheel_2'];
  for (let b = 0; b < 3; b++) { wanted.push(`frame${b}`, `bed${b}`); for (let s = 0; s < 3; s++) { wanted.push(`side${b}_${s}`, `load${b}_${s}`, `gate_${s}`, `wheel_${s}`); for (let f = 0; f < 4; f++) wanted.push(`cover${b}_${s}_${f}`); } }
  const source = readFileSync(new URL('../src/wagon.js', import.meta.url), 'utf8');
  for (const [, name] of source.matchAll(/'((?:plank|splinter|stave|rim|rag|hen)\d(?:_\d)?)'/g)) wanted.push(name);
  assert.deepEqual(wanted.filter((n) => !frames[n]), []);
});
