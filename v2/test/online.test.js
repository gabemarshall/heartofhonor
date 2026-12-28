import test from 'node:test';
import assert from 'node:assert/strict';
import { Duel } from '../src/combat.js';
import { STAND_INS, STYLES, atLevel, makeBot } from '../src/bots.js';
import { MAX_INPUT, Rollback, decode, encode, hashState, pace, save } from '../src/online/rollback.js';
import * as trig from '../src/trig.js';
import * as server from '../server/room.js';
import { Ring } from '../server/ring.js';

const TICKS = 1000 / 60;

test('every button survives the wire', () => {
  for (const b of [{ left: true }, { right: true }, { up: true }, { down: true }, { dodge: true }, { cry: true }, { upHeld: true }, { sprint: 1 }, { sprint: -1 }, { attack: 2 }, { attack: true, sprint: -1, right: true }]) {
    const back = decode(encode(b));
    for (const [k, v] of Object.entries(b)) assert.equal(back[k], k === 'attack' ? Number(v) : v);
    assert.ok(encode(b) <= MAX_INPUT);
  }
  assert.equal(server.MAX_INPUT, MAX_INPUT);
});

test('our trig is as good as the built-in', () => {
  for (let i = -20000; i <= 20000; i++) {
    const x = i / 4000;
    for (const f of ['sin', 'cos']) assert.ok(Math.abs(trig[f](x) - Math[f](x)) < 1e-13);
    assert.ok(Math.abs(trig.atan2(x, 1.7) - Math.atan2(x, 1.7)) < 1e-13);
  }
});

test('two machines with lag between them see the same fight', () => {
  let seed = 12345;
  const rnd = () => (seed = (seed * 16807) % 0x7fffffff) / 0x7fffffff;
  const styles = Object.keys(STYLES);
  let checks = 0; let sprints = 0; let rollbacks = 0;
  for (let k = 1; k <= 60; k++) {
    const oneWay = 1 + rnd() * 9; const jitter = rnd() * 6;
    const duels = [0, 1].map(() => new Duel({ wounds: k % 2 === 1 }));
    const sessions = duels.map((d, side) => new Rollback(d, side));
    const bots = [0, 1].map((side) => makeBot(side, k + side * 99, styles[(k >> (side * 2)) % 4]));
    const wire = [[], []]; const hashes = [new Map(), new Map()]; const shown = [[], []]; const done = [false, false];
    for (let now = 0; now < 30000 && !done.every(Boolean); now++) {
      for (const p of [0, 1]) {
        const me = sessions[p];
        while (wire[p][0]?.at <= now) { const m = wire[p].shift(); assert.ok(me.receive(m.n, m.v)); }
        if (me.canAdvance && !done[p]) {
          const start = me.local.length;
          const buttons = duels[p].phase === 'fight' ? bots[p](duels[p]) : {};
          if (buttons.sprint) sprints++;
          const v = [me.advance(decode(encode(buttons)))];
          wire[1 - p].push({ at: Math.max(wire[1 - p].at(-1)?.at ?? 0, now + oneWay + rnd() * jitter), n: start, v });
        }
        for (const e of me.settle()) {
          if (['hit', 'wound', 'over', 'match'].includes(e.type)) shown[p].push(e.type + e.who);
          if (e.type === 'match') done[p] = true;
        }
        for (const [t, h] of me.takeHashes()) hashes[p].set(t, h);
      }
    }
    assert.ok(done.every(Boolean), 'the match ends');
    assert.deepEqual(shown[0], shown[1]);
    for (const [t, h] of hashes[0]) if (hashes[1].has(t)) { checks++; assert.equal(hashes[1].get(t), h); }
    rollbacks += sessions[0].stats.rollbacks;
  }
  assert.ok(checks > 1000 && sprints > 50 && rollbacks > 1000, `${checks} ${sprints} ${rollbacks}`);
});

test('a reloaded page replays its own past', () => {
  const [a, b] = [0, 1].map((side) => new Rollback(new Duel(), side));
  const bots = [makeBot(0, 5), makeBot(1, 9)];
  for (let t = 0; t < 900; t++) {
    const na = a.local.length; const nb = b.local.length;
    const va = a.advance(decode(encode(bots[0](a.duel)))); const vb = b.advance(decode(encode(bots[1](b.duel))));
    a.receive(nb, [vb]); b.receive(na, [va]); a.settle(); b.settle();
  }
  const again = new Rollback(new Duel(), 0);
  again.recall(0, a.local); again.receive(0, a.remote);
  while (again.behind) { again.advance(); again.settle(); }
  assert.equal(hashState(save(again.duel)), hashState(save(a.duel)));
});

test('the beginner bot loses to an ordinary player', () => {
  let won = 0; let n = 0;
  for (const wounds of [true, false]) for (const style of STAND_INS) for (let i = 1; i <= 40; i++) {
    const d = new Duel({ wounds });
    const bots = [makeBot(0, i, 'balanced', atLevel('balanced', 'medium')), makeBot(1, i + 77, style, { ...atLevel(style, 'beginner'), throws: 0 })];
    for (let t = 0; t < 30000 && d.phase !== 'match'; t++) d.step(...(d.phase === 'fight' ? bots.map((b) => b(d)) : []));
    if (d.phase === 'match') { n++; won += d.fighters[1].wins > d.fighters[0].wins; }
  }
  assert.ok(n > 200 && won / n < 0.12, `the bot won ${won} of ${n}`);
});

test('only matching versions of the game may meet', () => {
  const sock = () => ({ send() {}, close(code) { this.code = code; } });
  const room = new Ring('BCDF', true); const [a, b, c] = [sock(), sock(), sock()];
  const q = (k, build) => new URLSearchParams({ k: k.repeat(20), b: build });
  assert.equal(server.admit(room, a, q('a', 'one')), true);
  assert.equal(server.admit(room, b, q('b', 'two')), false);
  assert.equal(b.code, 4005);
  assert.equal(server.admit(room, c, q('c', 'one')), true);
  assert.equal(server.admit(null, b, q('b', 'one')), false);
});

test('a phone whose Wi-Fi dozes for a moment does not hold up the fight', () => {
  // Both sides as fight.js plays them, on a clock of our own: 60 frames a second, 25 ms of wire, and once nothing gets out of one of them for 300 ms.
  const sides = [0, 1].map((side) => {
    const duel = new Duel({ wounds: true });
    duel.setPhase('fight');
    return { s: new Rollback(duel, side), bot: makeBot(side, 4 + side, 'aggressive'), acc: 0, lead: 0, theirs: 0, sent: 0, log: [] };
  });
  const wire = [];
  for (let f = 0; f < 900; f++) {
    const now = f * TICKS;
    for (const m of wire.filter((w) => w.at <= now && !w.done)) { m.done = true; assert.ok(sides[m.to].s.receive(m.from, m.v)); sides[m.to].theirs = m.lead; }
    sides.forEach((p, side) => {
      p.s.settle();
      p.lead += (p.s.tick - (p.s.remote.length - p.s.delay) - p.lead) * 0.05;
      p.acc += TICKS * pace((p.lead - p.theirs) / 2);
      while (p.acc >= TICKS - 1e-6) {
        if (!p.s.canAdvance) { p.acc = 0; break; }
        p.acc -= TICKS;
        p.s.advance(p.bot(p.s.duel));
      }
      const dozing = side === 1 && now > 6000 && now < 6300;
      wire.push({ at: (dozing ? 6300 : now) + 25, to: 1 - side, from: p.sent, v: p.s.local.slice(p.sent), lead: p.lead });
      p.sent = p.s.local.length;
      p.log.push(p.s.tick);
    });
  }
  for (const { log } of sides) for (let f = 300; f < 899; f++) assert.ok(f < 330 || log[f] - log[f - 30] >= 27, `at ${f}: ${log[f] - log[f - 30]} ticks in 30 frames`);
});
