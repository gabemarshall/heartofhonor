import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Duel } from '../src/combat.js';
import { STYLES, makeBot } from '../src/bots.js';
import { Rollback, decode, encode, hashState, save } from '../src/online/rollback.js';
import { MOST, Replay, Shelf, bundle, makeFight, outcome, pack, unpack } from '../src/saved.js';

const src = (name) => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
const RULES = { id: 'now', code: bundle(src('combat.js'), src('trig.js')) };
/** What duelFrom does, without a browser. */
const load = async (code) => (await import(`data:text/javascript,${encodeURIComponent(code)}`)).Duel;

/** A whole match between two bots: the buttons, and how it stood after every tick. */
function match(k) {
  const styles = Object.keys(STYLES), duel = new Duel({ wounds: true }), tape = [[], []], states = [];
  const bots = [0, 1].map((side) => makeBot(side, k + side * 50, styles[(k + side) % 4]));
  while (duel.phase !== 'match') {
    const now = duel.phase === 'fight' ? bots.map((b) => encode(b(duel))) : [0, 0];
    now.forEach((n, i) => tape[i].push(n));
    duel.step(...now.map(decode));
    states.push(hashState(save(duel)));
  }
  return { duel, tape, states };
}
const about = { rules: 'now', names: ['Sir Gabe', 'Sir Will'], worn: [0, 1], watching: [2, null] };
/** Stands in for localStorage, with room for so many letters. */
const box = (room = Infinity) => {
  const m = new Map();
  return { m, getItem: (k) => m.get(k) ?? null, removeItem: (k) => m.delete(k),
    setItem(k, v) { if ([...m].reduce((n, [j, w]) => n + (j === k ? 0 : w.length), v.length) > room) throw new Error('full'); m.set(k, v); } };
};

test('a saved fight is small, and plays out exactly as it did, tick by tick', () => {
  let longest = 0;
  for (let k = 1; k <= 12; k++) {
    const { duel, tape, states } = match(k);
    const fight = JSON.parse(JSON.stringify(makeFight(Duel, tape, about)));
    assert.deepEqual(unpack(fight.buttons), tape);
    assert.deepEqual([fight.who, fight.wins, fight.ticks], [duel.winner, duel.fighters.map((f) => f.wins), tape[0].length]);
    const again = new Replay(fight, Duel, 60);
    let t = 0;
    for (let ins = again.next(); ins; ins = again.next(), t++) {
      again.duel.step(...ins);
      if (t < states.length) assert.equal(hashState(save(again.duel)), states[t], `match ${k}, tick ${t}`);
    }
    assert.equal(t, states.length + 60, 'and stays a little for the ending');
    longest = Math.max(longest, JSON.stringify(fight).length);
  }
  assert.ok(longest < 30000, `${longest} letters`);
});

test('an odd tape packs and unpacks', () => {
  for (const tape of [[[], []], [[0], [2047]], [[5, 5, 5], [1, 1, 2]], [Array(5000).fill(3), Array(5000).fill(0)]]) assert.deepEqual(unpack(pack(tape)), tape);
  assert.deepEqual(unpack(pack([[1, 2, 3], [4, 5]])), [[1, 2], [4, 5]], 'only what both sides have');
});

test('buttons from an online fight make the same fight, from either seat, and what comes after the end is left off', () => {
  const { tape } = match(3);
  const fights = [0, 1].map((side) => {
    const s = new Rollback(new Duel({ wounds: true }), side);
    s.local = [...tape[side], 0, 0, 0]; s.remote = [...tape[1 - side], 64];
    const both = [s.local, s.remote];
    if (s.side === 1) both.reverse();
    return makeFight(Duel, both, { ...about, when: 1 });
  });
  assert.deepEqual(fights[0], fights[1]);
  assert.equal(fights[0].ticks, tape[0].length);
  assert.equal(makeFight(Duel, tape.map((s) => s.slice(0, 500)), about), null, 'half a match is not a fight');
});

test('a fight still plays after the rules have changed, by the rules it was fought with', async () => {
  const { tape } = match(3), store = box();
  const fight = makeFight(Duel, tape, about);
  assert.ok(new Shelf(RULES, store).add(fight));
  // A later version, in which a thrust reaches further.
  const later = new Shelf({ id: 'later', code: RULES.code.replace(/strikeReach: \d+/, 'strikeReach: 60') }, store);
  const Later = await load(later.current.code), Then = await later.duelFor(fight, Later, load);
  assert.notEqual(Then, Later);
  const end = ({ who, wins, ticks }) => ({ who, wins, ticks });
  assert.deepEqual(outcome(Then, unpack(fight.buttons), true), end(fight));
  assert.notDeepEqual(outcome(Later, unpack(fight.buttons), true), end(fight), 'the new rules would get it wrong');
  assert.equal(await new Shelf({ id: 'now' }, store).duelFor(fight, Duel, load), Duel);
  store.removeItem('heart-of-honor-rules-now');
  assert.equal(await later.duelFor(fight, Later, async (code) => (code ? load(code) : null)), null);
});

test('the shelf keeps the newest first, forgets rules nobody needs, and never loses a fight for want of room', () => {
  const store = box(), shelf = new Shelf(RULES, store), fight = (when, rules = 'now') => ({ when, rules, buttons: 'x' });
  assert.deepEqual(shelf.all(), []);
  assert.ok(shelf.add(fight(1)) && shelf.add(fight(2)) && shelf.add(fight(3, 'other')));
  assert.deepEqual(shelf.all().map((f) => f.when), [3, 2, 1]);
  shelf.remove(3); shelf.remove(99);
  assert.deepEqual([...store.m.keys()].sort(), ['heart-of-honor-fights', 'heart-of-honor-rules-now']);
  shelf.remove(1);
  assert.ok(store.m.has('heart-of-honor-rules-now'), 'still needed');
  shelf.remove(2);
  assert.ok(!store.m.has('heart-of-honor-rules-now'));

  const small = box(RULES.code.length + 200), tight = new Shelf(RULES, small);
  assert.ok(tight.add(fight(1)));
  assert.equal(tight.add({ ...fight(2), buttons: 'x'.repeat(500) }), false);
  assert.deepEqual(tight.all().map((f) => f.when), [1]);
  const none = new Shelf(RULES, box(10));
  assert.equal(none.add(fight(1)), false);
  assert.equal(none.box.m.size, 0, 'no rules left behind');
  for (let i = 0; i < MOST + 5; i++) shelf.add(fight(i));
  assert.equal(shelf.all().length, MOST);
  const blocked = new Shelf(RULES, { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } });
  assert.deepEqual([blocked.all(), blocked.add(fight(1))], [[], false]);
});
