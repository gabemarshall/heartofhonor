// The first time they meet the old master, on the road: src/meeting.js, and when: src/story.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Meeting } from '../src/meeting.js';
import { WORDS } from '../src/lesson.js';
import { atLevel, makeBot } from '../src/bots.js';
import { Journey, cartAfter, masterAfter } from '../src/story.js';

const lucky = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const box = () => { const kept = {}; return { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } }; };

/** All of it, with `play` for hands: what was said, how it went and how long it took. */
const meet = (play, seed, why = 'road', talk = {}) => {
  const l = new Meeting(why, lucky(seed)), said = [], heard = [];
  let end = null, i = 0;
  for (; !end && i < 5000; i++) for (const e of l.step(l.fighting ? play(l, i) : talk)) {
    if (e.type === 'master') { assert.ok(WORDS[e.what], e.what); said.push(e.what); }
    if (e.type === 'pupil') { assert.ok(WORDS[e.what], e.what); heard.push(e.what); }
    if (e.type === 'met') end = e;
    assert.ok(!['hit', 'wound', 'glance', 'over', 'bind'].includes(e.type), e.type);
  }
  assert.ok(end, 'it always ends');
  return { l, said, heard, end, i };
};
const knight = (level, seed) => makeBot(0, seed, 'balanced', { ...atLevel('balanced', level), throws: 0 });

test('nobody new to it touches him, it is over in no time, and it always ends in the same offer', () => {
  let touched = 0, down = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const { l, said, i } = meet(knight(1, seed), seed * 991);
    touched += l.touches > 0;
    down += said.includes('meet_down');
    assert.ok(l.clock <= 960 && i < 65 * 60, `${i}`);
    assert.deepEqual(said.slice(l.touches || !said.includes('meet_down') ? -4 : -5), ['up', 'king', 'beaten', 'come', 'goat'].slice(l.touches || !said.includes('meet_down') ? 1 : 0).map((w) => `meet_${w}`));
    assert.ok(!(l.pupil.floored >= 0), 'and they are on their feet again');
  }
  assert.ok(touched <= 12 && down >= 54, `${touched} ${down}`);
});

test('nor whoever stands there, runs away or only hammers', () => {
  for (const [name, play] of Object.entries({ stands: () => ({}), runs: () => ({ left: true }), hammers: (l, i) => ({ right: true, attack: i % 8 ? 0 : 1 }), charges: (l, i) => ({ sprint: i % 90 ? 0 : 1, attack: i % 90 === 20 ? 1 : 0 }) })) {
    for (let seed = 1; seed <= 10; seed++) assert.equal(meet(play, seed * 77).l.touches, 0, name);
  }
});

test('if he is touched he says so, and the rest is the same', () => {
  let n = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const { l, said, end, heard } = meet(knight(3.6, seed), seed * 991);
    assert.equal(end.touched, l.touches > 0);
    assert.equal(said.includes('meet_touched'), l.touches > 0);
    assert.equal(said.at(-1), 'meet_goat');
    assert.ok(heard.includes('meet_k_teach'));
    n += l.touches > 0;
  }
  assert.ok(n > 5);
});

test('whoever has lost is told that he knows', () => {
  assert.equal(meet(() => ({}), 5, 'loss').said[1], 'meet_lost');
  assert.equal(meet(() => ({}), 5).said[1], 'meet_hail');
});

test('they come walking up while his back is turned, and nothing they press matters until he wants to see it', () => {
  const l = new Meeting('road', lucky(9)), x = l.pupil.x, far = l.master.x;
  let turned = null, i = 0;
  for (; l.opening && i < 2000; i++) {
    for (const e of l.step({ left: true, up: true })) if (e.type === 'noticed') turned = i;
    assert.equal(l.pupil.state, 'guard');
    if (l.master.turned) assert.equal(l.master.x, far, 'he has not seen them');
  }
  assert.ok(l.pupil.x > x + 250 && turned > 400 && !l.master.turned, `${l.pupil.x} ${turned}`);
  assert.ok(i > 22 * 60 && i < 34 * 60, `${i}`);
  assert.ok(l.gap < 64, 'and he has come up to them by then');
});

test('a tap or a thrust skips to the fight, and afterwards to the end, but not one meant for something else', () => {
  for (const press of ['attack', 'tap']) for (const at of [60, 300, 900, 1500]) {
    const l = new Meeting('road', lucky(3)), seen = [];
    const go = (n, input = {}) => { for (let i = 0; i < n; i++) seen.push(...l.step(input).map((e) => e.type)); }, hit = () => { if (press === 'tap') l.skip(); go(1, press === 'tap' ? {} : { attack: 1 }); };
    go(5); hit();
    assert.ok(l.opening, 'the press that brought them here');
    go(at, { right: true, up: true });
    assert.ok(l.opening && l.watched, 'walking is not skipping');
    hit();
    assert.ok(l.fighting && !l.watched && seen.includes('skipped') && seen.at(-1) === 'begun');
    assert.ok(Math.abs(l.gap - 57) < 2 && !l.pupil.easy && !l.master.easy && !l.master.turned);
    for (let i = 0; !l.act2; i++) { assert.ok(l.fighting && !l.watched); l.skip(); assert.ok(!l.hasty, 'a tap in the fight is nothing'); go(1); }
    assert.ok(l.clock > 300 && seen.filter((t) => t === 'skipped').length === 1, 'and the fight is fought');
    go(60, { attack: 1 });
    assert.ok(l.watched && !l.over, 'they were only thrusting still');
    go(100); hit();
    assert.ok(l.over && seen.at(-1) === 'met' && !(l.pupil.floored >= 0));
    l.skip(); go(30, { attack: 1 });
    assert.equal(seen.filter((t) => t === 'met').length, 1);
  }
});

test('they meet him once a run: after the first match they lose, or else a realm or two after the cart', () => {
  for (let seed = 0; seed < 300; seed++) {
    const after = masterAfter(seed) - cartAfter(seed);
    assert.ok(after === 1 || after === 2);
    const b = box(), j = new Journey(b), met = [];
    j.begin(0, seed);
    for (let step = 0; step < 11; step++) {
      for (let k = 0; j.outing && k < 3; k++) { met.push(`${j.outing}${j.step}`); assert.equal(new Journey(b).outing, j.outing); if (j.outing === 'cart') j.passed(); else j.meet(); }
      j.won();
    }
    assert.deepEqual(met, [`cart${cartAfter(seed)}`, `master${masterAfter(seed)}`]);
    j.begin(0, seed + 1);
    j.lost();
    assert.ok(new Journey(b).met && !new Journey(b).friend, 'he is in practice for good, and on the map for as long as the run');
    assert.equal(j.outing, 'master', 'and in the next run again');
    j.meet();
    assert.equal(new Journey(b).outing, null);
    j.lost();
    assert.deepEqual([new Journey(b).met, new Journey(b).friend], [true, false]);
  }
  const j = new Journey(box());
  j.begin(2, 5);
  assert.equal(j.outing, null);
  j.score([1, 2], 4, false);
  assert.equal(j.outing, null, 'not in the middle of a match');
  j.lost();
  assert.equal(j.outing, 'master');
});

test('whoever had met him before it was once a run keeps him for the run they are on', () => {
  for (const [more, friend] of [[{ step: 5 }, true], [{ step: 0, spared: true }, true], [{ step: 0 }, false], [{ step: 5, met: false }, false], [{ step: 5, friend: false }, false]]) {
    const b = box();
    b.setItem('heart-of-honor-story', JSON.stringify({ me: 1, seed: 9, met: true, ...more }));
    assert.equal(new Journey(b).friend, friend, JSON.stringify(more));
  }
});
