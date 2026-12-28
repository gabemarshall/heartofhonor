// The people who watch the story: src/following.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AGAIN, ASKED, CARES, Company, DEEDS, LOYAL, NEWCOMERS, SINCE, SPOTS, STRANGERS, TALES, TURNED, befriend, mend, speaks, wears } from '../src/following.js';
import { Journey, road } from '../src/story.js';
import { ORDER } from '../src/realms/list.js';

/** A whole run, doing the same `deeds` in every fight. Says how many were there, and for the knight, as each began. */
const run = (deeds, seed, plenty = 0) => {
  let folk = [], word = 0;
  return road(0).map((key, step) => {
    if (step === 2) folk = befriend(folk, seed, plenty);
    const c = new Company({ seed, step, key, folk, word, last: road(0)[step - 1] ?? null }), at = { here: c.here.length, fans: c.fans.length };
    deeds.forEach((d) => c.deed(d));
    folk = c.part(true);
    word = c.word;
    return at;
  });
};
const sum = (rows, k, from = 4) => rows.slice(from).reduce((n, r) => n + r[k], 0);
const SEEDS = [1, 2, 3, 4, 5, 6];
const FINE = ['touch', 'parry', 'kill', 'touch', 'lunge', 'kill', 'grit', 'parry', 'head', 'roused', 'close'], PLAIN = ['touch', 'kill', 'touch', 'kill', 'fell', 'touch', 'kill'], CRUEL = ['touch', 'cruel', 'cruel', 'touch', 'shy', 'cruel', 'kill'];

test('playing to the crowd wins a very little, and going on with it slowly loses them', () => {
  const mean = (c) => c.here.reduce((n, p) => n + p.regard, 0) / c.here.length, c = new Company({ seed: 8, step: 4, key: 'pink', folk: befriend([], 8, 4) }), at = [mean(c)];
  for (let i = 0; i < 12; i++) { c.shout(); at.push(mean(c)); }
  assert.ok(at[2] > at[0] && at[2] - at[0] < 0.05, `${at[2] - at[0]}`);
  assert.ok(at.slice(3).every((n, i) => n < at[i + 2]), 'less and less');
  assert.ok(at[2] - at[4] < 0.03 && at[12] < at[0], 'slowly');
});

test('nobody is for a stranger at first, and what they do decides how many there are later, by degrees', () => {
  const [fine, plain, cruel] = [FINE, PLAIN, CRUEL].map((d) => SEEDS.map((s) => run(d, s, d === CRUEL ? 0 : 2)));
  for (const rows of [...fine, ...plain, ...cruel]) assert.ok(rows[0].fans <= 1);
  const [a, b, c] = [fine, plain, cruel].map((all) => all.reduce((n, r) => n + sum(r, 'fans'), 0));
  assert.ok(a > b * 1.2 && b > c * 5 && c <= 2, `${a} ${b} ${c}`);
  assert.ok(fine.reduce((n, r) => n + sum(r, 'here'), 0) > 1.6 * cruel.reduce((n, r) => n + sum(r, 'here'), 0), 'and a bad name keeps people at home');
});

test('every honest win brings more of them to the next fight, and a shameful one does not', () => {
  for (let seed = 1; seed <= 60; seed++) for (const [deeds, honest] of [[PLAIN, true], [['kill', 'kill', 'kill'], true], [CRUEL, false]]) {
    let folk = [], last = 0;
    for (const [step, key] of road(0).entries()) {
      const c = new Company({ seed, step, key, folk });
      assert.ok(honest ? step === 0 || c.came.length > last || c.came.length >= 20 : c.fans.length === 0, `${seed} ${step}: ${last} to ${c.came.length}`);
      last = c.came.length;
      deeds.forEach((d) => c.deed(d));
      assert.equal(c.honest, honest);
      folk = c.part(true);
    }
  }
  const c = new Company({ seed: 2, step: 1, key: 'blue' });
  c.deed('cruel', 2);
  c.forgive();
  assert.ok(c.honest && c.again);
  c.part(false);
  assert.equal(c.joined.length, 0, 'and nobody follows whoever lost');
});

test('whoever fights at home always has a handful of their own there, whatever happens', () => {
  for (const seed of SEEDS) for (const [step, key] of [[0, 'green'], [6, 'pink'], [10, 'king']]) {
    const c = new Company({ seed, step, key, folk: befriend([], seed, 4), word: 1 }), lords = () => c.here.filter((p) => wears(p) === 'lords').length;
    for (let i = 0; i < 6; i++) FINE.forEach((d) => c.deed(d));
    assert.ok(lords() >= (key === 'king' ? 8 : 5), `${lords()}`);
    assert.ok(c.part(true).every((p) => p.home !== key || !p.sworn));
    assert.ok(c.joined.every((p) => !p.sworn));
  }
  assert.ok(new Company({ seed: 1, step: 2, key: 'road' }).here.every((p) => wears(p) !== 'lords'));
});

test('the more gold the people on the road get back, the more of them come along', () => {
  const came = [0, 1, 2, 3, 4].map((plenty) => befriend([], 7, plenty).filter((p) => !p.away).length);
  assert.deepEqual(came, [0, 1, 2, 4, 6]);
});

test('no two people see it quite the same way, and each remembers what struck them', () => {
  const c = new Company({ seed: 4, step: 5, key: 'pink' }), before = c.here.map((p) => p.regard);
  c.deed('lunge'); c.deed('grit'); c.deed('helmet');
  const moved = c.here.map((p, i) => p.regard - before[i]);
  assert.ok(new Set(moved.map((n) => n.toFixed(4))).size > c.here.length * 0.8);
  assert.ok(c.here.every((p) => p.saw && p.saw.at === 'pink'));
  assert.ok(new Set(c.here.map((p) => p.saw.deed)).size > 1);
});

test('leaving and coming back finds the same people, and trying again finds them remembering', () => {
  const make = () => new Company({ seed: 12, step: 3, key: 'teal', word: 0.1, last: 'gold' });
  assert.deepEqual(make().record, make().record);
  assert.notDeepEqual(make().record, new Company({ seed: 13, step: 3, key: 'teal', word: 0.1, last: 'gold' }).record);
});

test('at the end everyone who ever came along is there, and there is never too much to remember', () => {
  let folk = [], word = 0;
  for (const [step, key] of road(0).entries()) {
    const c = new Company({ seed: 3, step, key, folk, word });
    assert.ok(c.people.length === SPOTS && c.here.length >= 2 && c.came.length <= 21);
    if (key === 'king') assert.equal(c.came.length, Math.min(21, folk.length));
    FINE.forEach((d) => c.deed(d));
    folk = c.part(true);
    word = c.word;
    assert.ok(folk.length <= 36 && folk.filter((p) => !p.away).length <= 20);
    assert.equal(new Set(folk.map((p) => p.id)).size, folk.length);
  }
  assert.ok(JSON.stringify(folk).length < 9000);
});

test('the journey keeps them, forgets them with the run, and is not upset by nonsense', () => {
  const kept = {}, box = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } }, j = new Journey(box);
  j.begin(0, 9);
  j.known(befriend([], 9, 4), 0.3);
  j.won();
  assert.deepEqual([new Journey(box).folk, new Journey(box).word], [j.folk, 0.3]);
  j.begin(1);
  assert.deepEqual([new Journey(box).folk, new Journey(box).word], [[], 0]);
  for (const junk of [null, 'x', [null, 1, {}], [{ id: 'a', look: 'maid', home: 'moon' }], [{ ...befriend([], 1, 1)[0], regard: 'lots' }], [{ ...befriend([], 1, 1)[0], saw: { deed: '__proto__', at: 'red' } }]]) assert.deepEqual(mend(junk), []);
  assert.equal(mend(befriend([], 1, 3)).length, 4);
});

test('people without a word to say about a place say nothing about it, and nobody repeats another', () => {
  const name = (k) => k.toUpperCase(), c = new Company({ seed: 6, step: 4, key: 'pink', folk: befriend([], 6, 4), word: 0.2, last: 'teal' }), said = [];
  let luck = 0;
  for (let i = 0; i < 400; i++) { const line = speaks(c.here[i % c.here.length], c, name, () => (luck = (luck + 0.377) % 1)); if (line) said.push(line); }
  assert.equal(new Set(said).size, said.length);
  assert.ok(said.length > 10 && said.every((l) => !l.includes('@') && !l.includes('ROAD')), said.join('|'));
  assert.ok(c.fans.length && wears(c.fans[0]) === 'theirs');
});

test('whoever has come along says since when, and is right about it', () => {
  const name = (k) => k.toUpperCase(), told = new Set();
  let folk = [], word = 0.3;
  for (const [step, key] of road(0).entries()) {
    const c = new Company({ seed: 21, step, key, folk, word });
    for (const p of c.came) for (let i = 0; i < 8; i++) {
      c.spoken.clear();
      const line = speaks(p, c, name, (() => { let n = i; return () => (n++ === i ? 0.1 : (i * 0.29) % 1); })());
      const kind = SINCE.find((l) => line && (l.includes('%') ? line.endsWith(l.slice(1)) : l.replace('@', p.home.toUpperCase()) === line));
      if (!kind) continue;
      told.add(kind);
      assert.ok(!line.includes('ROAD') && !line.includes('undefined'), line);
      if (kind.includes('%')) assert.equal(line.split(' ')[0], ['Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][step - p.step - 2]);
    }
    FINE.forEach((d) => c.deed(d));
    folk = c.part(true);
    word = c.word;
  }
  assert.ok(told.size >= 5, [...told].join('|'));
});

test('every line can be written in the game font and is short enough, and every deed has its tale', () => {
  const font = readFileSync(new URL('../public/assets/font.xml', import.meta.url), 'utf8');
  const known = new Set([...font.matchAll(/char id="(\d+)"/g)].map((m) => String.fromCharCode(m[1])));
  assert.deepEqual(Object.keys(TALES).sort(), Object.keys(DEEDS).filter((d) => d !== 'touch').sort());
  for (const d of Object.values(DEEDS)) assert.equal(d.length, CARES.length);
  for (const line of [AGAIN, ASKED, LOYAL, NEWCOMERS, SINCE.map((l) => l.replace('%', 'Three')), STRANGERS, TURNED, ...Object.values(TALES).flat()].flat().map((l) => l.replace('@', 'Harrowfield'))) assert.ok(line.length <= 40 && [...line].every((c) => known.has(c)), line);
  assert.ok(ORDER.length === 12);
});
