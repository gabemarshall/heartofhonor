import test from 'node:test';
import assert from 'node:assert/strict';
import { Duel } from '../src/combat.js';
import { atLevel, makeBot, skilled, LEVELS } from '../src/bots.js';
import { KING, LIVERIES } from '../src/livery.js';
import { Journey, LADDER, road, temper, trial } from '../src/story.js';
import { ARENAS, pickArena } from '../src/realms/list.js';
import { Ring } from '../server/ring.js';

const box = () => { const kept = {}; return { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } }; };

test('everybody fights ten knights and then the King, and never themselves', () => {
  LIVERIES.forEach((l, me) => {
    const fights = LADDER.map((_, i) => trial(me, i));
    assert.equal(road(me).length, LADDER.length);
    assert.ok(!fights.some((f) => f.foe === me));
    assert.equal(new Set(fights.map((f) => f.foe)).size, LADDER.length);
    assert.equal(fights.at(-1).foe, KING);
    if (l.key !== 'black') assert.equal(fights.at(-2).key, 'black', 'Gravenmoor stands before the King');
  });
  assert.equal(trial(0, LADDER.length), null);
});

test('it starts with two beginners, never gets easier, and ends harder than Hard', () => {
  assert.deepEqual([skilled(LADDER[0]), skilled(LADDER[1])].map((s) => s.defend), [LEVELS.beginner.defend, LEVELS.beginner.defend]);
  LADDER.forEach((n, i) => assert.ok(i < 2 || n > LADDER[i - 1]));
  assert.deepEqual(skilled(LADDER.at(-2)).react, LEVELS.hard.react);
  assert.ok(skilled(LADDER.at(-1)).react[0] < LEVELS.hard.react[0]);
  for (const n of LADDER) for (const v of Object.values(skilled(n)).flat()) assert.ok(Number.isFinite(v) && v >= 0);
});

test('the road is beaten one realm at a time, and is remembered', () => {
  const b = box(), a = new Journey(b);
  a.begin(3);
  for (let i = 0; i < LADDER.length - 1; i++) assert.equal(a.won(), false);
  assert.equal(new Journey(b).trial.key, 'king');
  assert.equal(a.won(), true);
  const after = new Journey(b);
  assert.deepEqual([after.me, after.step, after.crowned], [3, 0, true]);
  for (const junk of ['{', '{"me":99,"step":-4}', 'null', '{"step":11}']) { const c = box(); c.setItem('heart-of-honor-story', junk); assert.equal(new Journey(c).step, 0); }
});

test('someone middling gets past the early knights far more often than the King', () => {
  const wins = (step) => { let n = 0; for (let i = 0; i < 30; i++) { const t = trial(0, step), d = new Duel({ wounds: true }); let bots, end; for (let k = 0; k < 40000 && !end; k++) { if (d.phase === 'ready') bots = null; bots ??= [makeBot(0, i * 31 + d.round, 'balanced', atLevel('balanced', 'medium')), makeBot(1, i * 17 + d.round, t.style, { ...atLevel(t.style, t.skill, t.lean), ...(t.timid && { throws: 0 }) })]; end = d.step(...(d.phase === 'fight' ? bots.map((b) => b(d)) : [{}, {}])).find((e) => e.type === 'match'); } n += end?.who === 0; } return n; };
  const [first, king] = [wins(0), wins(LADDER.length - 1)];
  assert.ok(first >= 24, `beat the first ${first} times in 30`);
  assert.ok(king <= 9, `beat the King ${king} times in 30`);
});

test('a room is held where its maker said, and nowhere that does not exist', () => {
  assert.equal(new Ring('BCDF', true, undefined, 'none', 'king').arena, 'king');
  for (const junk of ['moon', '', null, '__proto__']) assert.equal(pickArena(junk), 'village');
  const seen = new Set(Array.from({ length: 13 }, (_, i) => pickArena('random', () => i / 13)));
  assert.deepEqual([...seen].sort(), ARENAS.filter((a) => a !== 'random').sort());
});

test('each journey meets different tempers, no two alike in a row, and the same ones when they come back', () => {
  const seen = new Set();
  for (let seed = 0; seed < 300; seed++) {
    const me = seed % LIVERIES.length, all = LADDER.map((_, i) => temper(me, i, seed));
    all.slice(1, -1).forEach((t, i) => assert.notEqual(t.style, all[i].style));
    all.slice(0, 7).forEach((t) => assert.notEqual(t.style, 'patient'));
    assert.deepEqual(all.at(-1), { style: 'defensive', lean: 1 });
    assert.deepEqual(temper(me, 5, seed), all[5]);
    all.forEach((t) => seen.add(`${t.style} ${t.lean}`));
  }
  assert.equal(seen.size, 9, [...seen].join());
  const b = box(), j = new Journey(b);
  j.begin(2, 777);
  assert.deepEqual(new Journey(b).trial, j.trial);
});
