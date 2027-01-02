import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { doubleTap } from '../src/input.js';
import { ARENA, Duel, HAULED, TUNE, aimAngle, downed } from '../src/combat.js';
import { makeBot } from '../src/bots.js';

/** A duel already in the fight phase, with the knights `gap` apart. */
function duel(gap = 60, options) {
  const d = new Duel(options);
  while (d.phase !== 'fight') d.step();
  d.fighters[0].x = 160 - gap / 2;
  d.fighters[1].x = 160 + gap / 2;
  return d;
}

/** Runs n ticks; script maps tick -> [p1 input, p2 input]. Returns event types seen. */
function run(d, n, script = {}, hold = [{}, {}]) {
  const seen = [];
  for (let i = 0; i < n; i++) {
    const [p, q] = script[i] ?? [{}, {}];
    seen.push(...d.step({ ...hold[0], ...p }, { ...hold[1], ...q }));
  }
  return seen;
}
const types = (events) => events.map((e) => e.type);
const has = (events, type) => types(events).includes(type);
const A = { attack: true };
const W = { wounds: true };

test('walking into each other at different heights is a harmless standoff', () => {
  for (const up of [{ up: true }, { down: true }]) {
    const d = duel(110);
    const ev = run(d, 600, { 0: [up, {}] }, [{ right: true }, { left: true }]);
    assert.ok(!has(ev, 'hit'));
    assert.equal(d.gap, TUNE.minGap);
  }
});

// ---- wounds ----

/** Red thrusts at `height` (0 low, 1 mid, 2 high) at a Blue who is guarding elsewhere. */
function stab(d, height, n = 45) {
  d.fighters[0].guard = height;
  d.fighters[1].guard = height === 1 ? 2 : 1;
  d.fighters[0].x = 130;
  d.fighters[1].x = 188;
  return run(d, n, { 0: [A, {}] });
}

test('wounds: high kills, a mid wound bleeds, and a second mid finishes it', () => {
  assert.ok(has(stab(duel(60, W), 2), 'hit'));
  const d = duel(60, W);
  assert.equal(stab(d, 1).find((e) => e.type === 'wound').kind, 'mid');
  assert.equal(d.phase, 'fight');
  run(d, 60);
  assert.ok(has(stab(d, 1), 'hit'));
});

// ---- glancing off the helmet ----

/** Red thrusts high from `gap` away, at a Blue in whatever state `set` leaves them. */
function high(gap, set = () => {}) {
  const d = duel(gap, W);
  d.fighters[0].guard = 2;
  set(d.fighters[1], d.fighters[0], d);
  return [d, run(d, 33, { 0: [A, {}] })];
}
/** The same, once the attacker is ready to go again. */
function dazed() {
  const [d] = high(64);
  while (d.fighters[0].state !== 'guard') d.step();
  return d;
}

test('a high thrust that only just reaches takes the helmet and not the life; any closer and it kills', () => {
  const [d, ev] = high(64);
  assert.ok(has(ev, 'glance') && !has(ev, 'hit'));
  assert.equal(d.phase, 'fight');
  assert.ok(d.fighters[1].bare);
  assert.equal(d.fighters[1].state, 'dazed');
  for (const gap of [46, 52, 58]) assert.ok(has(high(gap)[1], 'hit'), `from ${gap}`);
  let turned = 0; // one distance at which it changes, with no luck in it
  for (let gap = 50, was = true; gap <= 65; gap += 0.5) { const kills = has(high(gap)[1], 'hit'); if (kills !== was) turned++; was = kills; }
  assert.equal(turned, 1);
});

test('nothing glances off a bare head, someone on one knee, or in the old one-hit game', () => {
  assert.ok(has(high(64, (f) => { f.bare = true; })[1], 'hit'));
  assert.ok(has(high(64, (f) => { f.legs = 3; })[1], 'hit'));
  const old = duel(64);
  old.fighters[0].guard = 2;
  assert.ok(has(run(old, 33, { 0: [A, {}] }), 'hit'));
});

test('dazed: no moving, fighting or dodging, and a mid thrust kills', () => {
  const d = dazed();
  const { x } = d.fighters[1];
  const ev = run(d, 40, { 0: [{}, { dodge: true }], 5: [{}, A], 10: [{}, { sprint: -1 }] }, [{}, { left: true, upHeld: true }]);
  assert.ok(!['dodge', 'windup', 'sprint', 'throwing'].some((t) => has(ev, t)));
  assert.equal(d.fighters[1].x, x);
  const e = dazed();
  run(e, 14);
  e.fighters[0].guard = 1;
  assert.ok(has(run(e, 30, { 0: [A, {}] }), 'hit'));
});

test('dazed: the spear comes up slowly, one height at a time, and can still block, but never parry', () => {
  const d = dazed();
  const b = d.fighters[1];
  assert.equal(b.guard, 0);
  run(d, 12, { 0: [{}, { up: true }], 5: [{}, { up: true }] });
  assert.equal(b.guard, 0);
  run(d, 12);
  assert.equal(b.guard, 1, 'and the second press was lost');
  d.fighters[0].guard = 1;
  const ev = run(d, 30, { 0: [A, {}] });
  assert.ok(has(ev, 'block') && !has(ev, 'parry'));
  assert.equal(b.state, 'dazed', 'which does not clear their head');
});

test('dazed: whoever is left alone comes to, bareheaded until the next round', () => {
  const d = dazed();
  run(d, 90);
  assert.equal(d.fighters[1].state, 'guard');
  assert.ok(d.fighters[1].bare);
  const x = d.fighters[1].x;
  run(d, 10, {}, [{}, { right: true }]);
  assert.ok(d.fighters[1].x > x);
  while (d.phase === 'fight') stab(d, 2);
  while (d.phase !== 'fight') d.step();
  assert.ok(!d.fighters[1].bare);
});

test('dazed: a low thrust brings them to one knee', () => {
  const d = dazed();
  run(d, 14);
  d.fighters[0].guard = 0;
  d.fighters[1].guard = 1;
  assert.ok(run(d, 30, { 0: [A, {}] }).find((e) => e.type === 'wound').down);
});

test('a bareheaded knight never dies the 2013 way, whose frames have a helmet', () => {
  for (let i = 0; i < 200; i++) {
    const d = duel(56, W);
    Object.assign(d.fighters[1], { bare: true, body: 1 });
    d.t = i * 7;
    d.endRound([d.fighters[1]], 1);
    assert.notEqual(d.fighters[1].fate.way, 'classic');
  }
});

test('wounds: leg hits build up: a limp, then crippled, then down on one knee, and never a kill', () => {
  const d = duel(60, W);
  const f = d.fighters[1];
  assert.equal(stab(d, 0).find((e) => e.type === 'wound').crippled, false);
  assert.ok(!f.winded);
  run(d, 60);
  assert.equal(stab(d, 0).find((e) => e.type === 'wound').crippled, true);
  assert.ok(f.winded && d.phase === 'fight');
  run(d, 60);
  const third = stab(d, 0).find((e) => e.type === 'wound');
  assert.ok(third.down && downed(f) && d.phase === 'fight');
  run(d, 60);
  const left = f.ebb;
  const fourth = stab(d, 0).find((e) => e.type === 'wound');
  assert.ok(!fourth.down && left - f.ebb >= TUNE.bleedMore && d.phase === 'fight', 'it only bleeds faster');
  run(d, 60);
  assert.ok(has(stab(d, 1), 'hit'), 'finished higher up');
});

/** Someone just brought to one knee (Blue, or Red if `flip`), `gap` from the other. */
function kneeling(gap = 60, flip = false) {
  const d = duel(gap, W);
  const f = d.fighters[flip ? 0 : 1];
  Object.assign(f, { legs: 2, wound: 'low' });
  d.applyWound(f, 'low');
  d.fighters[0].x = 160 - gap / 2;
  d.fighters[1].x = 160 + gap / 2;
  return { d, f, foe: d.fighters[flip ? 1 : 0] };
}

test('on one knee you bleed to death in about twenty seconds, but only while the other knight stays near', () => {
  for (const flip of [false, true]) {
    const { d, f } = kneeling(60, flip);
    const ev = run(d, TUNE.bleedOut + 60);
    assert.equal(ev.find((e) => e.type === 'bled')?.who, f.side);
    assert.ok(!has(ev, 'hit') && ev.find((e) => e.type === 'over').how === 'bled');
    assert.equal(d.winner, 1 - f.side);
    assert.equal(f.fate.way, f.seat ? 'sit' : 'fold', 'and falls flat, or nods off where they sit, spear or no spear');
  }
  const { d, f } = kneeling(130);
  run(d, 2000);
  assert.deepEqual([f.ebb, d.phase], [TUNE.bleedOut, 'fight']);
});

test('some go down on one knee and some sit, about as many of each, and it changes nothing but the look of it', () => {
  let sat = 0;
  for (let i = 0; i < 400; i++) {
    const d = duel(56, W);
    const f = d.fighters[1];
    f.legs = 2;
    d.t = i * 7;
    d.applyWound(f, 'low');
    sat += f.seat;
    const { seat } = f;
    d.t += 5;
    d.applyWound(f, 'low');
    assert.equal(f.seat, seat, 'nobody gets up to sit down again');
  }
  assert.ok(sat > 150 && sat < 250, `${sat}`);
  const played = [false, true].map((seat) => {
    const { d, f } = kneeling(70);
    f.seat = seat;
    const ev = run(d, 400, {}, { left: true });
    return [d.fighters.map(({ x, state, t, ebb, bpm }) => [x, state, t, ebb, bpm]), ev.map((e) => e.type)];
  });
  assert.deepEqual(played[0], played[1]);
});

test('nothing saves two knights who are both down, and it takes longer from someone with no spear', () => {
  const { d, foe } = kneeling(130);
  Object.assign(foe, { legs: 2 });
  d.applyWound(foe, 'low');
  assert.ok(has(run(d, TUNE.bleedOut + 60), 'bled'));
  assert.equal(d.winner, 'both');
  const e = kneeling(130);
  e.foe.armed = false;
  run(e.d, 608);
  assert.ok(Math.abs(TUNE.bleedOut - e.f.ebb - 300) < 5);
});

test('on one knee you can crawl, block and thrust, but not dodge, run, throw or lock spears', () => {
  const { d, f } = kneeling(100);
  run(d, 60);
  const x = f.x;
  run(d, 60, {}, [{}, { left: true }]);
  assert.ok(x - f.x > 5 && x - f.x < 15);
  assert.ok(!['dodge', 'sprint', 'throwing'].some((t) => has(run(d, 90, { 0: [{}, { dodge: true }], 20: [{}, { sprint: -1 }] }, [{}, { upHeld: true }]), t)));
  d.fighters[0].x = f.x - 60;
  f.guard = d.fighters[0].guard = 1;
  assert.ok(!has(run(d, 40, {}, [{ right: true }, { left: true }]), 'bind'));
  d.fighters[0].x = f.x - 58;
  run(d, 30);
  assert.ok(has(run(d, 45, { 0: [A, {}] }), 'block'));
  f.guard = 2;
  run(d, 60);
  d.fighters[0].x = f.x - 52;
  assert.ok(has(run(d, 60, { 0: [{}, A] }), 'hit'), 'and can still win it');
});

test('the crowd turns on anyone who backs off from someone on one knee, and on nobody else', () => {
  for (const flip of [false, true]) {
    const { d, foe } = kneeling(130, flip);
    run(d, TUNE.shirkAfter - 5);
    assert.equal(d.shirker, null, 'a moment to breathe');
    const pelts = run(d, 600).filter((e) => e.type === 'pelt');
    assert.equal(d.shirker, foe.side);
    assert.ok(pelts.length >= 3 && pelts.every((e) => e.who === foe.side));
    assert.ok(foe.favor >= TUNE.shirkLeast);
    run(d, 200, {}, flip ? [{}, { left: true }] : [{ right: true }, {}]);
    assert.equal(d.shirker, null, 'forgiven for stepping in');
  }
  for (const why of [{ winded: true, bpm: 180 }, { armed: false }]) {
    const { d, foe } = kneeling(130);
    Object.assign(foe, why);
    run(d, TUNE.shirkAfter + 100);
    assert.equal(d.shirker, null);
  }
});

test('wounds: a cripple never gets their breath back, cannot dodge, and barely walks', () => {
  const d = duel(200, W);
  const f = d.fighters[1];
  Object.assign(f, { legs: 1, wound: 'low' });
  d.applyWound(f, 'low');
  assert.ok(!has(run(d, 3000), 'recovered') && f.winded);
  assert.ok(!has(run(d, 20, { 0: [{}, { dodge: true }] }), 'dodge'));
  const x = f.x;
  run(d, 40, {}, [{}, { left: true }]);
  assert.ok(x - f.x > 5 && x - f.x < 40 * TUNE.walkForward * 0.4);
  assert.ok(has(run(d, 40, { 0: [{}, A] }), 'strike'), 'but can still fight');
  d.endRound([f]);
  run(d, TUNE.overTicks + 20);
  assert.deepEqual([f.legs, f.body, f.winded], [0, 0, false], 'healed next round');
});

test('wounds: a leg hit does not finish someone who is bleeding, but a body hit finishes a limping one', () => {
  const d = duel(60, W);
  stab(d, 1); run(d, 60);
  assert.ok(has(stab(d, 0), 'wound'));
  assert.deepEqual([d.fighters[1].body, d.fighters[1].legs], [1, 1]);
  const e = duel(60, W);
  stab(e, 0); run(e, 60);
  assert.ok(has(stab(e, 1), 'hit'));
});

test('wounds: a counter on a parried knight always lands, but only a high one kills outright', () => {
  const counter = (height, state = 'stagger', before = {}) => {
    const d = duel(58, W);
    Object.assign(d.fighters[1], { state, t: 0, len: TUNE[state] }, before);
    return stab(d, height);
  };
  assert.ok(has(counter(0), 'wound') && has(counter(1), 'wound') && has(counter(2), 'hit'));
  assert.ok(has(counter(1, 'stagger', { legs: 1 }), 'hit'), 'mid finishes the wounded, as ever');
  assert.ok(has(counter(1, 'stumble'), 'hit'), 'falling past someone who slipped you is still the end');
  assert.ok(counter(0, 'stumble').find((e) => e.type === 'wound').down, '...unless they go low, which takes both your legs');
});

/** Blue has been parried, and Red counters at `height`. Blue thrusts `early` ticks before it lands, and at any of `also`. */
function foiled(height, early, { also = [], before = {}, flip = false } = {}) {
  const d = duel(58, W);
  const [red, blue] = flip ? [1, 0] : [0, 1];
  d.fighters[red].guard = height;
  Object.assign(d.fighters[blue], { state: 'stagger', t: 0, len: TUNE.stagger, guard: height === 1 ? 2 : 1 }, before);
  const lands = TUNE.woundWindup[height] + 1;
  const ev = [];
  for (let i = 0; i <= lands + 3; i++) {
    const pair = [i === 0 ? A : {}, i === lands - early || also.includes(lands - i) ? A : {}];
    ev.push(...d.step(...(flip ? pair.reverse() : pair)));
  }
  return { d, ev, foiler: d.fighters[blue], other: d.fighters[red] };
}
const HARMED = (ev) => has(ev, 'wound') || has(ev, 'hit');

test('a counter can be turned aside by thrusting into it just before it lands, with finer timing the slower it is', () => {
  const open = [0, 1, 2].map((h) => {
    const works = [];
    for (let early = 0; early <= TUNE.woundWindup[h]; early++) {
      const { ev } = foiled(h, early);
      assert.notEqual(has(ev, 'foil'), HARMED(ev), `${h} at ${early}`);
      if (has(ev, 'foil')) works.push(early);
    }
    assert.ok(works.every((n, i) => i === 0 || n === works[i - 1] + 1), 'one unbroken moment');
    return works.length;
  });
  assert.ok(open[0] > open[1] && open[1] > open[2] && open[2] >= 5 && open[0] <= 10, open.join());
});

test('turning a counter aside hurts nobody, costs breath, and leaves them even', () => {
  for (const flip of [false, true]) {
    const { d, foiler, other } = foiled(2, 3, { flip });
    assert.deepEqual([foiler, other].map((f) => [f.state, f.t, f.body, f.legs]), [['recoil', foiler.t, 0, 0], ['recoil', foiler.t, 0, 0]]);
    assert.ok(foiler.bpm >= TUNE.bpmRest + TUNE.costFoil - 1);
    const after = run(d, 60);
    assert.ok(!has(after, 'windup'), 'the press does not become a thrust as well');
  }
});

test('one try only, never out of breath, and only for a knight who has been parried', () => {
  assert.ok(HARMED(foiled(2, 3, { also: [20] }).ev), 'pressed too early as well');
  assert.ok(HARMED(foiled(2, 3, { also: [9, 6] }).ev), 'mashing');
  assert.ok(HARMED(foiled(2, 3, { before: { winded: true, bpm: 170 } }).ev));
  assert.ok(HARMED(foiled(2, 3, { before: { state: 'stumble', len: TUNE.stumble } }).ev));
});

test('each parry gives a new chance to turn the counter aside', () => {
  const d = duel(58, W);
  d.fighters[1].foil = 30;
  d.fighters[0].guard = 0; // comes up into Blue's thrust
  const ev = run(d, 24, { 0: [{}, A], 12: [{ up: true }, {}] });
  assert.ok(has(ev, 'parry'), types(ev).join());
  assert.equal(d.fighters[1].foil, null);
});

test('wounds: low is the quickest thrust, high the slowest, and feinting cannot cheat that', () => {
  const ticks = (from, change) => {
    const d = duel(100, W);
    d.fighters[0].guard = from;
    for (let i = 0; i < 60; i++) if (has(d.step({ attack: i === 0, ...change?.[i] }), 'strike')) return i;
  };
  const [low, mid, high] = [0, 1, 2].map((h) => ticks(h));
  assert.ok(low < mid && mid < high);
  assert.ok(high - mid >= 6, 'high is slow enough to see coming');
  // Rear back high, then drop low at the last moment: a real fake, no faster than the high thrust.
  const fake = ticks(2, { 14: { down: true }, 15: { down: true } });
  assert.ok(fake > low && fake <= high);
  assert.ok(ticks(0, { 1: { up: true }, 2: { up: true } }) >= high);
});

test('wounds: a leg wound slows walking and dodging; a body wound keeps the heart racing', () => {
  const walk = (legs) => { const d = duel(200, W); d.fighters[0].legs = legs; const x = d.fighters[0].x; run(d, 20, {}, [{ right: true }, {}]); return d.fighters[0].x - x; };
  const dodge = (legs) => { const d = duel(100, W); d.fighters[0].legs = legs; const x = d.fighters[0].x; run(d, 25, { 0: [{ dodge: true }, {}] }); return x - d.fighters[0].x; };
  assert.ok(walk(1) < walk(0));
  assert.ok(dodge(1) < dodge(0));
  const d = duel(200, W);
  d.fighters[0].body = 1;
  d.fighters[0].bpm = 150;
  run(d, 600);
  assert.ok(d.fighters[0].bpm >= TUNE.bleedRest && d.fighters[0].bpm < TUNE.recovered);
});

test('wounds heal between rounds, and first to three wins', () => {
  const d = duel(60, W);
  stab(d, 0);
  assert.equal(d.fighters[1].wound, 'low');
  run(d, 60);
  stab(d, 1);
  while (d.phase !== 'fight') d.step();
  assert.equal(d.fighters[1].wound, null);
  for (let i = 0; i < 2; i++) { while (d.phase !== 'fight') d.step(); stab(d, 2); }
  run(d, 400);
  assert.equal(d.phase, 'match');
});

test('wounds: after losing a bind, the quickest follow-up can still be blocked', () => {
  for (let wait = 0; wait < 20; wait++) {
    const d = bound(W);
    while (d.bind) d.step(d.bind.t % 6 === 0 ? A : {}, {});
    d.fighters[0].guard = d.fighters[1].guard = 0;
    const ev = [];
    for (let i = 0; i < 80; i++) ev.push(...d.step({ right: true, attack: i === 10 + wait }, {}));
    assert.ok(!has(ev, 'wound') && !has(ev, 'hit'), `follow-up at ${10 + wait}`);
  }
});

// ---- the bind ----

const IN = [{ right: true }, { left: true }];
/** A duel with spears just locked. */
function bound(options) {
  const d = duel(70, options);
  for (let i = 0; i < 40 && !d.bind; i++) d.step(...IN);
  assert.ok(d.bind);
  while (d.freeze) d.step();
  return d;
}
const taps = (every, side, n = 120) => Object.fromEntries(Array.from({ length: Math.ceil(n / every) },
  (_, i) => [i * every, side === 0 ? [A, {}] : [{}, A]]));

test('spears lock only when both advance at the same height', () => {
  assert.ok(has(run(duel(70), 60, {}, IN), 'bind'));
  assert.ok(!has(run(duel(70), 60, {}, [IN[0], {}]), 'bind'));
  assert.ok(!has(run(duel(70), 60, { 0: [{ up: true }, {}] }, IN), 'bind'));
});

test('the faster tapper wins the bind, gains ground, and does not thrust by accident', () => {
  for (const side of [0, 1]) {
    const d = bound();
    const before = d.fighters[1 - side].x;
    const ev = run(d, 75, taps(6, side, 60));
    const shove = ev.find((e) => e.type === 'shove');
    assert.equal(shove.who, side);
    assert.ok((d.fighters[1 - side].x - before) * d.fighters[side].dir > 10);
    assert.ok(!has(ev, 'windup'));
  }
});

test('nobody tapping, or equal tapping, breaks apart evenly', () => {
  assert.ok(has(run(bound(), 130), 'part'));
  const both = Object.fromEntries(Array.from({ length: 15 }, (_, i) => [i * 8, [A, A]]));
  assert.ok(has(run(bound(), 130, both), 'part'));
});

test('no tap is lost: during the freeze, or several in one tick', () => {
  const d = duel(70);
  while (!d.bind) d.step(...IN);
  assert.ok(d.freeze > 0);
  d.step({ attack: 2 }, {});
  d.step(A, {});
  while (d.freeze) d.step();
  d.step({}, A);
  assert.equal(d.bind.push, 2);
});

test('tapping costs heart rate', () => {
  const d = bound();
  run(d, 30, taps(6, 0, 30));
  assert.ok(d.fighters[0].bpm > d.fighters[1].bpm + 5);
});

const SLIP = { dodge: true };
/** Red taps every `n` ticks; Blue presses dodge once, when Red is `behind` taps ahead, then thrusts. */
function slipAt(behind, { n = 7, options, thrust = 0 } = {}) {
  const d = bound(options);
  const seen = [];
  let asked = false;
  let since = -1;
  for (let i = 0; i < 160; i++) {
    const slip = !asked && d.bind?.push >= behind;
    if (slip) asked = true;
    if (since >= 0) since++;
    const now = d.step(d.bind && i % n === 0 ? A : {}, slip ? SLIP : thrust && since === thrust ? A : {});
    if (has(now, 'slip')) since = 0;
    seen.push(...now);
  }
  return [d, seen];
}

test('a slip works only at the brink; any earlier and you are caught', () => {
  for (const n of [5, 6, 7, 8, 10, 12]) for (let behind = 0; behind <= 8; behind++) {
    const [, seen] = slipAt(behind, { n });
    const late = behind >= TUNE.slipZone;
    assert.equal(has(seen, 'slip'), late, `tap every ${n}, behind ${behind}`);
    if (!late) assert.ok(seen.some((e) => e.type === 'shove' && e.who === 0 && e.caught));
  }
});

test('mashing dodge in a bind never slips', () => {
  for (let first = 1; first < 40; first++) for (const every of [1, 3, 6]) {
    const d = bound();
    const ev = [];
    for (let i = 0; i < 90 && d.bind; i++) ev.push(...d.step(i % 7 === 0 ? A : {}, i >= first && (i - first) % every === 0 ? SLIP : {}));
    assert.ok(!has(ev, 'slip'), `from ${first}, every ${every}`);
  }
});

test('a slip carries you forward, spikes their heart, and your thrust then kills in either mode', () => {
  for (const options of [undefined, W]) for (const thrust of [1, 8, 20]) {
    const [d, seen] = slipAt(7, { options, thrust });
    assert.equal(seen.find((e) => e.type === 'hit')?.who, 0, `thrust ${thrust} ticks after`);
    assert.ok(d.fighters[0].bpm > 100);
  }
  // Wait too long and the chance is gone.
  const [, slow] = slipAt(7, { thrust: 45 });
  assert.ok(!has(slow, 'hit'));
});

test('a pusher who stops tapping catches the slip, and winded knights cannot slip', () => {
  const d = bound();
  d.bind.push = 7;
  const seen = run(d, 40, { 0: [A, {}], 20: [{}, SLIP] });
  assert.equal(seen.find((e) => e.type === 'shove').who, 0);
  const w = bound();
  w.fighters[1].winded = true;
  w.fighters[1].bpm = 170;
  w.bind.push = 7;
  const seen2 = run(w, 6, { 0: [A, {}], 3: [{}, SLIP] });
  assert.ok(has(seen2, 'noslip') && !has(seen2, 'slip'));
});

test('winning the push pays: they tire, their spear drops low, and they cannot dodge', () => {
  const d = bound();
  const seen = [];
  while (d.bind) seen.push(...d.step(d.bind.t % 6 === 0 ? A : {}, {}));
  const [winner, loser] = d.fighters;
  assert.ok(has(seen, 'shove'));
  assert.ok(loser.bpm >= 95 && winner.bpm > 80, 'no free breath for the winner');
  assert.deepEqual([winner.guard, loser.guard], [1, 0]);
  assert.ok(!has(run(d, 45, { 35: [{}, { dodge: true }] }), 'dodge'));
});

test('winning a bind is an advantage, not a guaranteed kill', () => {
  // Shoved: the winner chases and thrusts at once; coming back up in time still stops it.
  const d = bound();
  while (d.bind) d.step(d.bind.t % 6 === 0 ? A : {}, {});
  const ev = [];
  for (let i = 0; i < 80; i++) ev.push(...d.step({ right: true, attack: d.gap <= 66 }, { up: i === 20 }));
  assert.ok(has(ev, 'block') || has(ev, 'parry'));
  assert.ok(!has(ev, 'hit'));
});

/** Red wins a bind, double-taps after `wait` ticks, and may press `air` 4 ticks into the leap.
 *  Blue presses `up` on the given ticks after take-off (negative = before). */
function leapAfter(wait, { air = {}, options, rise = [], blue = {}, taps: count = 2, second = 5 } = {}) {
  const d = bound(options);
  while (d.bind) d.step(d.bind.t % 6 === 0 ? A : {}, {});
  const ev = [];
  for (let i = 0; i < 110; i++) {
    const t = i - wait - second;   // about when the leap starts
    ev.push(...d.step({ attack: i === wait || (count === 2 && i === wait + second), ...(t === 4 && air) }, { ...blue, up: rise.includes(t) }));
  }
  return ev;
}
const HURT = (ev) => has(ev, 'hit') || has(ev, 'wound');

test('a leap beats a loser who does nothing, unless it comes in low', () => {
  for (const options of [undefined, W]) for (let wait = 20; wait <= 50; wait += 5) {
    assert.ok(HURT(leapAfter(wait, { options })), `mid, ${wait}`);
    assert.ok(has(leapAfter(wait, { options, air: { up: true } }), 'hit'), `high, ${wait}`);
    const low = leapAfter(wait, { options, air: { down: true } });
    assert.ok(has(low, 'leap') && has(low, 'block') && !HURT(low), `low, ${wait}`);
  }
});

test('every leap can be answered: come up to its height in time and it is a parry', () => {
  for (const options of [undefined, W]) for (let wait = 20; wait <= 50; wait += 5) {
    const mid = leapAfter(wait, { options, rise: [12] });
    assert.ok(has(mid, 'parry') && !HURT(mid), `mid, ${wait}`);
    const high = leapAfter(wait, { options, air: { up: true }, rise: [11, 14] });
    assert.ok(has(high, 'parry') && !HURT(high), `high, ${wait}`);
    // Rising early to the right height still blocks; guessing wrong does not.
    const early = leapAfter(wait, { options, rise: [-8] });
    assert.ok(has(early, 'block') && !HURT(early), `early, ${wait}`);
    assert.ok(HURT(leapAfter(wait, { options, air: { down: true }, rise: [12] })), `fooled, ${wait}`);
  }
  // Even the fastest double tap leaves time: some moment to rise always works.
  for (const wait of [14, 15, 16, 17, 18, 19]) for (const second of [1, 2, 3]) {
    if (!has(leapAfter(wait, { second }), 'leap')) continue; // still ignoring leftover taps
    assert.ok([6, 8, 10, 12, 14].some((t) => has(leapAfter(wait, { second, rise: [t] }), 'parry')), `fastest, ${wait}+${second}`);
  }
  // Backing away or dodging does not get you out of it.
  assert.ok(has(leapAfter(20, { blue: { right: true, dodge: true } }), 'hit'));
});

test('a leap costs twice what a thrust does', () => {
  const cost = (n) => { const d = bound(); while (d.bind) d.step(d.bind.t % 6 === 0 ? A : {}, {}); run(d, 20); const b = d.fighters[0].bpm; run(d, 8, n === 2 ? { 0: [A, {}], 4: [A, {}] } : { 0: [A, {}] }); return d.fighters[0].bpm - b; };
  assert.ok(Math.abs(cost(2) - cost(1) - 20) < 2);
});

test('getting caught slipping early can cost you the round', () => {
  const d = bound();
  const ev = [...run(d, 1, { 0: [A, SLIP] })];
  assert.ok(ev.some((e) => e.type === 'shove' && e.caught));
  ev.push(...run(d, 80, { 20: [A, {}], 24: [A, {}] }));
  assert.ok(has(ev, 'leap') && has(ev, 'hit'));
});

test('a single tap is still an ordinary thrust, and only the winner of a bind can leap', () => {
  assert.ok(!has(leapAfter(20, { taps: 1 }), 'leap'));
  assert.ok(!has(leapAfter(20, { second: 30 }), 'leap'));
  assert.ok(!has(leapAfter(75), 'leap'));
  assert.ok(!has(run(duel(100), 60, { 2: [A, {}], 6: [A, {}] }), 'leap'));
});

test('a thrust at an unguarded height kills', () => {
  const d = duel();
  const ev = run(d, 40, { 0: [{ up: true }, {}], 1: [A, {}] });
  assert.ok(has(ev, 'hit'));
  assert.equal(d.winner, 0);
  assert.equal(d.fighters[0].wins, 1);
});

test('a thrust from too far away misses', () => {
  const ev = run(duel(90), 60, { 0: [{ up: true }, {}], 1: [A, {}] });
  assert.ok(!has(ev, 'hit'));
});

test('already holding the right height blocks', () => {
  const ev = run(duel(), 40, { 0: [A, {}] });
  assert.ok(has(ev, 'block'));
  assert.ok(!has(ev, 'hit'));
});

test('moving into the right height late parries, and the counter always lands', () => {
  const d = duel();
  const ev = run(d, 80, { 0: [{ up: true }, {}], 1: [A, {}], 10: [{}, { up: true }], 28: [{}, A] });
  assert.ok(has(ev, 'parry'));
  assert.equal(d.winner, 1);
});

test('mashing up and down cannot parry', () => {
  const d = duel();
  const script = {};
  for (let i = 0; i < 60; i++) script[i] = [i === 30 ? A : {}, i % 4 === 0 ? { up: true } : i % 4 === 2 ? { down: true } : {}];
  assert.ok(!has(run(d, 60, script), 'parry'));
});

test('a well-timed dodge avoids a thrust that would have killed', () => {
  const script = { 0: [{ up: true }, {}], 1: [A, {}] };
  assert.ok(has(run(duel(), 40, script), 'hit'));
  assert.ok(!has(run(duel(), 40, { ...script, 12: [{}, { dodge: true }] }), 'hit'));
});

test('a missed thrust can be punished', () => {
  const d = duel(72);
  run(d, 80, { 0: [{ up: true }, {}], 1: [A, {}], 18: [{}, A] });
  assert.equal(d.winner, 1);
});

test('same height at the same time clashes; different heights kill both', () => {
  assert.ok(has(run(duel(), 40, { 0: [A, A] }), 'clash'));
  const d = duel();
  run(d, 40, { 0: [{ up: true }, {}], 1: [A, A] });
  assert.equal(d.winner, 'both');
  assert.deepEqual(d.fighters.map((f) => f.wins), [0, 0]);
});

test('spamming thrusts leaves you winded, and rest cures it', () => {
  const d = duel(200);
  assert.ok(has(run(d, 400, {}, [A, {}]), 'winded'));
  assert.ok(has(run(d, 400), 'recovered'));
});

test('first to five ends the match', () => {
  const d = duel();
  let guard = 0;
  while (d.phase !== 'match' && guard++ < 20000) {
    const f = d.fighters[0];
    d.step({ right: true, up: f.guard < 2, attack: d.gap < 60 }, {});
  }
  assert.equal(d.fighters[0].wins, TUNE.winsNeeded);
});

for (const wounds of [false, true]) test(`neither side has an advantage: mirrored fights match (wounds ${wounds})`, () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const stats = {};
  const mirror = (i) => ({ ...i, left: i.right, right: i.left, sprint: -(i.sprint ?? 0) });
  const m = new Duel({ wounds });
  const n = new Duel({ wounds });
  const held = [{}, {}];
  for (let i = 0; i < 200000; i++) {
    const ins = held.map((h, s) => {
      if (rnd() < 0.05) { h.left = rnd() < (s ? 0.6 : 0.3); h.right = !h.left && rnd() < 0.8; }
      if (rnd() < (h.upHeld ? 0.012 : 0.005)) h.upHeld = !h.upHeld;
      return { ...h, up: rnd() < 0.03, down: rnd() < 0.03, attack: rnd() < (m.bind ? [0.15, 0.05][s] : m.fighters[s].leap ? 0.2 : 0.02), cry: rnd() < 0.003, sprint: rnd() < 0.01 ? (rnd() < 0.5 ? 1 : -1) * (s === 0 ? 1 : -1) : 0, dodge: rnd() < (m.bind ? (Math.abs(m.bind.push) >= 7 ? 0.2 : 0.001) : 0.008) };
    });
    for (const e of m.step(ins[0], ins[1])) stats[e.type] = (stats[e.type] ?? 0) + 1;
    n.step(mirror(ins[1]), mirror(ins[0]));
    for (const s of [0, 1]) {
      const f = m.fighters[s];
      const g = n.fighters[1 - s];
      assert.equal(f.x, 320 - g.x, `x diverged at tick ${i}`);
      assert.equal(f.state, g.state);
      assert.equal(f.wins, g.wins);
      assert.deepEqual([f.wound, f.body, f.legs], [g.wound, g.body, g.legs]);
      assert.equal(f.bpm, g.bpm);
      assert.equal(f.armed, g.armed);
      assert.equal(f.favor, g.favor);
    }
    if (m.phase === 'match') { m.fighters.forEach((f) => (f.wins = 0)); n.fighters.forEach((f) => (f.wins = 0)); m.nextRound(); n.nextRound(); }
  }
  console.log('random play:', JSON.stringify(stats));
  for (const type of ['hit', 'block', 'parry', 'clash', 'dodge', 'sprint', 'winded', 'bind', 'shove', 'slip', 'leap', 'throw', 'fake', 'stick', 'pickup', 'cry', 'heard', ...(wounds ? ['wound', 'pelt', 'splat'] : [])]) assert.ok(stats[type] > 0, type);
});

// ---- throwing the spear ----

const HOLD = { upHeld: true };
/** Red's buttons to hold up, aim for `aim` ticks and throw. */
const thrower = (d, aim) => { const f = d.fighters[0]; return !f.armed ? {} : f.state === 'throw' && f.t >= aim - 1 ? { ...HOLD, ...A } : HOLD; };
/** Red throws after aiming for `aim` ticks; `blue(t)` is Blue's input t ticks after that. */
function lob(aim, { gap = 100, options, hurt = {}, blue = () => ({}), guard = 1, bare = false } = {}) {
  const d = duel(gap, options);
  Object.assign(d.fighters[1], { guard, armed: !bare });
  Object.assign(d.fighters[0], hurt);
  const ev = [];
  let gone = null;
  for (let i = 0; i < aim + 260 && d.phase === 'fight'; i++) {
    const now = d.step(thrower(d, aim), gone === null ? {} : blue(i - gone));
    if (has(now, 'throw')) gone = i;
    ev.push(...now.map((e) => ({ ...e, at: gone === null ? -1 : i - gone, tick: i })));
  }
  return [d, ev];
}
const struck = (ev) => ev.find((e) => (e.type === 'hit' || e.type === 'wound') && e.who === 1);
/** How long to aim to hit someone standing `gap` away with nothing to stop it, or undefined if no throw can. */
const aimFor = (gap, options, hurt) => {
  for (let aim = TUNE.throwReady; aim < 60; aim++) if (struck(lob(aim, { gap, options, hurt, bare: true })[1])) return aim;
};
const BEST = Math.round(TUNE.throwStart + TUNE.throwSwing / 6); // 45 degrees

test('a spear can be thrown from anywhere, and reaches well past where a round starts, but not for ever', () => {
  for (const options of [undefined, W]) {
    for (const gap of [TUNE.minGap, 60, 80, ARENA.startGap, 150, 180]) assert.ok(aimFor(gap, options), `gap ${gap}`);
    for (const gap of [220, TUNE.maxGap]) {
      assert.equal(aimFor(gap, options), undefined, `gap ${gap}`);
      const [d, ev] = lob(BEST, { gap, options });       // the best arm in the world
      assert.ok(has(ev, 'throw') && has(ev, 'stick'), 'it is let go, and falls short');
      assert.ok(d.spears[0].at < d.fighters[1].x);
    }
  }
});

test('the longer the aim, the further it goes, up to a point', () => {
  const reach = (aim) => { const [d] = lob(aim, { gap: TUNE.maxGap }); return d.spears[0].at - d.fighters[0].x; };
  const [quick, more, best, over] = [TUNE.throwReady, 20, BEST, BEST + 25].map(reach);
  assert.ok(quick < more - 20 && more < best - 10 && over < best - 20, `${[quick, more, best, over]}`);
});

test('wounds and lost breath shorten the throw', () => {
  const reach = (hurt) => { const [d] = lob(BEST, { gap: 250, hurt }); return d.spears[0].at - d.fighters[0].x; };
  const fresh = reach({});
  const [body, legs, spent] = [reach({ body: 1, wound: 'mid' }), reach({ legs: 1, wound: 'low' }), reach({ winded: true, bpm: 178 })];
  for (const n of [body, legs, spent]) assert.ok(n < fresh - 8, `${n} of ${fresh}`);
  assert.ok(reach({ body: 1, wound: 'mid', winded: true, bpm: 178 }) < Math.min(body, spent) - 8);
});

test('most angles miss, and even up close it is slower than any thrust', () => {
  for (const gap of [60, 90, 110, 150]) {
    let hits = 0; let tries = 0;
    for (let aim = TUNE.throwReady; aim < 2 * TUNE.throwSwing; aim++, tries++) {
      const hit = struck(lob(aim, { gap })[1]);
      if (!hit) continue;
      hits++;
      assert.ok(hit.tick > TUNE.woundWindup[2] + 6, `lands after ${hit.tick}`);
    }
    assert.ok(hits > 0 && hits / tries < 0.3, `gap ${gap}: ${hits} of ${tries}`);
  }
});

test('in wounds mode a throw never kills a fresh knight outright, unless it drops on them from the sky', () => {
  const seen = new Set();
  for (const gap of [60, 80, 110, 150, 180]) for (let aim = TUNE.throwReady; aim < 90; aim++) {
    const [d, ev] = lob(aim, { gap, options: W, bare: true });
    const e = struck(ev);
    if (!e) continue;
    seen.add(e.type === 'hit' ? 'kill' : e.kind);
    if (e.type === 'hit') assert.ok(e.how === 'sky' && aim > 40 && e.tick > 90, 'and that takes an age');
  }
  assert.deepEqual([...seen].sort(), ['kill', 'low', 'mid']);
});

test('it finishes a knight who is already wounded', () => {
  const d = duel(100, W);
  Object.assign(d.fighters[1], { body: 1, wound: 'mid', armed: false });
  let aim = aimFor(100, W);
  while (struck(lob(aim, { options: W, bare: true })[1]).kind !== 'mid') aim++;
  const ev = [];
  for (let i = 0; i < 100 && d.phase === 'fight'; i++) ev.push(...d.step(thrower(d, aim), {}));
  assert.equal(ev.find((e) => e.type === 'hit')?.how, 'thrown');
});

test('a wounding throw drives them back and tears loose between the knights', () => {
  const [d, ev] = lob(aimFor(110, W), { gap: 110, options: W, bare: true });
  assert.ok(has(ev, 'wound'));
  const [a, b] = d.fighters;
  assert.ok(b.x - a.x > 125, 'driven back');
  const { at } = d.spears[0] ?? { at: a.x + 40 };
  assert.ok(at > a.x + 20 && at < b.x - 20);
});

test('a flat throw is met at its own height; a lob needs the spear up', () => {
  const heights = new Set();
  for (const gap of [80, 120]) for (let aim = TUNE.throwReady; aim < 75; aim++) {
    if (!struck(lob(aim, { gap, bare: true })[1])) continue;
    const stopped = [0, 1, 2].map((guard) => has(lob(aim, { gap, guard })[1], 'deflect'));
    assert.equal(stopped.filter(Boolean).length, 1, `released at ${aim}`); // exactly one height answers it
    heights.add(stopped.indexOf(true));
  }
  assert.equal(heights.size, 3);
});

test('straight up comes down on your own head, unless you move; straight down is at your feet', () => {
  const top = TUNE.throwStart + TUNE.throwSwing / 2;
  const [d, own] = lob(top, { gap: 250 });
  assert.equal(own.find((e) => e.type === 'hit')?.who, 0);
  assert.equal(d.winner, 1);
  const e = duel(250);
  const ev = [];
  for (let i = 0; i < top + 180; i++) ev.push(...e.step(e.fighters[0].armed ? thrower(e, top) : { left: true }, {}));
  assert.ok(has(ev, 'throw') && !has(ev, 'hit'));
  const f = duel(250);
  const down = [];
  const feet = TUNE.throwStart + TUNE.throwSwing * 1.5;
  for (let i = 0; i < feet + 120; i++) down.push(...f.step(has(down, 'throw') ? {} : thrower(f, feet), {}));
  assert.ok(has(down, 'stick') && has(down, 'pickup') && f.fighters[0].armed);
});

test('stepping aside, meeting it, or a timed dodge all save you', () => {
  const aim = aimFor(130);
  const at = struck(lob(aim, { gap: 130, bare: true })[1]).at;
  const go = (more) => lob(aim, { gap: 130, ...more })[1];
  const right = [0, 1, 2].find((guard) => has(go({ guard }), 'deflect'));
  assert.equal(go({ guard: right }).find((e) => e.type === 'deflect').clean, false);
  const [from, press] = right === 0 ? [1, 'down'] : [right - 1, 'up'];
  const [d, late] = lob(aim, { gap: 130, guard: from, blue: (t) => ({ [press]: t === at - 5 }) });
  assert.equal(late.find((e) => e.type === 'deflect').clean, true);
  assert.ok(d.spears[0].at > d.fighters[1].x, 'swatted behind them');
  assert.ok(!struck(go({ guard: from, blue: (t) => ({ dodge: t === at - 4 }) })));
  assert.ok(!struck(go({ guard: from, blue: () => ({ right: true }) })), 'backing off from the edge of its reach');
});

test('every spear comes down where a knight can reach it', () => {
  // From mid-field and with the far wall close, at every distance.
  for (const foe of [306, ARENA.right]) for (const gap of [TUNE.maxGap, 206, 106, 56]) for (let aim = TUNE.throwReady; aim < 170; aim += 4) {
    const d = duel(200);
    const x = foe - gap;
    d.fighters[0].x = x;
    d.fighters[1].x = foe;
    const still = () => Object.assign(d.fighters[1], { state: 'dodge', len: 999, t: 1, x: foe }); // out of the way, and staying put
    for (let i = 0, gone = false; i < aim + 180; i++) { still(); gone = has(d.step(gone ? {} : thrower(d, aim), {}), 'throw') || gone; }
    if (d.fighters[0].state === 'dead') continue; // straight up, and down on their own head
    if (d.fighters[0].armed) continue;  // planted at their own feet, and picked up again
    assert.equal(d.spears[0].state, 'stuck');
    const { at } = d.spears[0];
    assert.ok(at > x && at <= ARENA.right + TUNE.pickupReach && at <= x + TUNE.maxGap + TUNE.pickupReach, `lands at ${at}`);
  }
});

test('nobody can back out of sight, but the fight can go anywhere', () => {
  const d = duel(100);
  const flee = [{ left: true }, { right: true }];
  for (let i = 0; i < 900; i++) { d.step(...flee); assert.ok(d.gap <= TUNE.maxGap + 1e-9); }
  assert.equal(d.gap, TUNE.maxGap);
  assert.equal(d.fighters[0].x + d.fighters[1].x, 320, 'both give up the same ground');
  // One stands still: the other cannot leave.
  const { x } = d.fighters[0];
  for (let i = 0; i < 60; i++) d.step({ left: true }, {});
  assert.equal(d.fighters[0].x, x);
  // Chased, they can go all the way to the wall.
  for (let i = 0; i < 1500; i++) d.step({ left: true }, { left: true });
  assert.equal(d.fighters[0].x, ARENA.left);
  assert.equal(d.gap, TUNE.minGap);
});

test('letting go of up calls it off, whenever you like, and a thrust can follow at once', () => {
  for (const held of [25, 45, 90, 200]) {
    const d = duel(56);
    d.fighters[1].guard = 2;
    const ev = run(d, held + 60, { [held + 2]: [A, {}], ...Object.fromEntries(Array.from({ length: held }, (_, i) => [i, [HOLD, {}]])) });
    const order = types(ev).filter((t) => ['throwing', 'fake', 'throw', 'windup', 'hit'].includes(t));
    assert.deepEqual(order, ['throwing', 'fake', 'windup', 'hit'], `held ${held}`);
  }
});

test('a thrust pressed just before the arm is ready still throws, even if up is let go', () => {
  const d = duel(110);
  const ev = [];
  for (let i = 0, asked = false; i < 60; i++) {
    const now = d.fighters[0].state === 'throw' && !asked;
    ev.push(...d.step(asked ? {} : now ? { ...HOLD, ...A } : HOLD, {}));
    asked ||= now;
  }
  assert.ok(has(ev, 'throw') && !has(ev, 'fake'));
});

test('a tap of up is only a raised spear, and so is holding it while a thrust is coming', () => {
  assert.ok(!has(run(duel(100), 60, Object.fromEntries(Array.from({ length: TUNE.throwHold - 4 }, (_, i) => [i, [HOLD, {}]]))), 'throwing'));
  for (const start of [0, 5, 10, 14]) {
    const d = duel(60, W);
    d.fighters[1].guard = 2;
    const ev = [];
    for (let i = 0; i < 45; i++) ev.push(...d.step({ up: i === start, upHeld: i >= start }, i === 0 ? A : {}));
    assert.ok(has(ev, 'block') || has(ev, 'parry'), `raised at ${start}: ${types(ev)}`);
    assert.ok(!has(ev, 'throwing'), `raised at ${start}`);
  }
});

test('up still held after a bind does not start a throw', () => {
  const d = duel(70);
  assert.ok(has(run(d, 12, {}, [{ right: true }, { left: true }]), 'bind'));
  const ev = [];
  for (let i = 0; i < 160; i++) ev.push(...d.step({ attack: d.bind && i % 5 === 0 }, i > 20 ? HOLD : {}));
  assert.ok(!has(ev, 'throwing'), types(ev).join());
});

test('aiming leaves you open to a thrust', () => {
  const d = duel(150);
  d.fighters[1].guard = 2;
  const ev = run(d, 140, { 100: [HOLD, A] }, [HOLD, { left: true }]);
  assert.equal(ev.find((e) => e.type === 'hit')?.who, 0);
});

test('without a spear you cannot thrust, block or bind, but can run, dodge and pick it up', () => {
  const aim = aimFor(100);
  const right = [0, 1, 2].find((guard) => has(lob(aim, { guard })[1], 'deflect'));
  const [d] = lob(aim, { guard: right });
  const [a, b] = d.fighters;
  assert.equal(d.spears[0].state, 'flat');
  assert.ok(d.spears[0].at > a.x + 20 && d.spears[0].at < b.x - 20, 'lies between them');
  assert.ok(!has(run(d, 30, { 0: [A, {}] }), 'windup'));
  assert.ok(!has(run(d, 60, {}, [HOLD, {}]), 'throwing'));
  run(d, 12); // the helmet goes back on
  assert.ok(has(run(d, 30, { 0: [{ dodge: true }, {}] }), 'dodge'));
  const x = a.x;
  run(d, 16, {}, [IN[0], {}]);
  assert.ok(a.x - x > 16 * TUNE.walkForward);
  assert.ok(has(run(d, 150, {}, [IN[0], {}]), 'pickup') && a.armed && d.spears.length === 0);
  assert.ok(has(run(d, 40, { 0: [A, {}] }), 'windup'));

  const e = duel(60);
  e.fighters[0].armed = false;
  assert.ok(has(run(e, 40, { 0: [{}, A] }), 'hit'), 'same height, but nothing to block with');
});

test('a spear in the air can still avenge its thrower', () => {
  const aim = aimFor(100);
  const d = duel(100);
  d.fighters[1].armed = false;
  while (d.fighters[0].armed) d.step(thrower(d, aim), {});
  run(d, 3);
  d.endRound([d.fighters[0]]);
  assert.equal(d.fighters[1].wins, 1);
  run(d, 150);
  assert.equal(d.winner, 'both');
  assert.deepEqual(d.fighters.map((f) => f.wins), [0, 0]);
});

test('two unarmed knights can always get at a spear lying between them', () => {
  for (const at of [150, 157, 163]) {
    const d = duel(120);
    for (const f of d.fighters) f.armed = false;
    d.spears = [0, 1].map((side) => ({ side, dir: side ? -1 : 1, state: 'flat', x: at, y: 1, a: 0, t: 0, at }));
    assert.ok(has(run(d, 200, {}, [{ right: true }, { left: true }]), 'pickup'), `spear at ${at}`);
  }
});

// ---- the crowd's favour ----

/** Runs a fight on two rules for what to press, and returns every event with its tick. */
function watch(red, blue, ticks = 2400, gap = 100) {
  const d = duel(gap, W);
  const ev = [];
  for (let i = 0; i < ticks && d.phase === 'fight'; i++) ev.push(...d.step(red(i, d), blue(i, d)).map((e) => ({ ...e, at: i })));
  return [d, ev];
}
const rest = () => ({});

test('backing away from a knight who comes on loses favour, and only the shy one is pelted', () => {
  const [d, ev] = watch(() => ({ left: true }), () => ({ left: true }), 700);
  const thrown = ev.filter((e) => e.type === 'pelt');
  assert.ok(thrown.length > 0 && thrown.every((e) => e.who === 0));
  assert.ok(thrown[0].at > 400, `not before ${thrown[0].at}`);
  assert.ok(d.fighters[1].favor > 0 && d.fighters[0].favor < 0);
});

test('a stalemate ends up with vegetables; if nobody is worse, both get them', () => {
  const [, ev] = watch(rest, rest, 1200);
  const thrown = ev.filter((e) => e.type === 'pelt');
  assert.deepEqual(thrown.map((e) => e.who), [0, 1]);
  assert.ok(thrown[0].at > 800, 'the crowd is patient');
  const [, other] = watch((i) => (i % 200 === 0 ? { left: i % 400 === 0, right: i % 400 !== 0, attack: 1 } : {}), rest, 1200, 80);
  assert.ok(other.filter((e) => e.type === 'pelt').every((e) => e.who === 1), 'one of them is trying');
});

/** One rotten thing thrown at Red, who does `red(ticks since)`. Before that he does `before`. Did it hit? */
const pelt = (k, red = () => ({}), before = {}) => {
  const d = duel(200, W);
  d.t = k * 7;
  run(d, 3, {}, [before, {}]);
  d.fighters[0].favor = TUNE.pelted;
  const ev = [];
  let since = -1;
  for (let i = 0; i < 90; i++) {
    const now = d.step(since < 0 ? before : red(since), {});
    if (since >= 0 || has(now, 'pelt')) since++;
    ev.push(...now);
  }
  const splats = ev.filter((e) => e.type === 'splat');
  assert.equal(splats.length, 1);
  assert.equal(splats[0].who, 0);
  return splats[0].hit;
};
const pelts = (red, before) => Array.from({ length: 60 }, (_, k) => pelt(k, red, before)).filter(Boolean).length;

test('something rotten often hits a knight who just stands there, and never one who gets out of the way', () => {
  const still = pelts();
  assert.ok(still > 25 && still < 55, `${still} of 60`);
  for (const way of ['left', 'right']) assert.equal(pelts((t) => (t > 20 ? { [way]: true } : {})), 0, `steps ${way} a third of a second later`);
  assert.equal(pelts((t) => ({ dodge: t === TUNE.peltFlight - 6 })), 0);
});

test('some throw ahead of a knight who keeps backing off, but there is always a way out on foot', () => {
  const back = { left: true };
  const kept = pelts(() => back, back);
  assert.ok(kept > 8 && kept < 32, `${kept} of 60`);
  for (let k = 0; k < 60; k++) {
    const ways = [() => back, (t) => (t > 20 ? { right: true } : back), (t) => (t > 20 ? {} : back)].map((red) => pelt(k, red, back));
    assert.ok(ways.includes(false), `throw ${k} can be walked away from`);
  }
});

test('it stuns, and a stunned knight cannot block', () => {
  const d = duel(56, W);
  Object.assign(d.fighters[0], { state: 'splat', t: 0, len: TUNE.splat });
  assert.ok(has(run(d, 40, { 0: [{}, A] }), 'wound'));
});

test('a few steps back cost nothing, and coming forward soon after makes up for them', () => {
  const back = [{ left: true }, {}];
  const d = duel(100, W);
  const f = d.fighters[0];
  run(d, TUNE.giveGround, {}, back);
  assert.ok(f.favor === 0 && f.given === TUNE.giveGround);
  run(d, 45, {}, [{ right: true }, {}]);
  assert.equal(f.given, 0);
  run(d, 1, {}, [{ left: true }, {}]);
  assert.ok(f.favor > 0);
  // One step forward now and then is not enough to run away on.
  const [away] = watch((i) => (i % 60 < 4 ? { right: true } : { left: true }), (i, { gap }) => (gap > 100 ? { left: true } : {}), 700);
  assert.ok(away.fighters[0].favor < TUNE.scorned);
  // A thrust in reach clears the slate.
  const e = duel(60, W);
  e.fighters[0].given = 170;
  run(e, 3, { 0: [A, {}] });
  assert.equal(e.fighters[0].given, 0);
});

test('trying, or catching your breath, or having no spear, is not shyness', () => {
  const [tries, ev] = watch(() => ({ left: true }), rest, 240);
  assert.ok(tries.fighters[0].favor < 0 && ev.length === 0);
  for (const why of [{ winded: true, bpm: 178 }, { armed: false }]) {
    const d = duel(100);
    Object.assign(d.fighters[0], why);
    run(d, 240, {}, [{ left: true }, {}]);
    assert.equal(d.fighters[0].favor, 0);
  }
  const d = duel(60);
  d.fighters[0].favor = -500;
  run(d, 20, { 0: [A, {}] });
  assert.ok(d.fighters[0].favor > -420);
  const far = duel(200);
  far.fighters[0].favor = -500;
  run(far, 20, { 0: [A, {}] });
  assert.ok(far.fighters[0].favor <= -500, 'stabbing the air from across the field fools nobody');
});

test('ordinary fights hardly ever come to vegetables', () => {
  let thrown = 0;
  for (let i = 1; i <= 120; i++) {
    const d = duel(110, W);
    const styles = ['balanced', 'aggressive', 'defensive', 'patient'];
    const bots = [makeBot(0, i, styles[i % 4]), makeBot(1, i + 77, styles[(i >> 2) % 4])];
    for (let t = 0; t < 7200 && d.phase === 'fight'; t++) thrown += d.step(bots[0](d), bots[1](d)).filter((e) => e.type === 'pelt').length;
  }
  assert.ok(thrown <= 3, `${thrown}`);
});

// ---- the battle cry, and a round that drags on ----

const CRY = { cry: true };
/** Red shouts, and waits until he could do it again. */
const shout = (d, wait = TUNE.cry + TUNE.cryRest + 2) => run(d, wait, { 0: [CRY, {}] });

test('a battle cry wins favour once it is out, and less each time, until they are sick of it', () => {
  const d = duel(200);
  const f = d.fighters[0];
  const got = [];
  for (let i = 0; i < 5; i++) { f.idle = 0; const was = f.favor; const ev = shout(d); got.push([ev.find((e) => e.type === 'heard').how, f.favor - was]); }
  assert.deepEqual(got.map(([how]) => how), ['cheer', 'cheer', 'again', 'again', 'again']);
  assert.ok(got[0][1] > got[1][1] && got[1][1] > 0 && got[2][1] <= 0 && got[4][1] < 0, JSON.stringify(got));
});

test('a coward cannot shout their way back into favour, nor is shouting trying', () => {
  const d = duel(200);
  const f = d.fighters[0];
  f.favor = -200;
  f.idle = 250;
  const ev = shout(d, TUNE.cry);
  assert.equal(ev.find((e) => e.type === 'heard').how, 'talk');
  assert.ok(f.favor < -200 && f.idle > 250);
});

test('there is time to run someone down who shouts too close', () => {
  const d = duel(ARENA.startGap);
  d.fighters[1].guard = 2;
  const ev = [];
  for (let i = 0; i < TUNE.cry; i++) ev.push(...d.step(i ? {} : CRY, d.gap > 80 && d.fighters[1].state === 'guard' ? { sprint: -1 } : d.gap > 58 ? { left: true } : A));
  assert.ok(has(ev, 'hit') && !has(ev, 'heard'), types(ev).join());
});

test('it leaves you open, costs a little breath, and does nothing if cut short', () => {
  const d = duel(56);
  const ev = run(d, 60, { 0: [CRY, A] });
  assert.ok(has(ev, 'cry') && has(ev, 'hit') && !has(ev, 'heard'));
  const e = duel(200);
  shout(e, 5);
  assert.ok(e.fighters[0].bpm > TUNE.bpmRest);
  assert.ok(!has(run(e, 30, {}, [{ dodge: true, attack: true, up: true }, {}]), 'windup'), 'no taking it back');
});

test('fighting never costs favour won by a cry, and a cry never brings on a vegetable', () => {
  const d = duel(200);
  d.fighters[0].favor = TUNE.favorMost;
  const ev = shout(d);
  assert.ok(d.fighters[0].favor >= TUNE.favorLoved);
  const { favor } = d.fighters[0];
  d.tried(d.fighters[0]);
  assert.equal(d.fighters[0].favor, favor);
  assert.ok(!has(ev, 'pelt'));
});

/** Both knights stay content and out of reach; who has things thrown at them, and when? */
function late(from, ticks, favor = [200, 200], red = () => ({})) {
  const d = duel(200);
  d.t = from;
  const ev = [];
  d.fighters.forEach((f, i) => { f.favor = favor[i]; });
  for (let i = 0; i < ticks; i++) {
    d.fighters.forEach((f) => { f.idle = 0; });
    ev.push(...d.step(red(i), {}).map((e) => ({ ...e, at: d.t })));
    if (d.t < TUNE.riot[0][0]) assert.ok(!d.fighters.every((f) => f.state === 'splat'), 'never both at once');
  }
  return ev.filter((e) => e.type === 'pelt');
}

test('nothing is thrown at two willing knights until the round has dragged on, then one at a time, then it rains', () => {
  const thrown = late(0, 6300);
  assert.ok(thrown[0].at >= TUNE.fedUp, `first at ${thrown[0].at}`);
  const during = (a, b) => thrown.filter((e) => e.at >= a && e.at < b);
  const calm = during(0, 4200);
  assert.ok(calm.length >= 4 && calm.length <= 6, `${calm.length} before the riot`);
  const each = [0, 1].map((k) => calm.filter((e) => e.who === k).length);
  assert.ok(Math.abs(each[0] - each[1]) <= 1, `shared out: ${each}`);
  const [x, y, z] = [during(4200, 4800), during(4800, 5400), during(5400, 6000)].map((l) => l.length);
  assert.ok(x > 15 && y > 1.8 * x && z > 1.5 * y, `${x} ${y} ${z}`);
});

test('a long round is forgiven for as long as the spears keep meeting', () => {
  const rounds = (every) => { // contact this often, from the start
    const d = duel(200);
    const ev = [];
    let worst = 0;
    for (let i = 0; i < 9000; i++) {
      d.fighters.forEach((f) => { f.idle = 0; });
      if (every && i % every === 0) d.emit('block');
      ev.push(...d.step({}, {}));
      worst = Math.max(worst, d.due);
    }
    return { pelts: ev.filter((e) => e.type === 'pelt').length, worst };
  };
  const [busy, idle, now] = [rounds(200), rounds(0), rounds(900)];
  assert.ok(busy.worst < TUNE.riot[0][0], `never a riot: ${busy.worst}`);
  assert.ok(busy.pelts >= 10 && busy.pelts <= 30, `still the odd cabbage: ${busy.pelts}`);
  assert.ok(idle.worst >= 8900 && idle.pelts > 200);
  assert.ok(now.worst > TUNE.riot[2][0], 'a swing now and then fools nobody');
});

test('a riot dies down again if they start fighting in earnest', () => {
  const d = duel(200);
  d.t = TUNE.riot[1][0];
  for (let i = 0; i < 1800; i++) { if (i % 120 === 0) d.emit('parry'); d.step({}, {}); }
  assert.ok(d.due < TUNE.riot[0][0], `${d.due}`);
});

test('in the riot everything flies, all over the place, and the same for both sides', () => {
  const kinds = new Set();
  const where = [];
  const mirror = (i) => ({ ...i, left: i.right, right: i.left });
  const [m, n] = [duel(100, W), duel(100, W)];
  let seed = 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  m.t = n.t = 4100;
  m.fighters[0].favor = n.fighters[1].favor = 10; // or it comes down to a coin
  const held = [{}, {}];
  for (let i = 0; i < 2600 && m.phase === 'fight'; i++) {
    for (const h of held) if (rnd() < 0.05) { h.left = rnd() < 0.4; h.right = !h.left && rnd() < 0.6; }
    for (const e of m.step(...held)) {
      if (e.type === 'splat') kinds.add(e.kind);
      if (e.type === 'pelt') where.push(m.pelts.at(-1).x);
    }
    n.step(mirror(held[1]), mirror(held[0]));
    for (const k of [0, 1]) {
      assert.equal(m.fighters[k].x, 320 - n.fighters[1 - k].x, `tick ${i}`);
      assert.equal(m.fighters[k].state, n.fighters[1 - k].state);
    }
  }
  assert.equal(kinds.size, TUNE.peltKinds);
  assert.ok(Math.max(...where) - Math.min(...where) > 150);
});

test('the riot slows you down but never pins you', () => {
  for (let k = 0; k < 12; k++) {
    const d = duel(200, W);
    d.t = 5400 + k * 13;
    let stunned = 0; let ticks = 0;
    // Red simply walks at Blue, dodging nothing.
    while (d.gap > 60 && ticks++ < 900) { d.step({ right: true }, {}); stunned += d.fighters[0].state === 'splat'; }
    assert.ok(ticks < 360, `there after ${ticks}`);
    assert.ok(stunned / ticks < 0.4, `${stunned} of ${ticks} stunned`);
  }
});

test('whoever the crowd likes better is spared at first, but not for ever', () => {
  for (const loved of [0, 1]) {
    const thrown = late(3290, 900, loved ? [200, 360] : [360, 200]);
    assert.equal(thrown[0].who, 1 - loved);
    assert.ok(thrown.some((e) => e.who === loved));
  }
});

// ---- sprinting ----

const RUN = { sprint: 1 };
const BACK = { sprint: -1 };

test('two quick taps the same way make a sprint; slow, mixed or third taps do not', () => {
  const tap = doubleTap();
  assert.equal(tap('right', 0), 0);
  assert.equal(tap('right', 150), 1);
  assert.equal(tap('right', 250), 0);
  assert.equal(tap('left', 300), 0);
  assert.equal(tap('left', 800), 0);
  assert.equal(tap('left', 950), -1);
});

test('a sprint beats walking both ways, but running in is faster than backing off', () => {
  const moved = (input, hold) => { const d = duel(200); run(d, TUNE.sprintTicks, { 0: [input, {}] }, [hold, {}]); return Math.abs(d.fighters[0].x - 60); };
  const [charge, retreat] = [moved(RUN, {}), moved(BACK, {})];
  assert.ok(charge > 1.8 * moved({}, { right: true }));
  assert.ok(retreat > 1.8 * moved({}, { left: true }));
  assert.ok(charge > retreat);
});

test('armour is heavy: three sprints back nearly wind you, two charges do not quite, and then you cannot', () => {
  const goes = (ways) => { const d = duel(200); return ways.map((way) => has(run(d, TUNE.sprintTicks + 2, { 0: [{ sprint: way }, {}] }), 'winded')); };
  assert.deepEqual(goes([-1, -1, -1, -1]), [false, false, false, true]);
  assert.deepEqual(goes([1, 1, 1]), [false, false, true]);
  const d = duel(200);
  d.fighters[0].winded = true;
  d.fighters[0].bpm = 170;
  assert.ok(!has(run(d, 3, { 0: [RUN, {}] }), 'sprint'));
});

test('running fixes your spear height and leaves you open', () => {
  const d = duel(100);
  run(d, 12, { 0: [RUN, {}], 3: [{ up: true }, {}] });
  assert.equal(d.fighters[0].guard, 1);
  // Even at the same height, a thrust catches a runner, who cannot block.
  assert.ok(has(run(duel(96), 40, { 0: [{}, A], 6: [RUN, {}] }), 'hit'));
});

/** A charge from `gap`, a thrust `at` ticks into it, and Blue's guard and inputs. */
function lunge(gap, at, { guard = 1, height = 1, blue = () => ({}), ticks = 90, wounds = W } = {}) {
  const d = duel(gap, wounds);
  d.fighters[1].guard = guard;
  d.fighters[0].guard = height;
  const ev = [];
  for (let i = 0; i < ticks; i++) ev.push(...d.step(i === 0 ? RUN : i === at ? A : {}, blue(i, d)).map((e) => ({ ...e, at: i })));
  return [d, ev, ev.find((e) => e.type === 'surge') ? 'surge' : ev.find((e) => e.type === 'flub') ? 'flub' : 'plain'];
}

test('a thrust on the last step of a charge is a lunge; too early it is a clumsy one, too late an ordinary one', () => {
  const kinds = Array.from({ length: 34 }, (_, at) => at && lunge(280, at)[2]).slice(1);
  assert.ok(kinds.slice(0, 10).every((k) => k === 'flub'), kinds.join());
  assert.ok(kinds.filter((k) => k === 'surge').length >= 10 && kinds.filter((k) => k === 'surge').length <= 14, kinds.join());
  assert.equal(kinds.at(-1), 'plain');
  const far = (at) => { const [d] = lunge(280, at, { ticks: 60 }); return d.fighters[0].x; };
  assert.ok(far(16) > far(6) + 25 && far(16) > far(30) + 15);
  const [d] = lunge(280, 16, { ticks: 18 });
  assert.equal(d.fighters[0].len, TUNE.woundWindup[1], 'the wind-up is as long as ever');
});

test('a lunge goes through a block, without a wound, and leaves the spear in the grass', () => {
  for (const wounds of [W, false]) {
    const [d, ev] = lunge(110, 14, { ticks: 45, wounds });
    assert.ok(ev.some((e) => e.type === 'smash') && !ev.some((e) => ['block', 'wound', 'hit'].includes(e.type)));
    assert.ok(d.fighters[1].guard === 0 && d.fighters[1].wound === null && d.fighters[1].bpm > 85);
  }
  assert.ok(!lunge(110, 6, { ticks: 60 })[1].some((e) => e.type === 'smash'), 'not one that came too early');
});

test('a lunge that lands wounds and beats the spear down, but they can raise it in time for what comes next', () => {
  const [d, ev] = lunge(110, 14, { guard: 2, ticks: 45 });
  assert.ok(ev.some((e) => e.type === 'wound' && e.surge) && d.fighters[1].guard === 0);
  // Red follows with a thrust to the head, as soon as they can.
  const follow = (blue, guard) => {
    const e = duel(110, W);
    const seen = [];
    e.fighters[1].guard = guard;
    for (let i = 0; i < 160 && e.phase === 'fight'; i++) {
      const [f, g] = e.fighters;
      const hit = seen.some((x) => ['wound', 'smash'].includes(x.type));
      const red = i === 0 ? RUN : i === 14 ? A : !hit || f.state !== 'guard' ? {} : f.guard < 2 ? { up: i % 2 === 0 } : e.gap > 56 ? { right: true } : A;
      seen.push(...e.step(red, hit ? blue(i, g) : {}));
    }
    return seen.map((x) => x.type);
  };
  for (const guard of [1, 2]) {
    assert.ok(follow(() => ({}), guard).includes('hit'), 'those who do nothing are finished');
    const ready = follow((i, g) => (g.guard < 2 && i % 3 === 0 ? { up: true } : {}), guard);
    assert.ok(!ready.includes('hit') && (ready.includes('block') || ready.includes('parry')), ready.join());
  }
});

test('a lunge that is parried or dodged leaves you open for a long time', () => {
  const late = (i, { fighters: [f, g] }) => (f.state === 'windup' && f.len - f.t === 5 && g.guard !== f.guard ? { down: true } : {});
  const [d, ev] = lunge(110, 14, { guard: 2, blue: late, ticks: 45 });
  assert.ok(ev.some((e) => e.type === 'parry'));
  assert.equal(d.fighters[0].len, TUNE.stagger + TUNE.surgeOverrun);
  const [m, miss] = lunge(110, 14, { guard: 2, blue: (i, { fighters: [f] }) => ({ dodge: f.state === 'windup' && f.len - f.t === 4 }), ticks: 60 });
  assert.ok(!miss.some((e) => ['wound', 'smash', 'hit'].includes(e.type)) && miss.some((e) => e.type === 'dodge'));
  assert.ok(m.fighters[0].state === 'recover' && m.fighters[0].len === TUNE.recover + TUNE.surgeOverrun);
});

test('charging onto a matching spear locks it, with a small head start', () => {
  const d = duel(90);
  assert.ok(has(run(d, 25, { 0: [RUN, {}] }), 'bind'));
  assert.equal(d.bind.push, TUNE.bindRush);
  const both = duel(110);
  assert.ok(has(run(both, 25, { 0: [RUN, { sprint: -1 }] }), 'bind'));
  assert.equal(both.bind.push, 0);
  const apart = duel(90);
  apart.fighters[1].guard = 2;
  assert.ok(!has(run(apart, 40, { 0: [RUN, {}] }), 'bind'));
});

test('dodging too early is still safe, unless you are nose to nose', () => {
  for (const wounds of [false, true]) for (const height of [0, 1, 2]) for (let k = 1; k <= 14; k++) {
    const d = duel(54, { wounds });
    d.fighters[0].guard = height;
    d.fighters[1].guard = height === 1 ? 2 : 1;
    const ev = run(d, 50, { 0: [A, {}], [k]: [{}, { dodge: true }] });
    assert.ok(!has(ev, 'hit') && !has(ev, 'wound'), `height ${height}, tick ${k}`);
  }
});

/** Red thrusts from `gap` away, or does not; Blue dodges, and thrusts as soon as he can, low. */
function answered(gap, { thrust = true, at = 12, wait = 0 } = {}) {
  const d = duel(gap, W), [r, b] = d.fighters;
  let free = 0;
  const ev = [];
  for (let t = 0; t < 110; t++) {
    if (t > at && b.state === 'guard') free++;
    for (const e of d.step(t === 0 && thrust ? A : {}, t === at ? { dodge: true } : t === at + 1 ? { down: true } : free === 1 + wait ? A : {})) ev.push({ ...e, t, len: b.len, red: r.state, gap: d.gap });
  }
  return ev;
}

test('a thrust straight after a dodge that made theirs miss comes sooner, and makes up the ground', () => {
  const ev = answered(62), wind = ev.find((e) => e.type === 'windup' && e.who === 1), hit = ev.find((e) => e.type === 'wound');
  assert.ok(has(ev, 'answer') && !ev.some((e) => e.type === 'wound' && e.who === 1));
  assert.equal(wind.len, TUNE.woundWindup[0] - TUNE.answerSooner);
  assert.ok(hit && hit.who === 0, 'it gets there');
  assert.ok(wind.gap > TUNE.spearReach + TUNE.strikeReach + 6, 'from where an ordinary one would not');
});

test('there is no answer without something to answer, nor long after it', () => {
  for (const how of [{ thrust: false }, { wait: TUNE.answerWithin }]) {
    const ev = answered(62, how), wind = ev.find((e) => e.type === 'windup' && e.who === 1);
    assert.ok(has(ev, 'dodge') && !has(ev, 'answer'));
    assert.equal(wind.len, TUNE.woundWindup[0]);
  }
  assert.ok(!has(answered(110), 'answer'), 'it was never going to reach them');
});

test('the dodge gives up less ground than backing off', () => {
  const moved = (input) => { const d = duel(200); run(d, 22, { 0: [input, {}] }); return 60 - d.fighters[0].x; };
  assert.ok(moved({ dodge: true }) < 0.65 * moved(BACK));
});

test('an open wound slowly tires you, two of them faster, but one alone never robs you of breath for good', () => {
  const settle = (wounds, seconds) => {
    const d = new Duel({ wounds: true });
    d.setPhase('fight');
    Object.assign(d.fighters[0], wounds);
    for (let i = 0; i < seconds * 60; i++) { d.fighters[0].state === 'splat' || d.act(d.fighters[0], {}, false); }
    return d.fighters[0].bpm;
  };
  const [mid, low, none] = [{ body: 1, wound: 'mid' }, { legs: 1, wound: 'low' }, {}];
  assert.equal(settle(none, 300), TUNE.bpmRest);
  assert.ok(settle(mid, 1) < TUNE.bleedRest + 2, 'it is slow');
  assert.ok(settle(low, 30) > TUNE.bpmRest + 20);
  assert.ok(settle(mid, 10) > settle(mid, 2) + 5);
  const both = { body: 1, legs: 1, wound: 'low' };
  assert.ok(settle(both, 15) > settle(mid, 15) + 10);
  for (const one of [mid, low]) {
    assert.ok(settle(one, 300) < TUNE.recovered, 'one wound: always a way back');
  }
  assert.ok(settle(both, 300) > TUNE.recovered && settle(both, 300) < TUNE.winded, 'tired for good, but not by that alone winded');
});

test('knights killed through the body go in many ways, never the same twice running, and alike for both sides', () => {
  const kill = (d, loser, height) => {
    d.setPhase('fight');
    d.fighters[1 - loser].guard = height;
    d.endRound([d.fighters[loser]]);
    const { fate } = d.fighters[loser];
    d.nextRound();
    return fate.way;
  };
  const seen = {};
  for (const wounds of [true, false]) {
    const [d, m] = [new Duel({ wounds }), new Duel({ wounds })];
    let last;
    for (let i = 0; i < 300; i++) {
      d.t = m.t = i * 37 % 900;
      const way = kill(d, 0, i % 2);
      assert.equal(kill(m, 1, i % 2), way);
      assert.notEqual(way, last);
      last = way;
      seen[way] = (seen[way] ?? 0) + 1;
    }
    const heads = {};
    for (let i = 0; i < 300; i++) { d.t = i * 7; const way = kill(d, 0, 2); heads[way] = (heads[way] ?? 0) + 1; }
    assert.ok(heads.head > 130 && heads.spike > 40 && heads.pry > 40 && !heads.pole, `nearly half keep the spear: ${JSON.stringify(heads)}`);
  }
  assert.deepEqual(Object.keys(seen).sort(), ['arm', 'boot', 'classic', 'flung', 'fold', 'kneel', 'run', 'sit']);
  const { arm, boot, ...usual } = seen;
  assert.ok(boot > 20, 'only ever from a blow to the middle, so half as often');
  assert.ok(arm >= 5 && arm < 45, `an arm comes off only now and then: ${arm} of 600`);
  for (const n of Object.values(usual)) assert.ok(n > 50, JSON.stringify(seen));
  const d = new Duel();
  for (let i = 0; i < 40; i++) { d.fighters[0].armed = false; assert.notEqual(kill(d, 0, 1), 'kneel', 'nothing to lean on'); }
});

test('a spear is only hauled out by someone who thrust it, lived, and is on their feet', () => {
  const ways = (height, { dead = 1, how, me = {}, them = {} } = {}) => {
    const seen = new Set();
    for (let i = 0; i < 400; i++) {
      const d = duel(56, W);
      Object.assign(d.fighters[0], { guard: height }, me);
      Object.assign(d.fighters[1], them);
      d.t = i * 7;
      d.endRound(dead === 2 ? [...d.fighters] : [d.fighters[1]], height, how);
      seen.add(d.fighters[1].fate.way);
    }
    return seen;
  };
  assert.ok(ways(2).has('pry') && !ways(2).has('boot'));
  assert.ok(ways(1).has('boot') && !ways(1).has('pry'));
  const never = [ways(0), ...[1, 2].flatMap((h) => [ways(h, { dead: 2 }), ways(h, { how: 'thrown' }), ways(h, { how: 'own' }), ways(h, { me: { legs: 3 } }), ways(h, { them: { legs: 3 } })])];
  for (const seen of never) assert.ok(!seen.has('pry') && !seen.has('boot'), [...seen].join());
});

test('the drawings of a spear being hauled out keep time with each other, and are done before the next round', () => {
  const { moves } = JSON.parse(readFileSync(new URL('../public/assets/moves.json', import.meta.url), 'utf8'));
  for (const way of HAULED) {
    const [dead, by] = [moves[`die_${way}`].ticks, moves[way].ticks];
    const both = way === 'pry' ? 9 : 11;
    assert.deepEqual(by.slice(0, both), dead.slice(0, both));
    assert.ok(dead.slice(0, both).reduce((a, b) => a + b) < TUNE.overTicks - 70, 'time to raise it afterwards');
  }
});

test('an arm only ever comes off as somebody dies, from a thrust to the body, and likelier from a lunge', () => {
  const tally = (height, surge, set = {}, how) => {
    let n = 0;
    for (let i = 0; i < 1000; i++) {
      const d = duel(56, W);
      Object.assign(d.fighters[1], set);
      Object.assign(d.fighters[0], { surge, guard: height });
      d.t = i * 7;
      d.endRound([d.fighters[1]], height, how);
      if (d.fighters[1].fate.way === 'arm') { n++; assert.equal(d.fighters[1].state, 'dead'); assert.equal(d.events.find((e) => e.type === 'hit').way, 'arm'); }
    }
    return n;
  };
  const [plain, lunge] = [tally(1, false), tally(1, true)];
  assert.ok(plain > 40 && plain < 110, `${plain}`);
  assert.ok(lunge > 190 && lunge < 310, `${lunge}`);
  assert.equal(tally(0, true) + tally(2, true) + tally(1, true, { legs: 3 }) + tally(1, true, {}, 'thrown'), 0);
});

test('a knight with no spear who tries to thrust begs instead, and is never held to it', () => {
  const d = duel(120, W);
  const f = d.fighters[0];
  f.armed = false;
  const first = run(d, 5, { 0: [A, {}] });
  assert.equal(first.filter((e) => e.type === 'beg').length, 1);
  assert.ok(!has(first, 'windup') && f.begging && f.state === 'guard');
  assert.equal(run(d, 60, {}, [A, {}]).filter((e) => e.type === 'beg').length, 0, 'mashing does not repeat it at once');
  const x = f.x;
  run(d, 1, {}, [{ left: true }, {}]);
  assert.ok(!f.begging && f.x < x, 'any step ends it');
  run(d, 120);
  assert.ok(has(run(d, 3, { 0: [A, {}] }), 'beg') && f.begging);
  assert.ok(has(run(d, 3, { 0: [{ dodge: true }, {}] }), 'dodge') && !f.begging);
  const armed = duel(120, W);
  assert.ok(!has(run(armed, 20, { 0: [A, {}] }), 'beg'));
});

test('nobody lunges winded, nor when the run itself is what winds them', () => {
  const from = (bpm, winded = false) => {
    const d = duel(280, W);
    Object.assign(d.fighters[0], { bpm, winded });
    return run(d, 60, { 0: [RUN, {}], 14: [A, {}] }).map((e) => e.type);
  };
  assert.ok(from(TUNE.bpmRest).includes('surge'));
  assert.ok(from(120).includes('surge'), 'tired is not winded');
  const spent = from(130);
  assert.ok(spent.includes('sprint') && spent.includes('winded') && spent.includes('flub') && !spent.includes('surge'));
  const out = from(170, true);
  assert.ok(!out.includes('sprint') && !out.includes('surge'));
});

// ---- throwing the helmet ----

/** Red, whose spear is behind Blue, takes off his helmet and throws it after `aim` ticks. `more`: what Blue does. */
function helmet(aim, { gap = 90, guard = 0, blue = () => ({}), ticks = 260, bare = false, x = null } = {}) {
  const d = duel(gap);
  if (x) Object.assign(d.fighters[0], { x });
  Object.assign(d.fighters[0], { armed: false });
  Object.assign(d.fighters[1], { guard, bare });
  const ev = []; let gone = null, stun = 0;
  for (let i = 0; i < ticks; i++) {
    const f = d.fighters[0];
    const now = d.step(gone !== null ? {} : f.state === 'heft' && f.t >= aim - 1 ? { ...HOLD, ...A } : HOLD, gone === null ? {} : blue(i - gone, d));
    if (has(now, 'lob')) gone = i;
    if (now.some((e) => e.type === 'clonk')) stun = d.fighters[now.find((e) => e.type === 'clonk').who].len;
    ev.push(...now);
  }
  return { d, ev, stun };
}
const aims = Array.from({ length: 70 }, (_, i) => TUNE.helmetReady + i);

test('without a spear the same buttons throw the helmet, once, and it stuns but never wounds', () => {
  const hit = aims.map((aim) => helmet(aim)).filter(({ ev }) => has(ev, 'clonk'));
  assert.ok(hit.length > 5, `${hit.length} aims hit`);
  for (const { d, ev } of hit) {
    assert.ok(d.fighters[0].bare && d.fighters[0].flung && !d.fighters[1].bare);
    assert.ok(!has(ev, 'wound') && !has(ev, 'hit') && d.fighters[1].body + d.fighters[1].legs === 0);
    assert.equal(types(ev).filter((t) => t === 'lob').length, 1);
    assert.equal(d.helmets[0].state, 'still');
  }
  const { d } = hit[0];
  assert.ok(!has(run(d, 80, {}, [HOLD, {}]), 'hefting'), 'there is only one');
});

test('on the head it stuns for longer, and longest on a bare one', () => {
  const by = (options) => aims.map((aim) => helmet(aim, options)).filter(({ stun }) => stun).map(({ ev, stun }) => [ev.find((e) => e.type === 'clonk').height, stun]);
  const all = by({ gap: 60 }).concat(by({ gap: 75 }), by({ gap: 100 }));
  assert.ok(all.some(([h]) => h === 2) && all.some(([h]) => h < 2));
  for (const [h, stun] of all) assert.equal(stun, h === 2 ? TUNE.clonkHead : TUNE.clonk);
  assert.ok(by({ bare: true }).some(([h, stun]) => h === 2 && stun === TUNE.clonkBare));
});

test('a spear at the right height knocks it away, and a dodge lets it by', () => {
  const heads = aims.filter((aim) => helmet(aim).ev.some((e) => e.type === 'clonk' && e.height === 2));
  assert.ok(heads.length);
  for (const aim of heads) { const { ev } = helmet(aim, { guard: 2 }); assert.ok(has(ev, 'swat') && !has(ev, 'clonk')); }
  const at = (aim) => { const { ev } = helmet(aim, { blue: (t, d) => ({ dodge: d.helmets[0] && !d.helmets[0].passed && Math.abs(d.helmets[0].x - d.fighters[1].x) < 24 }) }); return !has(ev, 'clonk'); };
  assert.ok(heads.some(at));
});

test('it interrupts whatever they were doing, and there is time to fetch the spear', () => {
  const aim = aims.find((a) => helmet(a).ev.some((e) => e.type === 'clonk' && e.height === 2));
  const { d, ev } = helmet(aim, { blue: (t, duel) => (duel.helmets[0]?.passed === false && Math.abs(duel.helmets[0].x - duel.fighters[1].x) < 30 ? A : {}) });
  assert.ok(has(ev, 'windup') && has(ev, 'clonk') && !has(ev, 'strike'));
  assert.equal(d.phase, 'fight');
  assert.ok(TUNE.clonkHead > TUNE.pickup + 30);
});

test('letting go puts it back on, up still held from the spear does not take it off, and nobody on one knee can', () => {
  const d = duel(120);
  d.fighters[0].armed = false;
  assert.ok(has(run(d, 40, {}, [HOLD, {}]), 'hefting'));
  assert.ok(has(run(d, 30), 'fake'));
  assert.deepEqual([d.fighters[0].bare, d.fighters[0].state], [false, 'guard']);
  const e = duel(150), ev = [];
  for (let i = 0; i < 160; i++) { const f = e.fighters[0]; ev.push(...e.step(f.state === 'throw' && f.t === 20 ? { ...HOLD, ...A } : HOLD, {})); }
  assert.ok(has(ev, 'throw') && !has(ev, 'hefting'));
  const k = duel(120);
  Object.assign(k.fighters[0], { armed: false, legs: 3 });
  assert.ok(!has(run(k, 60, {}, [HOLD, {}]), 'hefting'));
});

test('thrown straight up, it comes down on whoever threw it', () => {
  const { ev } = helmet(TUNE.helmetReady + TUNE.throwSwing / 2, { ticks: 400, gap: 150 });
  assert.ok(ev.some((e) => e.type === 'clonk' && e.own && e.who === 0));
});

test('a spear to a bare head always kills: thrown away, or only in their hands', () => {
  for (const how of ['flung', 'heft']) for (let gap = 50; gap <= 72; gap++) {
    const d = duel(gap, W), red = d.fighters[0];
    red.armed = false;
    if (how === 'flung') red.bare = red.flung = true;
    else run(d, TUNE.throwHold + 14, {}, [HOLD, {}]);
    if (how === 'heft') assert.equal(red.state, 'heft');
    d.fighters[1].guard = 2;
    const ev = run(d, 70, { 0: [{}, A] }, [how === 'heft' ? HOLD : {}, {}]);
    assert.ok(!has(ev, 'glance'), `${how} at ${gap}`);
    if (has(ev, 'hit')) { assert.equal(red.fate.height, 2); assert.ok(red.bare && red.flung); assert.equal(d.helmets.length, how === 'heft' ? 1 : 0); }
  }
  // Thrown flat at the head: a wound through a helmet, and the end without one.
  let kills = 0;
  for (let aim = TUNE.throwReady; aim < 60; aim++) for (const gap of [70, 90, 110]) {
    const go = (bare) => { const d = duel(gap, W); Object.assign(d.fighters[1], { bare, armed: false }); const ev = []; for (let i = 0; i < 160; i++) ev.push(...d.step(thrower(d, aim), {})); return [ev, d]; };
    const [covered] = go(false), [open, d] = go(true);
    if (has(open, 'hit') && !has(covered, 'hit')) { kills++; assert.equal(d.fighters[1].fate.height, 2); }
  }
  assert.ok(kills > 3, `${kills}`);
});

test('wounded with the helmet in their hands, they drop it', () => {
  const d = duel(56, W);
  d.fighters[0].armed = false;
  run(d, TUNE.throwHold + 12, {}, [HOLD, {}]);
  const ev = run(d, 120, { 0: [{}, { ...A }] }, [HOLD, {}]);
  assert.ok(has(ev, 'wound') && !has(ev, 'lob'));
  assert.ok(d.fighters[0].bare && d.helmets.length === 1 && d.helmets[0].state === 'still');
});

test('a hold stops both where they are and starts them again together, once in a while', () => {
  const d = new Duel({ wounds: true }), names = [];
  d.setPhase('fight');
  d.fighters[0].x = d.fighters[1].x - 56;
  d.step({ attack: 1 }); for (let i = 0; i < 6; i++) d.step();
  const was = JSON.stringify(d.fighters);
  names.push(...d.step({}, { hold: true }).map((e) => e.type));
  for (let i = 0; i < TUNE.held - 1; i++) { assert.equal(JSON.stringify(d.fighters), was); names.push(...d.step({ attack: 1, left: true }, { right: true, dodge: true }).map((e) => e.type)); }
  assert.deepEqual([names, d.held], [['hold', 'onward'], 1]);
  d.step(); d.step();
  assert.notEqual(JSON.stringify(d.fighters), was);
  assert.ok(!d.step({ hold: true }).some((e) => e.type === 'hold'), 'not again so soon');
});
