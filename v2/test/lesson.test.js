// Lessons with the old master: src/lesson.js, and the way in: src/secret.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NO_INPUT, TUNE } from '../src/combat.js';
import { Lesson, STAGES, WORDS } from '../src/lesson.js';
import { opens } from '../src/secret.js';

const lucky = (s = 5) => () => (s = (s * 16807) % 2147483647) / 2147483647;
/** Somebody who thrusts whenever they can, and into the counter `early` ticks before it lands (null: never). */
const pupil = (early, ticks = 3600, seed = 5) => {
  const l = new Lesson(lucky(seed)), seen = [];
  let last = -99;
  for (let i = 0; i < ticks; i++) {
    const { pupil: p, master: m } = l, inp = {}, drill = !l.bout;
    if (p.state === 'guard' && m.state === 'guard' && !l.freeze && !l.bout && i - last > 30) { inp.attack = 1; last = i; inp[['up', 'down', 'none'][i % 3]] = true; }
    if (p.state === 'stagger' && m.state === 'windup' && early !== null && m.len - m.t === early && p.foil === null) inp.attack = 1;
    seen.push(...l.step(inp).map((e) => ({ ...e, i, stage: l.stage, drill })));
  }
  return { l, seen, count: (type, who) => seen.filter((e) => e.type === type && (who === undefined || e.who === who)).length };
};

test('every thrust that would have landed is parried, and every parry answered', () => {
  for (const seed of [1, 2, 3]) {
    const seen = pupil(2, 7200, seed).seen.filter((e) => e.drill), count = (type, who) => seen.filter((e) => e.type === type && e.who === who).length;
    assert.ok(count('parry', 1) > 20);
    assert.equal(count('tap', 1) + count('block', 1), 0);
    assert.ok(count('parry', 1) - count('foil', 0) <= 1, 'and in time, every one is turned');
  }
});

test('the timing is that of a real fight: just inside it is turned, a tick too soon is not', () => {
  for (const [stage, height] of [[0, 0], [1, 1], [2, 2]]) for (const [early, good] of [[TUNE.foilWindow[height] - 1, true], [TUNE.foilWindow[height] + 1, false]]) {
    const l = new Lesson(lucky());
    l.stage = stage;
    let done = null;
    for (let i = 0; i < 400 && !done; i++) {
      const { pupil: p, master: m } = l;
      done = l.step({ attack: i === 60 || (p.state === 'stagger' && m.state === 'windup' && m.len - m.t === early) ? 1 : 0 }).find((e) => (e.type === 'foil' && e.who === 0) || (e.type === 'tap' && e.who === 0));
    }
    assert.equal(done?.type, good ? 'foil' : 'tap', `${height} ${early}`);
    assert.equal(done.height, height);
  }
});

test('it gets harder as it is learnt, and easier again for whoever is lost', () => {
  const { l, seen } = pupil(2);
  assert.equal(l.stage, STAGES.length - 1);
  for (let s = 0; s < 3; s++) assert.ok(seen.filter((e) => e.type === 'foil' && e.who === 0 && e.stage === s).every((e) => e.height <= s));
  l.stage = 3;
  for (let i = 0; i < 6000; i++) l.step({ attack: i % 90 === 0 ? 1 : 0 });
  assert.equal(l.stage, 0);
});

test('getting it right is praised, every time at first, and nothing else is', () => {
  const { seen } = pupil(2, 9000), said = seen.filter((e) => e.type === 'master'), foils = seen.filter((e) => e.type === 'foil' && e.who === 0);
  for (const f of foils.slice(0, 3)) assert.ok(said.some((e) => e.i === f.i && e.glad));
  assert.ok(said.some((e) => e.what === 'run'));
  assert.ok(pupil(12).seen.every((e) => !e.glad));
});

test('after a counter is turned they fight like anybody, without parrying the first thrust, and then go back to the lesson', () => {
  const ends = {}, after = [];
  for (let seed = 1; seed <= 40; seed++) {
    const l = new Lesson(lucky(seed * 37));
    let began = null;
    for (let i = 0; i < 1500; i++) {
      const { pupil: p, master: m } = l, inp = {}, was = l.bout;
      if (l.bout) { if (p.state === 'guard' && l.free) inp.attack = 1; } else if (p.state === 'guard' && m.state === 'guard' && !l.freeze && i % 40 === 0) inp.attack = 1;
      if (p.state === 'stagger' && m.state === 'windup' && m.len - m.t === 2 && !was) inp.attack = 1;
      const free = l.free;
      for (const e of l.step(inp)) {
        if (e.type === 'foil' && e.who === 0) began = i;
        if (was && free) assert.ok(!(e.type === 'parry' && e.who === 1), 'the first is never parried');
        if (e.type === 'master' && ['touched', 'caught', 'both', 'resume'].includes(e.what)) { ends[e.what] = (ends[e.what] ?? 0) + 1; after.push(i - began); assert.equal(l.bout, 0); }
      }
    }
  }
  const all = Object.values(ends).reduce((a, b) => a + b);
  assert.ok(all > 250 && ends.touched > all * 0.5 && ends.caught > all * 0.05, JSON.stringify(ends));
  assert.ok(Math.max(...after) < 560, `${Math.max(...after)}`);
});

test('they say what was wrong with it', () => {
  const said = (early) => new Set(pupil(early).seen.filter((e) => e.type === 'master').map((e) => e.what));
  assert.ok(said(12).has('soon') && !said(12).has('turned'));
  assert.ok(said(null).has('how') && said(2).has('turned'));
  const idle = new Lesson(lucky()), heard = [];
  for (let i = 0; i < 1200; i++) heard.push(...idle.step(NO_INPUT).map((e) => e.what));
  assert.deepEqual(heard.slice(0, 2), ['begin', 'waiting']);
});

test('whoever moves their guard against the counter, instead of thrusting, is told so the first time', () => {
  const first = (press) => {
    const l = new Lesson(lucky());
    let done = null;
    for (let i = 0; i < 400 && !done; i++) {
      const { pupil: p, master: m } = l, now = p.state === 'stagger' && m.state === 'windup' && m.len - m.t === 2;
      done = l.step({ attack: i === 60 ? 1 : 0, ...(now && press) }).find((e) => e.type === 'master' && i > 60);
    }
    return done.what;
  };
  assert.equal(first({ down: true }), 'steered');
  assert.equal(first({ up: true }), 'steered');
  assert.equal(first({ down: true, attack: 1 }), 'turned', 'and it does no harm to do both');
  assert.equal(first({}), 'again');
});

test('whatever is pressed, nobody is hurt or winded, no stick is let go of, and it never ends', () => {
  const l = new Lesson(lucky(9)), rnd = lucky(77);
  let held = {};
  for (let i = 0; i < 40000; i++) {
    if (i % 12 === 0) held = { left: rnd() < 0.3, right: rnd() < 0.5, upHeld: rnd() < 0.3 };
    l.step({ ...held, up: rnd() < 0.05, down: rnd() < 0.05, dodge: rnd() < 0.02, cry: rnd() < 0.005, sprint: rnd() < 0.02 ? 1 : rnd() < 0.02 ? -1 : 0, attack: rnd() < 0.07 ? 1 : 0 });
    assert.equal(l.phase, 'fight');
    for (const f of l.fighters) assert.ok(f.state !== 'hurt' || ['mid', 'low'].includes(f.wound)); // or there is no drawing for it
    for (const f of l.fighters) assert.ok(f.armed && !f.winded && f.body + f.legs === 0 && f.state !== 'dead' && f.state !== 'dazed');
    assert.ok(!l.bind && l.spears.length === 0 && l.helmets.length === 0);
  }
});

test('every word can be written, and a wrong word on the address opens nothing', () => {
  const font = readFileSync(new URL('../public/assets/font.xml', import.meta.url), 'utf8');
  const known = new Set([...font.matchAll(/char id="(\d+)"/g)].map((m) => String.fromCharCode(m[1])));
  for (const line of Object.values(WORDS).flat()) assert.ok(line.length <= 32 && [...line].every((c) => known.has(c)), line);
  for (const s of STAGES.keys()) assert.ok((s === 0 || WORDS[`stage${s}`]) && (s === STAGES.length - 1 || WORDS[`back${s}`]));
  for (const word of ['', 'master', 'yard', '1', 'constructor']) assert.equal(opens(word), null);
});
