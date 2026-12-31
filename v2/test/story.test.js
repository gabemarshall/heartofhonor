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
  for (let i = 0; i < LADDER.length - 1; i++) assert.equal(a.won(), null);
  assert.equal(new Journey(b).trial.key, 'king');
  assert.deepEqual(a.won(), { perfect: true });
  const after = new Journey(b);
  assert.deepEqual([after.me, after.step, after.crowned, after.perfect, after.best, after.under], [3, 0, true, true, LADDER.length, false]);
  for (const junk of ['{', '{"me":99,"step":-4}', 'null', '{"step":11}', '{"fight":{"wins":[9,"x"],"round":1}}', '{"fight":7}']) { const c = box(); c.setItem('heart-of-honor-story', junk); const j = new Journey(c); assert.equal(j.step, 0); assert.equal(j.fight, null); }
});

test('losing once is forgiven, losing the same match twice ends the run, and the furthest is remembered', () => {
  const b = box(), j = new Journey(b);
  j.begin(0);
  for (let i = 0; i < 4; i++) j.won();
  const { key } = j.trial;
  assert.equal(j.lost(), null);
  assert.equal(new Journey(b).trial.key, key, 'the same fight again');
  assert.deepEqual(j.lost(), { key, step: 4, best: 4, fresh: true });
  assert.deepEqual([j.step, j.spared, j.under, j.best], [0, false, false, 4]);
  j.won(); j.lost();
  assert.deepEqual([j.lost().fresh, j.best], [false, 4]);
});

test('a crown taken after mercy is not a perfect one', () => {
  const j = new Journey(box());
  j.begin(0); j.lost();
  let end; for (let i = 0; i < LADDER.length; i++) end = j.won();
  assert.deepEqual(end, { perfect: false });
  assert.deepEqual([j.crowned, j.perfect, j.spared], [true, false, false]);
});

test('what was wagered is won back by the match after the one it was wagered on, and may be wagered again', () => {
  const b = box(), j = new Journey(b), again = () => new Journey(b).pledge;
  j.begin(0); j.won();
  assert.equal(again(), null);
  for (let i = 0; i < 3; i++) {
    assert.equal(j.lost(), null);
    assert.equal(again(), 'again');
    j.won();
    assert.deepEqual([again(), j.spared], ['owing', true]);
    j.won();
    assert.deepEqual([again(), j.spared], ['freed', false]);
  }
  j.won();
  assert.equal(again(), null, 'and it is old news a realm later');
  j.lost(); j.won();
  assert.ok(j.lost(), 'but losing before it is theirs again is the end');
  assert.deepEqual([j.pledge, j.beaten, j.spared, j.freed], [null, false, false, 0]);
});

test('a crown is not perfect after a loss, even if what was wagered was won back', () => {
  const b = box(), j = new Journey(b);
  j.begin(0); j.lost();
  for (let i = 0; i < 4; i++) j.won();
  const k = new Journey(b);
  assert.equal(k.spared, false);
  let end; while (!end) end = k.won();
  assert.deepEqual([end, k.perfect], [{ perfect: false }, false]);
});

test('a run kept from before it could be won back needs one win for it', () => {
  const b = box();
  b.setItem('heart-of-honor-story', JSON.stringify({ me: 1, step: 5, seed: 9, spared: true }));
  const j = new Journey(b);
  assert.deepEqual([j.pledge, j.beaten], ['owing', true]);
  j.won();
  assert.equal(j.spared, false);
});

test('the rounds of every match that is over are on their record, won or lost, until the run is', () => {
  const b = box(), j = new Journey(b);
  j.begin(0);
  j.score([3, 2], 5, false); j.won();
  assert.deepEqual(j.tally, [3, 2]);
  j.score([1, 3], 4, false); j.lost();
  assert.deepEqual(new Journey(b).tally, [4, 5]);
  j.score([2, 0], 3, false);
  assert.deepEqual(new Journey(b).tally, [4, 5], 'not before it is over');
  j.score([3, 0], 3, false); j.won();
  assert.deepEqual(j.tally, [7, 5]);
  j.begin(1);
  assert.deepEqual(new Journey(b).tally, [0, 0]);
});

test('closing the game in a round loses the round, and between rounds loses nothing', () => {
  const b = box(), at = (...score) => { const j = new Journey(b); j.begin(0); j.won(); j.score(...score); return new Journey(b); };
  assert.deepEqual(at([2, 1], 4, true).fight, { wins: [2, 2], round: 5, live: false });
  assert.deepEqual(new Journey(b).fight.wins, [2, 2], 'and only once');
  assert.deepEqual(at([2, 1], 3, false).fight.wins, [2, 1]);
  const beaten = at([0, 2], 3, true);
  assert.deepEqual([beaten.spared, beaten.step, beaten.fight], [true, 1, null]);
  assert.deepEqual([at([3, 0], 3, false).step], [2], 'a fight that was won stays won');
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
