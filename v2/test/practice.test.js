// The practice yard, and the walk in that ends it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ARENA, Duel, TUNE } from '../src/combat.js';
import { Practice } from '../src/practice.js';
import { ARRIVE, Arrival } from '../src/online/arrival.js';

const run = (yard, n, input = () => ({})) => {
  const out = [];
  for (let i = 0; i < n; i++) out.push(...yard.drill(input(i)).map((e) => ({ ...e, i })));
  return out;
};
const close = (side) => {
  const yard = new Practice(side);
  yard.fighters[side].x = yard.dummy.x + yard.dummy.dir * 52;
  return yard;
};

test('a thrust sheds straw at the height it was made, from either side, and only once', () => {
  for (const side of [0, 1]) for (const [guard, press] of [[0, { down: true }], [1, {}], [2, { up: true }]]) {
    const yard = close(side);
    const straw = run(yard, 90, (i) => (i === 0 ? press : { attack: i === 2 })).filter((e) => e.type === 'straw');
    assert.deepEqual(straw.map((e) => [e.who, e.height]), [[1 - side, guard]]);
    assert.equal(yard.dummy.state, 'guard');
  }
});

test('from too far off there is no straw', () => {
  assert.ok(!run(new Practice(0), 90, (i) => ({ attack: i === 2 })).some((e) => e.type === 'straw'));
});

test('a lunge lands from the same places as in a fight, and is known for one', () => {
  for (const gap of [90, 104, 112, 120, 128, 136, 160]) {
    const yard = new Practice(0), duel = new Duel({ wounds: true });
    duel.setPhase('fight');
    for (const d of [yard, duel]) d.fighters[0].x = d.fighters[1].x - gap;
    duel.fighters[1].armed = false;
    const press = (i) => ({ sprint: i === 0 ? 1 : 0, attack: i === 15 });
    const straw = run(yard, 90, press).find((e) => e.type === 'straw');
    const hit = Array.from({ length: 90 }, (_, i) => duel.step(press(i))).flat().find((e) => e.type === 'wound' || e.type === 'hit');
    assert.equal(!!straw, !!hit, `gap ${gap}`);
    if (straw) assert.ok(straw.surge);
  }
});

test('whatever is pressed, for as long as anyone likes, nobody is hurt, it never ends, and no spear is lost for good', () => {
  for (const side of [0, 1]) {
    const yard = new Practice(side), me = yard.fighters[side], seen = new Set();
    let seed = 7 + side, without = 0, held = {};
    const rnd = () => (seed = (seed * 16807) % 0x7fffffff) / 0x7fffffff;
    for (let i = 0; i < 60000; i++) {
      if (i % 30 === 0) held = { left: rnd() < 0.4, right: rnd() < 0.4, upHeld: rnd() < 0.3 };
      let press = { ...held, up: rnd() < 0.05, down: rnd() < 0.05, attack: rnd() < 0.05, dodge: rnd() < 0.01, cry: rnd() < 0.005, sprint: rnd() < 0.01 ? (rnd() < 0.5 ? 1 : -1) : 0 };
      const lying = yard.spears.find((s) => s.state === 'stuck' || s.state === 'flat');
      if (lying) press = { right: lying.at > me.x, left: lying.at < me.x }; // go and get it
      yard.drill(press).forEach((e) => seen.add(e.type));
      without = me.armed ? 0 : without + 1;
      assert.ok(without < 900, `no spear since ${without} ticks at ${i}`);
      assert.ok(me.body + me.legs === 0 && yard.phase === 'fight' && !yard.pelts.length && me.state !== 'dead');
      assert.ok(yard.dummy.x === new Duel().fighters[1 - side].x && !yard.dummy.armed);
      assert.ok(me.x >= ARENA.left && me.x <= ARENA.right);
    }
    for (const type of ['straw', 'throw', 'return', 'pickup', 'dodge']) assert.ok(seen.has(type), type);
  }
});

test('the crowd at practice cheers every battle cry', () => {
  const heard = run(new Practice(1), 1500, (i) => ({ cry: i % 300 === 0 })).filter((e) => e.type === 'heard');
  assert.deepEqual(heard.map((e) => e.how), Array(5).fill('cheer'));
});

test('straight up comes straight down, and it only hurts their pride', () => {
  const yard = new Practice(0);
  const events = run(yard, 400, (i) => ({ up: i === 0, upHeld: i < 200, attack: i === TUNE.throwHold + TUNE.throwStart + TUNE.throwSwing / 2 }));
  assert.ok(events.some((e) => e.type === 'bonk'), events.map((e) => e.type).join());
  assert.ok(yard.phase === 'fight' && yard.winner === null);
});

test('the walk in takes the same time for everybody and ends exactly where the fight begins', () => {
  const marks = new Duel().fighters.map((f) => f.x);
  for (const side of [0, 1]) for (const from of [null, marks[side], marks[side] + 60, marks[side] - 180]) {
    const a = new Arrival(side, from), newcomer = from === null ? side : 1 - side;
    assert.ok(Math.abs(a.duel.fighters[newcomer].x - marks[newcomer]) > 100, 'they come from outside');
    if (from !== null) assert.equal(a.duel.fighters[side].x, from);
    let n = 0;
    while (!a.done) { a.step(); n++; }
    assert.equal(n, ARRIVE);
    a.duel.fighters.forEach((f, i) => assert.equal(f.x, marks[i]));
  }
});

test('a helmet thrown at the dummy is handed back, so that it can be tried again', () => {
  const y = new Practice(0), me = y.fighters[0], seen = [];
  me.armed = false;
  me.x = y.dummy.x - 70;
  let thrown = 0;
  for (let i = 0; i < 900; i++) {
    const now = y.drill(me.state === 'heft' && me.t >= TUNE.helmetReady ? { upHeld: true, attack: 1 } : { upHeld: i % 40 > 3 || me.state === 'heft' });
    thrown += now.filter((e) => e.type === 'lob').length;
    seen.push(...now.map((e) => e.type));
  }
  assert.ok(thrown >= 2, `${thrown} throws`);
  assert.ok(seen.includes('straw') && seen.includes('return'));
  assert.ok(!seen.includes('clonk') && y.dummy.state !== 'stunned');
});
