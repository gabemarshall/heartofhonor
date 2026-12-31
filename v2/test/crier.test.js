// The introduction before the first round: src/crier.js, and what the rules allow while it lasts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Duel, TUNE } from '../src/combat.js';
import { PLACES } from '../src/realms/map.js';
import { Crier, DONE, EITHER, KINGS, KNIGHT, LORD, MORE, RECORD, bearing, calls, lasting, names, record } from '../src/crier.js';
import { Rollback, encode, hashState, save } from '../src/online/rollback.js';
import { Replay, makeFight } from '../src/saved.js';
import { Company, speaks } from '../src/following.js';
import { BACK, FORFEIT, FREED, GREEDY, OFFER, OWED, OWING, STAKES, TALK, TERMS, put, stakeOf } from '../src/wager.js';

const called = () => new Duel({ wounds: true, heralded: true });
const EVERYTHING = (i) => ({ left: i % 40 < 20, right: i % 40 >= 20, upHeld: i > 60, up: i === 50, dodge: i % 31 === 0, sprint: i % 37 === 0 ? 1 : 0, attack: i % 45 === 3 ? 1 : 0 });

test('while they are announced nobody can move, dodge or throw, but they may stab at the air and shout', () => {
  const d = called(), from = d.fighters.map((f) => f.x), seen = [];
  for (let i = 0; d.phase === 'ready'; i++) {
    seen.push(...d.step(EVERYTHING(i), { cry: i === 5, left: true }).map((e) => `${e.type}${e.who ?? ''}`));
    assert.deepEqual(d.fighters.map((f) => f.x), from);
    assert.ok(i < 400);
  }
  for (const e of ['strike0', 'cry1', 'heard1', 'fight']) assert.ok(seen.includes(e), e);
  for (const e of ['dodge0', 'sprint0', 'throwing0', 'throw0', 'wound1', 'hit1']) assert.ok(!seen.includes(e), e);
  assert.equal(d.t, 0);
  assert.ok(d.fighters.every((f) => f.armed && f.state !== 'dead'));
});

test('it is only before the first round, and only for fights that are announced', () => {
  const wait = (d) => { let n = 0; while (d.phase === 'ready') { d.step(); n++; } return n; };
  assert.equal(wait(new Duel({ wounds: true })), TUNE.readyTicks);
  const d = called();
  assert.equal(wait(d), TUNE.heraldTicks);
  d.nextRound();
  assert.ok(!d.calling);
  assert.equal(wait(d), TUNE.readyTicks);
  const plain = new Duel({ wounds: true });
  for (let i = 0; i < 60; i++) assert.deepEqual(plain.step({ attack: 1, cry: true }), []);
});

test('it is the same from either side, and on both machines whatever the connection does', () => {
  const [a, b] = [called(), called()], turn = (n) => ({ ...n, left: n.right, right: n.left });
  for (let i = 0; i < 500; i++) { const one = { attack: i % 60 === 9 ? 1 : 0, cry: i === 120, right: i > 230 }, two = { up: i === 30, attack: i === 170 ? 1 : 0 }; a.step(one, two); b.step(turn(two), turn(one)); }
  assert.deepEqual(a.fighters.map((f) => [f.state, f.t, f.bpm, f.guard]), b.fighters.map((f) => [f.state, f.t, f.bpm, f.guard]).reverse());

  const ends = [new Rollback(called(), 0), new Rollback(called(), 1)], late = [[], []], press = [(i) => ({ attack: i % 50 === 7 ? 1 : 0, cry: i === 90 }), (i) => ({ cry: i === 3, attack: i % 71 === 11 ? 1 : 0 })];
  for (let i = 0; i < 320; i++) {
    ends.forEach((s, k) => { if (s.canAdvance) { const at = s.local.length; s.advance(press[k](i)); late[1 - k].push([i + 6, at, s.local.slice(at)]); } });
    ends.forEach((s, k) => { while (late[k][0]?.[0] <= i) { const [, at, v] = late[k].shift(); s.receive(at, v); } s.settle(); });
  }
  ends.forEach((s, k) => { late[k].forEach(([, at, v]) => s.receive(at, v)); s.settle(); });
  assert.equal(ends[0].tick, ends[1].tick);
  assert.equal(hashState(save(ends[0].duel)), hashState(save(ends[1].duel)));
  assert.ok(ends[0].stats.rollbacks > 0);
});

test('a saved fight plays its introduction again, and one from before there were any is as it was', () => {
  for (const heralded of [true, false]) {
    const d = new Duel({ wounds: true, heralded }), tape = [[], []];
    for (let i = 0; d.phase !== 'match' && i < 9000; i++) {
      const a = { right: d.gap > 60, up: d.phase === 'fight' && d.fighters[0].guard < 2 && i % 20 === 0, attack: d.fighters[0].guard === 2 && i % 40 === 0 ? 1 : 0 };
      tape[0].push(encode(a)); tape[1].push(0);
      d.step({ left: false, right: a.right, up: a.up, down: false, dodge: false, cry: false, upHeld: false, attack: a.attack, sprint: 0 });
    }
    assert.equal(d.phase, 'match');
    const fight = makeFight(Duel, tape, { heralded, rules: 'x' });
    assert.deepEqual([fight.who, fight.wins, fight.heralded], [d.winner, d.fighters.map((f) => f.wins), heralded]);
    if (!heralded) delete fight.heralded;
    const again = new Replay(fight, Duel, 0);
    for (let ins = again.next(); ins; ins = again.next()) again.duel.step(...ins);
    assert.equal(hashState(save(again.duel)), hashState(save(d)));
  }
});

test('the marshal says each thing once, in order, even if the clock steps back', () => {
  const d = called(), did = [], c = new Crier((what, line, side) => did.push(side === undefined ? what : `${what}${side}`));
  c.ready(d, ['a', 'b']);
  for (const t of [1, 13, 15, 12, 16, 103, 105, 101, 106, DONE - 1, DONE + 1, DONE - 2, DONE + 3]) { d.t = t; c.tick(d); }
  assert.deepEqual(did, ['come', 'call0', 'call1', 'go']);
});

test('he says where the knight is from, nearly always, and how he says it follows from their run', () => {
  const lord = { name: 'Teal', home: 'Tidewatch' }, all = [];
  const at = (more) => Array.from({ length: 200 }, (_, i) => calls({ name: 'Black', home: 'Gravenmoor', step: 3, word: 0, ...more }, { ...lord, ...more.lord }, () => (i * 0.137) % 1)[0]);
  const from = (kind) => (s) => KNIGHT[kind].some((l) => s === l.replace('@', 'Black').replace('~', 'Gravenmoor').replace('^', 'west'));
  for (const [more, kind] of [[{ step: 0 }, 'unknown'], [{ step: 0, crowned: true }, 'met'], [{ word: -0.4 }, 'hated'], [{}, 'known'], [{ step: 6 }, 'far'], [{ step: 2, way: 'west', near: true }, 'near'], [{ step: 1, way: 'west', near: false }, 'away'], [{ step: 1, way: 'west', near: true, word: -0.4 }, 'hated'], [{ again: true, word: 0.4 }, 'again'], [{ lord: { king: true } }, 'last']]) {
    const said = at(more);
    all.push(...said);
    said.forEach((s, i) => { assert.ok(from(kind)(s), `${kind}: ${s}`); assert.notEqual(s, said[i - 1]); });
    assert.equal(new Set(said).size, KNIGHT[kind].length);
  }
  assert.ok(at({ word: 0.4 }).some(from('loved')) && at({ word: 0.4 }).every((s) => from('loved')(s) || from('known')(s)));
  assert.ok(all.filter((s) => s.includes('Gravenmoor')).length > all.length * 0.85);
});

test('now and then he has their record, once there is one, and takes longer over it', () => {
  assert.deepEqual([[3, 2], [3, 0], [1, 1], [12, 7]].map(record), ['3 wins and 2 losses', '3 wins and not one loss', '1 win and 1 loss', '12 wins and 7 losses']);
  const at = (more) => Array.from({ length: 400 }, (_, i) => calls({ name: 'Black', home: 'Gravenmoor', step: 1, word: 0, way: 'west', near: true, tally: [3, 2], ...more }, { name: 'Blue', home: 'Lakemere' }, () => Math.abs(Math.sin(i * 12.9 + i * i)) % 1)[0]);
  const told = at({}).filter((l) => l.includes('\n'));
  assert.ok(told.length > 80 && told.length < 240, `${told.length}`);
  for (const l of told) { assert.ok(l.includes('3 wins and 2 losses')); assert.match(l, /,\n[a-zG]|\.\n[A-Z]/); }
  for (const more of [{ step: 0 }, { tally: [0, 0] }, { again: true }]) assert.ok(at(more).every((l) => !l.includes('\n')));
  assert.deepEqual([lasting(['a']), lasting(['a\nb'])], [TUNE.heraldTicks, TUNE.heraldTicks + MORE]);
  const d = new Duel({ wounds: true, heralded: lasting(['a\nb']) }), did = [], c = new Crier((what) => did.push([what, d.t]));
  c.ready(d, ['a\nb', 'c']);
  while (d.phase === 'ready') { d.step(); c.tick(d); }
  assert.deepEqual(did.map(([what]) => what), ['come', 'call', 'call', 'go']);
  assert.ok(did[2][1] - did[1][1] > 220 && did[3][1] < d.heralded);
});

test('whoever fights a match again has wagered something for it, and he says what', () => {
  const lines = Array.from({ length: 60 }, (_, i) => calls({ name: 'Black', home: 'Gravenmoor', step: 3, word: 0, again: true, stake: 'manor' }, { name: 'Blue', home: 'Lakemere' }, () => (i * 0.137) % 1)[0].split('\n'));
  assert.ok(lines.every((l) => l.length === 2 && l[1].includes('manor')));
  assert.equal(new Set(lines.map((l) => l[1])).size, TERMS.length);
  assert.equal(new Set(Array.from({ length: 200 }, (_, seed) => stakeOf(seed))).size, STAKES.length);
  assert.equal(stakeOf(77), stakeOf(77));
  const c = Object.assign(new Company({ seed: 6, step: 4, key: 'pink' }), { stake: 'manor' }), hear = () => { const all = []; for (let i = 0; i < 300; i++) all.push(speaks(c.here[i % c.here.length], c, (k) => k, () => (i * 0.377) % 1)); return all.join('|'); };
  assert.ok(!hear().includes('manor'), 'nobody speaks of it before there is one');
  c.forgive();
  assert.ok(hear().includes('manor') && !hear().includes('$'));
});

test('until it is won back he says so, and the street talks of it, and once more when it is', () => {
  const lines = Array.from({ length: 60 }, (_, i) => calls({ name: 'Black', home: 'Gravenmoor', step: 3, word: 0, owing: true, tally: [9, 4], stake: 'manor' }, { name: 'Blue', home: 'Lakemere' }, () => (i * 0.137) % 1)[0].split('\n'));
  assert.ok(lines.every((l) => l.length === 2));
  assert.deepEqual(new Set(lines.map((l) => l[1])), new Set(OWED.map((l) => put(l, 'manor'))));
  for (const [pledge, said] of [['owing', OWING], ['freed', FREED]]) {
    const c = Object.assign(new Company({ seed: 6, step: 4, key: 'pink' }), { stake: 'manor', pledge }), all = [];
    for (let i = 0; i < 300; i++) all.push(speaks(c.here[i % c.here.length], c, (k) => k, () => (i * 0.377) % 1));
    assert.ok(all.some((l) => said.map((s) => put(s, 'manor')).includes(l)), pledge);
  }
});

test('he points the right way home, and calls only neighbours neighbours', () => {
  const at = (here, home) => bearing(PLACES[here], PLACES[home]);
  assert.deepEqual(at('gold', 'orange'), { way: 'west', near: true });
  assert.deepEqual(at('orange', 'gold'), { way: 'east', near: true });
  assert.deepEqual(at('blue', 'green'), { way: 'north', near: true });
  assert.deepEqual(at('green', 'blue'), { way: 'south', near: true });
  assert.deepEqual(at('green', 'red'), { way: 'east', near: false });
  const back = { west: 'east', east: 'west', north: 'south', south: 'north' };
  for (const a of Object.keys(PLACES)) for (const b of Object.keys(PLACES)) if (a !== b) { assert.equal(back[at(a, b).way], at(b, a).way); assert.equal(at(a, b).near, at(b, a).near); }
});

test('two people online are called the same way on both machines', () => {
  assert.deepEqual(names(['Sir Joe', 'Sir Gabe'], ['Cinderfell', 'Lakemere'], 2), names(['Sir Joe', 'Sir Gabe'], ['Cinderfell', 'Lakemere'], 2));
  assert.ok(new Set(Array.from({ length: 30 }, (_, n) => names(['Sir Joe', 'Sir Gabe'], ['Cinderfell', 'Lakemere'], n).join())).size > 6);
});

test('every line can be written in the game font, and fits across the screen', () => {
  const font = readFileSync(new URL('../public/assets/font.xml', import.meta.url), 'utf8');
  const wide = new Map([...font.matchAll(/char id="(\d+)"[^>]*xadvance="(\d+)"/g)].map((m) => [String.fromCharCode(m[1]), Number(m[2])])), size = Number(font.match(/size="-?(\d+)"/)[1]);
  const wager = [...TERMS, ...TALK, ...OWED, ...OWING, ...BACK, ...FREED, ...GREEDY, ...OFFER, `At Harrowfield, 11 of 11, ${FORFEIT}`].map((l) => put(l, 'family sword'));
  const all = [...wager, ...Object.values(KNIGHT).flat(), ...LORD, ...KINGS].map((l) => l.replace('@', 'Orange').replace('~', 'Harrowfield').replace('^', 'north')).concat(RECORD.flat().map((l) => l.replace('#', record([33, 12]))), EITHER.flat().map((l) => l.replace('@', 'Sir Wwwwwwwwww').replace('~', 'Harrowfield')));
  for (const line of all) { assert.ok([...line].every((c) => wide.has(c)), line); const w = [...line].reduce((n, c) => n + wide.get(c), 0) * 8 / size; assert.ok(w < 312, `${line} ${w}`); }
});
