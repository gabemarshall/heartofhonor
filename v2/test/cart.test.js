// The tax cart: src/cart.js, and its place in the story.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CartRound, LIMIT } from '../src/cart.js';
import { Journey, cartAfter } from '../src/story.js';
import { PEASANTS } from '../src/peasants.js';
import { WORDS } from '../src/guards.js';
import { ROAD } from '../src/realms/road.js';
import { REALMS } from '../src/realms/realms.js';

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
    assert.equal(end.plenty, 4);
  }
});

test('hammering at one height does most of it, and standing about does nothing', () => {
  for (const guard of [1, 2]) { const { smashed, plenty, r } = play(mash(guard)); assert.ok(!smashed && r.ruin > 0.7 && plenty >= 2 && plenty < 4, `${r.ruin}, ${plenty}`); }
  const idle = play(() => ({}));
  assert.deepEqual([idle.smashed, idle.r.ruin, idle.t, idle.plenty], [false, 0, LIMIT, 0]);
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

test('the guards are given time to be seen, unless whoever is playing has seen enough', () => {
  const after = (press) => { const r = new CartRound(); r.wait = 0; r.clock = 1; let n = 0; while (n++ < 2000) if (r.step(press && r.after > 40 ? { attack: 1 } : {}).some((e) => e.type === 'tally')) return n; return null; };
  const [whole, short] = [after(false), after(true)];
  assert.ok(whole > 650 && whole < 750, `${whole}`);
  assert.ok(short > 240 && short < 300, `${short}`);
});

test('gold spills as the cart goes, never twice from the same place, and there is only more of it', () => {
  const { seen, r } = play(clever), spilt = seen.filter((e) => e.type === 'gold');
  assert.equal(spilt.length, r.pieces.length);
  assert.equal(spilt.reduce((n, e) => n + e.n, 0), r.gold);
  const half = new CartRound(), was = [half.plenty];
  for (const p of half.pieces) { half.spill(p); was.push(half.plenty); }
  assert.deepEqual(was, [...was].sort());
  assert.deepEqual([...new Set(was)], [0, 1, 2, 3, 4]);
});

test('it is met once a run, after two to four fights, oftenest after two, and waits for anyone who leaves', () => {
  const n = { 2: 0, 3: 0, 4: 0 };
  for (let seed = 0; seed < 2000; seed++) n[cartAfter(seed)]++;
  assert.equal(n[2] + n[3] + n[4], 2000);
  assert.ok(n[2] > n[3] && n[3] > n[4] && n[4] > 200, JSON.stringify(n));
  for (const seed of [0, 1, 2, 3, 4, 5, 77]) {
    const b = box(), j = new Journey(b), met = [];
    j.begin(0, seed);
    for (let step = 0; step < 11; step++) {
      if (j.outing === 'cart') {
        assert.equal(new Journey(b).outing, 'cart');
        met.push(j.step);
        j.passed();
        assert.equal(new Journey(b).outing, null);
      }
      j.won();
    }
    assert.deepEqual(met, [cartAfter(seed)]);
  }
});

test('the best time outlives a run, and nobody meets it twice, or in the middle of a fight', () => {
  const b = box(), j = new Journey(b);
  assert.equal(j.feat('cart', null), undefined);
  assert.equal(j.feat('cart', 1500), 1500);
  assert.equal(j.feat('cart', 1800), 1500);
  j.begin(3);
  assert.equal(new Journey(b).feat('cart', 1200), 1200);
  const kept = (more) => { const old = box(); old.setItem('heart-of-honor-story', JSON.stringify({ me: 0, step: 2, seed: 0, ...more })); return new Journey(old); };
  assert.equal(cartAfter(0), 2);
  assert.equal(kept({}).outing, 'cart');
  assert.equal(kept({ outed: 1 }).outing, null, 'met when it came after the first fight');
  const fighting = kept({ fight: { wins: [1, 0], round: 2, live: false } });
  assert.deepEqual([fighting.outing, fighting.fight.wins], [null, [1, 0]]);
  fighting.won();
  assert.equal(fighting.outing, null);
});

test('what people say over the gold can be read, and the road has all that a realm needs', () => {
  const font = readFileSync(new URL('../public/assets/font.xml', import.meta.url), 'utf8');
  const known = new Set([...font.matchAll(/char id="(\d+)"/g)].map((m) => String.fromCharCode(m[1])));
  assert.equal(PEASANTS.length, 5);
  const guards = Object.values(WORDS).map((w) => (typeof w === 'function' ? w('Highcrown') : w));
  for (const line of guards) assert.ok(line.length <= 26 && [...line].every((c) => known.has(c)), line);
  for (const line of PEASANTS.flat()) assert.ok(line.length <= 21 && [...line].every((c) => known.has(c)), line);
  for (const k of ['clouds', 'air', 'wall', 'rail', 'sky', 'far', 'town']) assert.equal(typeof ROAD[k], typeof REALMS.green[k], k);
});

test('every picture the cart is drawn with is there', () => {
  const { frames } = JSON.parse(readFileSync(new URL('../public/assets/cart.json', import.meta.url)));
  const wanted = ['shaft', 'hoop', 'husk', 'lid', 'rib', 'spoke', 'gold0', 'gold1', 'wheel_2'];
  for (let b = 0; b < 3; b++) { wanted.push(`frame${b}`, `bed${b}`); for (let s = 0; s < 3; s++) { wanted.push(`side${b}_${s}`, `load${b}_${s}`, `gate_${s}`, `wheel_${s}`); for (let f = 0; f < 4; f++) wanted.push(`cover${b}_${s}_${f}`); } }
  const source = readFileSync(new URL('../src/wagon.js', import.meta.url), 'utf8');
  for (const [, name] of source.matchAll(/'((?:plank|splinter|stave|rim|rag|hen)\d(?:_\d)?)'/g)) wanted.push(name);
  assert.deepEqual(wanted.filter((n) => !frames[n]), []);
});
