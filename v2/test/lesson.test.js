// Lessons with the old master: src/lesson.js, and the way in: src/secret.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NO_INPUT, TUNE } from '../src/combat.js';
import { Lesson, STAGES, WORDS } from '../src/lesson.js';
import { Blocking, LESSONS, Parrying } from '../src/drills.js';
import { SKILL, Sparring } from '../src/sparring.js';
import { atLevel, makeBot } from '../src/bots.js';
import { opens } from '../src/secret.js';
import { pick } from '../src/banter.js';

const lucky = (s = 5) => () => (s = (s * 16807) % 2147483647) / 2147483647;
/** Somebody who thrusts whenever they can, and into the counter `early` ticks before it lands (null: never). */
const pupil = (early, ticks = 3600, seed = 5) => {
  const l = new Lesson(lucky(seed)), seen = [];
  let last = -99;
  for (let i = 0; i < ticks; i++) {
    const { pupil: p, master: m } = l, inp = {}, drill = !l.bout;
    if (p.state === 'guard' && m.state === 'guard' && !l.freeze && !l.bout && i - last > 30) { inp.attack = 1; last = i; inp[['up', 'down', 'none'][i % 3]] = true; }
    if (p.state === 'stagger' && m.state === 'windup' && early !== null && m.len - m.t === early && p.foil === null) inp.attack = 1;
    seen.push(...l.step(inp).map((e) => ({ ...e, i, stage: l.stage, drill })));
  }
  return { l, seen, count: (type, who) => seen.filter((e) => e.type === type && (who === undefined || e.who === who)).length };
};

test('every thrust that would have landed is parried, and every parry answered', () => {
  for (const seed of [1, 2, 3]) {
    const seen = pupil(2, 7200, seed).seen.filter((e) => e.drill), count = (type, who) => seen.filter((e) => e.type === type && e.who === who).length;
    assert.ok(count('parry', 1) > 20);
    assert.equal(count('tap', 1) + count('block', 1), 0);
    assert.ok(count('parry', 1) - count('foil', 0) <= 1, 'and in time, every one is turned');
  }
});

test('the timing is that of a real fight: just inside it is turned, a tick too soon is not', () => {
  for (const [stage, height] of [[0, 0], [1, 1], [2, 2]]) for (const [early, good] of [[TUNE.foilWindow[height] - 1, true], [TUNE.foilWindow[height] + 1, false]]) {
    const l = new Lesson(lucky());
    l.stage = stage;
    let done = null;
    for (let i = 0; i < 400 && !done; i++) {
      const { pupil: p, master: m } = l;
      done = l.step({ attack: i === 60 || (p.state === 'stagger' && m.state === 'windup' && m.len - m.t === early) ? 1 : 0 }).find((e) => (e.type === 'foil' && e.who === 0) || (e.type === 'tap' && e.who === 0));
    }
    assert.equal(done?.type, good ? 'foil' : 'tap', `${height} ${early}`);
    assert.equal(done.height, height);
  }
});

test('it gets harder as it is learnt, and easier again for whoever is lost', () => {
  const { l, seen } = pupil(2);
  assert.equal(l.stage, STAGES.length - 1);
  for (let s = 0; s < 3; s++) assert.ok(seen.filter((e) => e.type === 'foil' && e.who === 0 && e.stage === s).every((e) => e.height <= s));
  l.stage = 3;
  for (let i = 0; i < 6000; i++) l.step({ attack: i % 90 === 0 ? 1 : 0 });
  assert.equal(l.stage, 0);
});

test('getting it right is praised, every time at first, and nothing else is', () => {
  const { seen } = pupil(2, 9000), said = seen.filter((e) => e.type === 'master'), foils = seen.filter((e) => e.type === 'foil' && e.who === 0);
  for (const f of foils.slice(0, 3)) assert.ok(said.some((e) => e.i === f.i && e.glad));
  assert.ok(said.some((e) => e.what === 'run'));
  assert.ok(pupil(12).seen.every((e) => !e.glad));
});

test('after a counter is turned they fight like anybody, without parrying the first thrust, and then go back to the lesson', () => {
  const ends = {}, after = [];
  for (let seed = 1; seed <= 40; seed++) {
    const l = new Lesson(lucky(seed * 37));
    let began = null;
    for (let i = 0; i < 1500; i++) {
      const { pupil: p, master: m } = l, inp = {}, was = l.bout;
      if (l.bout) { if (p.state === 'guard' && l.free) inp.attack = 1; } else if (p.state === 'guard' && m.state === 'guard' && !l.freeze && i % 40 === 0) inp.attack = 1;
      if (p.state === 'stagger' && m.state === 'windup' && m.len - m.t === 2 && !was) inp.attack = 1;
      const free = l.free;
      for (const e of l.step(inp)) {
        if (e.type === 'foil' && e.who === 0) began = i;
        if (was && free) assert.ok(!(e.type === 'parry' && e.who === 1), 'the first is never parried');
        if (e.type === 'master' && ['touched', 'caught', 'both', 'resume'].includes(e.what)) { ends[e.what] = (ends[e.what] ?? 0) + 1; after.push(i - began); assert.equal(l.bout, 0); }
      }
    }
  }
  const all = Object.values(ends).reduce((a, b) => a + b);
  assert.ok(all > 250 && ends.touched > all * 0.5 && ends.caught > all * 0.05, JSON.stringify(ends));
  assert.ok(Math.max(...after) < 560, `${Math.max(...after)}`);
});

test('they say what was wrong with it', () => {
  const said = (early) => new Set(pupil(early).seen.filter((e) => e.type === 'master').map((e) => e.what));
  assert.ok(said(12).has('soon') && !said(12).has('turned'));
  assert.ok(said(null).has('how') && said(2).has('turned'));
  const idle = new Lesson(lucky()), heard = [];
  for (let i = 0; i < 1200; i++) heard.push(...idle.step(NO_INPUT).map((e) => e.what));
  assert.deepEqual(heard.slice(0, 2), ['begin', 'waiting']);
});

test('whoever moves their guard against the counter, instead of thrusting, is told so the first time', () => {
  const first = (press) => {
    const l = new Lesson(lucky());
    let done = null;
    for (let i = 0; i < 400 && !done; i++) {
      const { pupil: p, master: m } = l, now = p.state === 'stagger' && m.state === 'windup' && m.len - m.t === 2;
      done = l.step({ attack: i === 60 ? 1 : 0, ...(now && press) }).find((e) => e.type === 'master' && i > 60);
    }
    return done.what;
  };
  assert.equal(first({ down: true }), 'steered');
  assert.equal(first({ up: true }), 'steered');
  assert.equal(first({ down: true, attack: 1 }), 'turned', 'and it does no harm to do both');
  assert.equal(first({}), 'again');
});

test('whatever is pressed, nobody is hurt or winded, no stick is let go of, and it never ends', () => {
  const l = new Lesson(lucky(9)), rnd = lucky(77);
  let held = {};
  for (let i = 0; i < 40000; i++) {
    if (i % 12 === 0) held = { left: rnd() < 0.3, right: rnd() < 0.5, upHeld: rnd() < 0.3 };
    l.step({ ...held, up: rnd() < 0.05, down: rnd() < 0.05, dodge: rnd() < 0.02, cry: rnd() < 0.005, sprint: rnd() < 0.02 ? 1 : rnd() < 0.02 ? -1 : 0, attack: rnd() < 0.07 ? 1 : 0 });
    assert.equal(l.phase, 'fight');
    for (const f of l.fighters) assert.ok(f.state !== 'hurt' || ['mid', 'low'].includes(f.wound)); // or there is no drawing for it
    for (const f of l.fighters) assert.ok(f.armed && !f.winded && f.body + f.legs === 0 && f.state !== 'dead' && f.state !== 'dazed');
    assert.ok(!l.bind && l.spears.length === 0 && l.helmets.length === 0);
  }
});

test('every word can be written, and a wrong word on the address opens nothing', () => {
  const font = readFileSync(new URL('../public/assets/font.xml', import.meta.url), 'utf8');
  const known = new Set([...font.matchAll(/char id="(\d+)"/g)].map((m) => String.fromCharCode(m[1])));
  for (const line of Object.values(WORDS).flat()) assert.ok(line.length <= 32 && [...line].every((c) => known.has(c)), line);
  for (const s of STAGES.keys()) assert.ok((s === 0 || WORDS[`stage${s}`]) && (s === STAGES.length - 1 || WORDS[`back${s}`]));
  for (const word of ['', 'master', 'yard', '1', 'constructor']) assert.equal(opens(word), null);
});

// ---- blocking and parrying: src/drills.js ----

/** Somebody who goes where he is told or shown, `react` ticks later, or for a parry this `late` before it lands. */
const guarding = (Drill, { react = 16, late = null, strike = true, ticks = 5400, seed = 31 } = {}) => {
  const l = new Drill(lucky(seed)), seen = [];
  let plan = null, from = 0, last = 0, hit = null;
  for (let i = 0; i < ticks; i++) {
    const inp = {}, { pupil: p, master: m } = l;
    if (l.plan !== plan) { plan = l.plan; from = null; }
    if (plan && from === null && (l.stages[l.stage].lead || plan.gone || (plan.wait < 9 && m.guard === plan.height))) from = i + react;
    if (plan && from !== null && i >= from && p.guard !== plan.height && i - last > 5 && (late === null || l.left <= late + (Math.abs(plan.height - p.guard) - 1) * 6)) { inp[p.guard < plan.height ? 'up' : 'down'] = true; last = i; }
    hit = l.open ? hit ?? i + 14 : null;
    if (strike && hit === i) inp.attack = 1;
    seen.push(...l.step(inp).map((e) => ({ ...e, i, stage: l.stage, plan: l.plan })));
  }
  return { l, seen, said: (what) => seen.filter((e) => e.type === 'master' && e.what === what) };
};

test('he calls half a second before he winds up, then as he does, and then not at all', () => {
  const { l, seen } = guarding(Blocking), gaps = [[], [], []];
  const calls = seen.filter((e) => e.what?.startsWith('call')).map((e) => e.i);
  for (const { i, stage } of seen.filter((e) => e.type === 'windup' && e.who === 1)) {
    const call = calls.findLast((c) => c <= i && i - c < 50);
    gaps[stage].push(call === undefined ? null : i - call);
  }
  assert.equal(l.stage, 2);
  assert.ok(gaps[0].length >= 4 && gaps[0].every((g) => g >= 28 && g <= 34), `${gaps[0]}`);
  assert.ok(gaps[1].length >= 4 && gaps[1].every((g) => g !== null && g <= 1), `${gaps[1]}`);
  assert.ok(gaps[2].length >= 6 && gaps[2].every((g) => g === null), `${gaps[2]}`);
});

test('what he calls is what comes, and never where they are already', () => {
  for (const Drill of [Blocking, Parrying]) {
    const l = new Drill(lucky(3));
    let called = null, n = 0;
    for (let i = 0; i < 9000; i++) for (const e of l.step(NO_INPUT)) {
      if (e.what?.startsWith('call')) { called = Number(e.what.at(-1)); assert.notEqual(called, l.pupil.guard); }
      if (e.type === 'tap') { assert.equal(e.who, 0); assert.equal(e.height, called); n++; }
    }
    assert.ok(n > 30);
    assert.equal(l.stage, 0);
  }
});

test('whoever stops managing is helped again', () => {
  const { l } = guarding(Blocking);
  const heard = [];
  for (let i = 0; i < 2400; i++) heard.push(...l.step(NO_INPUT).map((e) => e.what));
  assert.equal(l.stage, 0);
  assert.ok(heard.includes('slower') && heard.some((w) => w?.startsWith('call')));
});

test('a block is not a parry, a parry is not worth much without the thrust after it, and he says when at first', () => {
  const blocks = guarding(Parrying), idle = guarding(Parrying, { late: 8, strike: false }), good = guarding(Parrying, { late: 8, ticks: 9000 });
  assert.ok(blocks.said('early').length > 10 && blocks.l.stage === 0);
  assert.ok(idle.said('unused').length > 10 && idle.l.stage === 0);
  assert.equal(good.l.stage, 3);
  assert.equal(good.said('ready').length, 1, 'once is enough');
  assert.ok(good.said('now').length >= 4 && good.said('now').every((e) => e.stage === 0));
  const l = new Parrying(lucky(8)); // moving a quarter of a second after he says so
  let at = null, parried = 0, met = 0;
  for (let i = 0; i < 3000 && l.stage === 0; i++) {
    const inp = {}, h = l.plan?.height;
    if (at === i && h !== undefined) inp[l.pupil.guard < h ? 'up' : 'down'] = true;
    for (const e of l.step(inp)) {
      if (e.what === 'now') at = i + 15;
      if (e.who === 0 && ['parry', 'block', 'tap'].includes(e.type)) { met++; parried += e.type === 'parry'; }
    }
  }
  assert.ok(met > 5 && parried === met, `${parried} of ${met}`);
});

test('thrusting out of turn gets them nowhere, and whatever is pressed nobody is hurt', () => {
  for (const { begin, key } of LESSONS) {
    const l = begin(), rnd = lucky(77);
    assert.equal(l.lesson, key);
    let held = {};
    for (let i = 0; i < 20000; i++) {
      if (i % 12 === 0) held = { left: rnd() < 0.3, right: rnd() < 0.5, upHeld: rnd() < 0.3 };
      const out = l.step({ ...held, up: rnd() < 0.05, down: rnd() < 0.05, dodge: rnd() < 0.02, sprint: rnd() < 0.02 ? 1 : rnd() < 0.02 ? -1 : 0, attack: rnd() < 0.07 ? 1 : 0 });
      for (const e of out) if (e.type === 'master') assert.ok(WORDS[e.what], e.what);
      assert.equal(l.phase, 'fight');
      for (const f of l.fighters) assert.ok(f.armed && (!f.winded || key === 'spar') && f.body + f.legs === 0 && !['dead', 'dazed'].includes(f.state));
    }
    if (key === 'answer' || key === 'spar') continue;
    const still = l.fighters.map((f) => f.state);
    for (let i = 0; i < 400; i++) l.step(NO_INPUT);
    assert.ok(l.plan || l.rest >= 0, `${still}`);
  }
  const l = new Blocking(lucky(4)), heard = [];
  for (let i = 0; i < 600; i++) heard.push(...l.step({ attack: i % 60 === 30 ? 1 : 0 }));
  assert.ok(heard.some((e) => e.what === 'wait') && !heard.some((e) => e.glad));
});

test('he says what each lesson is before it begins, in order, and can be hurried', () => {
  for (const { begin, key } of LESSONS) {
    const about = `about_${key}`, all = WORDS[about].map((_, n) => n);
    const run = (press) => {
      const l = begin(), seen = [];
      for (let i = 0; i < 700; i++) seen.push(...l.step({ attack: l.talk && press(i) ? 1 : 0 }).map((e) => ({ ...e, i })));
      const said = seen.filter((e) => e.type === 'master'), told = said.filter((e) => e.what === about), next = said[told.length];
      assert.deepEqual(told.map((e) => e.nth), all);
      assert.ok(said.slice(0, all.length).every((e) => e.what === about) && next.what.startsWith('begin'), key);
      assert.ok(!seen.some((e) => e.type === 'windup' && e.i < next.i), 'nobody thrusts until he has finished');
      return { told, next };
    };
    const { told, next } = run(() => false), quick = run((i) => i % 20 === 0);
    assert.ok(told.every((e, n) => n === 0 || e.i - told[n - 1].i >= 120) && next.i < 500, `${next.i}`);
    assert.ok(quick.next.i < 170, `${quick.next.i}`);
    assert.equal(run((i) => i < 3).next.i, next.i, 'the press that began it skips nothing');
  }
});

// ---- a friendly bout: src/sparring.js ----

const bout = (level, seed, ticks = 5400) => {
  const l = new Sparring(lucky(seed)), him = level && makeBot(0, seed, 'balanced', { ...atLevel('balanced', level), throws: 0 }), seen = [];
  let last = -999;
  for (let i = 0; i < ticks; i++) {
    for (const e of l.step(him ? him(l) : NO_INPUT)) {
      seen.push(e.type);
      if (e.type === 'master') assert.ok(WORDS[e.what], e.what);
      if (e.type === 'tap' && e.who === 0) { assert.ok(i === last || i - last > 60, 'he lets them get up'); last = i; }
      if (e.type === 'tap' && e.who === 1) last = i;
    }
    assert.ok(l.skill >= SKILL.from && l.skill <= SKILL.to);
  }
  return { l, seen };
};

test('sparring has all the moves of a fight, and nobody is hurt or loses their stick', () => {
  const seen = new Set();
  let astray = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const { l, seen: s } = bout(2.5, seed * 991);
    s.forEach((type) => seen.add(type));
    astray += ((l.pupil.x + l.master.x) / 2 - l.home) / 12;
    for (const f of l.fighters) assert.ok(f.armed && f.body + f.legs === 0);
  }
  assert.ok(Math.abs(astray) < 270, `they stay about where they began, and off the walls: ${astray}`);
  for (const type of ['tap', 'block', 'parry', 'bind', 'shove', 'slip', 'leap', 'foil', 'winded']) assert.ok(seen.has(type), type);
  for (const type of ['hit', 'wound', 'glance', 'over', 'throw', 'bled']) assert.ok(!seen.has(type), type);
});

test('he finds out how good they are, and is about as good', () => {
  const skill = (level) => { let sum = 0; for (let seed = 1; seed <= 10; seed++) sum += bout(level, seed * 991, 9000).l.skill / 10; return sum; };
  const [poor, fair, fine] = [1, 2, 3.5].map(skill);
  assert.ok(poor < 1.6 && fair > poor + 0.3 && fine > fair + 0.3, `${poor} ${fair} ${fine}`);
  assert.equal(bout(null, 5).l.skill, SKILL.from, 'and as easy as he gets for whoever only stands there');
});

test('he teaches as they fight: seldom, never what they can do already, and nothing more than twice', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const l = new Sparring(lucky(seed * 77)), him = makeBot(0, seed, 'balanced', { ...atLevel('balanced', 2), throws: 0 }), said = {}, tips = [];
    for (let i = 0; i < 18000; i++) {
      const done = new Set(l.done);
      for (const e of l.step({ ...him(l), dodge: false, sprint: 0 })) { // they never dodge, nor run
        if (e.type !== 'master') continue;
        said[e.what] = (said[e.what] ?? 0) + 1;
        if (/^(try|open|only)/.test(e.what)) { tips.push(i); assert.ok(!done.has(e.what.slice(4)), e.what); assert.ok(l.rest > 100, 'and he waits while it is read'); }
      }
    }
    for (const [what, n] of Object.entries(said)) if (/^(try|open|only|why)/.test(what)) assert.ok(n <= 2, `${what} ${n}`);
    assert.ok(tips.every((t, n) => n === 0 || t - tips[n - 1] >= 900));
    assert.ok(said.try_charge && said.try_dodge, JSON.stringify(said));
    assert.equal(said.parried ?? 0, l.done.has('parry') ? 1 : 0);
    if (said.why_parry) assert.equal(said.why_parry, 1);
  }
});

test('sparring is what he offers first', () => assert.equal(LESSONS[0].key, 'spar'));

test('every lesson has words for all it can say', () => {
  for (const Drill of [Blocking, Parrying]) {
    const { words, stages } = new Drill();
    assert.ok(WORDS[words.begin]);
    for (let s = 1; s < stages.length; s++) assert.ok(WORDS[`${words.on}${s}`], `${words.on}${s}`);
  }
});

test('he is never lost for words, even with only one way to say it', () => {
  for (const lines of Object.values(WORDS)) for (let i = 0; i < 12; i++) assert.ok(lines.includes(pick(lines, (i * 0.37) % 1)), lines[0]);
});
