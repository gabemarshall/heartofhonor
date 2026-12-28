// When the marshal is called for, and when he lets them get on with it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FAREWELL, Halt } from '../src/online/halt.js';

function setup() {
  const heard = [];
  const marshal = { halt: () => heard.push('in'), resume: () => heard.push('out') };
  const scene = { marshal, say: (w) => heard.push(w), heckle: (f) => heard.push(`crowd: ${f()}`), sfx: { hold() {}, start() {} } };
  const o = { scene, kind: 'duel', over: false, lostAt: null, starved: false, gone: null, myName: 'Sir Me', missing: () => o.gone };
  const halt = new Halt(o);
  const run = (ms) => { let idle = false; for (let t = 0; t < ms; t += 20) idle = halt.update(20); return idle; };
  return { o, halt, heard, run };
}
const joe = { name: 'Sir Joe' };

test('a blip passes unremarked', () => {
  const { o, halt, heard, run } = setup();
  o.gone = joe; run(300); o.gone = null; run(300);
  o.starved = true; run(2000); o.starved = false; run(300);
  assert.deepEqual([heard, halt.pausing], [[], false]);
});

test('someone drops out: a halt, some talk, and a breath before the fight goes on', () => {
  const { o, halt, heard, run } = setup();
  o.gone = joe; o.starved = true;
  assert.equal(run(1000), true, 'the world goes on turning');
  assert.deepEqual(heard, ['in', 'Hold!']);
  run(12000);
  assert.ok(heard.includes('Where is Sir Joe?') && heard.includes('Last call, Sir Joe!'));
  assert.ok(heard.filter((w) => /^crowd: .*Sir Joe/.test(w)).length === 2, heard.join());
  o.gone = null; run(20);
  assert.deepEqual(heard.slice(-2), ['out', 'Fight on!']);
  assert.ok(halt.pausing);
  run(1500); assert.ok(halt.pausing, 'nobody is run through while they find their feet');
  run(600);
  assert.ok(!halt.pausing && heard.filter((w) => w === 'Hold!').length === 1, 'their silence is counted afresh');
});

test('someone goes quiet without leaving, and a lost connection of our own', () => {
  const { o, heard, run } = setup();
  o.starved = true; run(3200);
  assert.equal(heard[1], 'Hold!');
  o.starved = false; run(1000);
  assert.equal(heard.at(-1), 'Fight on!');
  o.lostAt = 5; run(1000);
  assert.equal(heard.at(-1), 'Hold!');
});

test('a fighter leaves for good', () => {
  const { halt, heard, run } = setup();
  halt.farewell();
  assert.deepEqual(heard, ['in', 'Who is next?']);
  run(FAREWELL - 100); assert.ok(halt.pausing);
  run(200); assert.ok(!halt.pausing);
});

test('nobody is stopped once it is over, nor against a stand-in', () => {
  for (const how of [{ over: true }, { kind: 'bot' }]) {
    const { o, heard, run } = setup();
    Object.assign(o, how, { gone: joe, lostAt: 5, starved: true });
    run(5000);
    assert.deepEqual(heard, []);
  }
});

test('a hiccup that stops the fight brings the marshal in, and the hold itself is asked for as a button', () => {
  const { o, halt, heard, run } = setup();
  o.canHold = true;
  o.starved = true; run(200); o.starved = false; run(100);
  assert.deepEqual(heard, [], 'not for a blip');
  o.starved = true; run(400);
  assert.deepEqual(heard, ['in', 'Hold!']);
  o.starved = false; run(20);
  assert.ok(o.wantHold && !halt.pausing, 'and nobody waits on their own account, or the other side would have to wait for that');
  halt.asked = 0; o.wantHold = false; run(1000);
  assert.deepEqual(heard, ['in', 'Hold!'], 'the fight says when it goes on');
  o.starved = true; run(1000); o.starved = false; run(1000);
  assert.deepEqual([heard.length, o.wantHold], [2, false], 'and not over and over');
});

test('if there is no hold after all, he goes again', () => {
  const { o, heard, run } = setup();
  o.canHold = true;
  o.starved = true; run(400); o.starved = false; run(1200);
  assert.equal(heard.at(-1), 'out');
});
