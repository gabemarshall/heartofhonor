import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Pain, ABSENT, AWE, Awe, BORED, CRIES, DREAD, FED_UP, FETCHED, FINISH, HEARD, JEERS, LOVED, Mood, NOW, Outrage, PLEAS, Patience, REARMED, REMARKS, RIVETED, ROTTEN, SLOW, Scorn, WARCRIES, cry, pick, rearmed, remark } from '../src/banter.js';

test('every line can be written in the game font, and is short enough to read mid-fight', () => {
  const font = readFileSync(new URL('../public/assets/font.xml', import.meta.url), 'utf8');
  const known = new Set([...font.matchAll(/char id="(\d+)"/g)].map((m) => String.fromCharCode(m[1])));
  for (const line of [...BORED, ...NOW, ...REARMED, ...DREAD, ...FETCHED, ...SLOW, ...ABSENT, ...AWE.flat(), ...ROTTEN, ...WARCRIES, ...PLEAS, ...FED_UP, ...RIVETED, ...[...JEERS, ...FINISH, ...LOVED, ...Object.values(HEARD).flat()].map((l) => l.replaceAll('@', 'Green')), ...Object.values(CRIES).flat(), ...Object.values(REMARKS).flatMap(([, lines]) => lines)]) {
    assert.ok(line.length <= (PLEAS.includes(line) || ABSENT.includes(line) ? 26 : 21), line); // nobody is hurrying someone on their knees
    assert.ok([...line].every((c) => known.has(c)), line);
  }
});

test('no line is said twice running', () => {
  let before;
  for (let i = 0; i < 200; i++) { const line = pick(CRIES.grunt, (i * 0.37) % 1); assert.notEqual(line, before); before = line; }
});

test('taking up a spear again is mostly done in silence, never said the same way twice running, and the same on both machines', () => {
  const said = Array.from({ length: 600 }, (_, i) => rearmed({ who: i % 2, x: 100 + (i % 40) / 8, t: 200 + i * 97 })), words = said.filter(Boolean);
  assert.ok(words.length > 180 && words.length < 300, `${words.length} of 600`);
  assert.equal(new Set(words).size, REARMED.length);
  words.forEach((w, i) => assert.notEqual(w, words[i - 1]));
  const quiet = (e) => rearmed(e) === null;
  for (let t = 0; t < 50; t++) assert.equal(quiet({ who: 0, x: 90, t }), quiet({ who: 0, x: 90, t }));
});

test('a wounded knight cries out about the right wound, or just cries out', () => {
  const heard = { grunt: 0, words: 0 };
  for (let i = 0; i < 600; i++) for (const [kind, crippled, list] of [['low', false, 'low'], ['low', true, 'crippled'], ['mid', true, 'mid']]) {
    const line = cry({ x: 100 + i / 8, who: i % 2, kind, crippled });
    assert.ok(CRIES.grunt.includes(line) || CRIES[list].includes(line), line);
    heard[CRIES.grunt.includes(line) ? 'grunt' : 'words']++;
  }
  assert.ok(heard.grunt > 600 && heard.grunt < 1000, JSON.stringify(heard));
});

test('the crowd mostly keeps its mouth shut', () => {
  let n = 0;
  for (let i = 0; i < 1000; i++) n += remark({ type: 'wound' }) !== null;
  assert.ok(n > 140 && n < 310, `${n}`);
  assert.equal(remark({ type: 'windup' }), null);
});

test('the crowd complains after about ten seconds of nothing, and any real attempt buys more time', () => {
  const p = new Patience();
  const until = (max, each = () => {}) => { for (let t = 1; t <= max; t++) { each(t); const said = p.tick(1); if (said) return [t, said]; } return null; };
  const [first, line] = until(2000);
  assert.ok(first >= 480 && first <= 661 && BORED.includes(line), `${first} ${line}`);
  const [again, other] = until(2000);
  assert.ok(again >= 330 && again <= 541 && other !== line);
  p.calm();
  assert.equal(until(3000, (t) => t % 400 === 0 && p.saw('windup')), null);
  p.calm();
  assert.ok(until(700, (t) => t % 100 === 0 && p.saw('dodge')), 'dancing about is not fighting');
});

test('the crowd names whoever is out of favour, and nobody when they are as bad as each other', () => {
  assert.equal(Scorn.aim([{ favor: -300 }, { favor: 50 }], -260), 0);
  assert.equal(Scorn.aim([{ favor: 0 }, { favor: -300 }], -260), 1);
  assert.equal(Scorn.aim([{ favor: -100 }, { favor: 50 }], -260), null);
  assert.equal(Scorn.aim([{ favor: -300 }, { favor: -310 }], -260), null);
  const s = new Scorn();
  const heard = [];
  for (let t = 0; t < 6000; t++) { const line = s.tick(1, 1, ['Red', 'Blue']); if (line) heard.push(line); }
  assert.ok(heard.length >= 12 && heard.length <= 25, `${heard.length}`);
  assert.ok(heard.some((l) => l.includes('Blue')) && !heard.some((l) => l.includes('Red') || l.includes('@')));
  assert.equal(s.tick(9999, null, ['Red', 'Blue']), null);
});

test('the crowd grumbles only once a round has dragged on, and then more and more', () => {
  const m = new Mood(() => 0.5);
  const count = (from) => { let n = 0; for (let t = 0; t < 1200; t++) n += m.mutter(1, from + t) !== null; return n; };
  assert.equal(count(-1200), 0);
  const [early, later] = [count(0), count(2400)];
  assert.ok(early >= 4 && later > early && later <= 11, `${early} ${later}`);
});

test('while the spears keep meeting they are thrilled by a long round, not tired of it', () => {
  const m = new Mood();
  for (let i = 0; i < 40; i++) {
    m.grumble = 0;
    assert.ok((i % 2 ? RIVETED : FED_UP).includes(m.mutter(1, 900, i % 2 === 1)));
  }
});

test('the first two lunges of a match amaze someone; after that it is old news', () => {
  let later = 0;
  for (let match = 0; match < 200; match++) {
    const awe = new Awe();
    assert.ok(AWE[0].includes(awe.line()));
    assert.ok(AWE[1].includes(awe.line()));
    for (let i = 0; i < 10; i++) later += awe.line() !== null;
  }
  assert.ok(later > 100 && later < 320, `${later} of 2000`);
});

test('the street is in uproar at whoever will not finish it, louder the longer it lasts, and stops when they do', () => {
  const outrage = new Outrage(() => 0.5);
  const lines = (n, who) => { let k = 0; for (let i = 0; i < n; i++) if (outrage.tick(1, who, ['Red', 'Blue'])) k++; return k; };
  assert.equal(lines(600, null), 0);
  const [first, later] = [lines(300, 0), lines(300, 0)];
  assert.ok(first >= 2 && later > first * 1.5, `${first} then ${later}`);
  assert.equal(lines(600, null), 0);
  assert.ok(FINISH.every((l) => !/bleed|blood|dying/i.test(l)), 'nobody lets on what it changes');
});

test('a knight cries out when crippled, and again, louder and deeper, when brought to their knees, each once a round', () => {
  const pain = new Pain(() => 0.6), wound = (who, crippled, down = false) => pain.saw({ who, crippled, down });
  assert.equal(wound(0, false), null);
  const lame = wound(0, true);
  assert.equal(wound(0, true), null, 'they were lame already');
  const other = wound(1, true), down = wound(0, true, true);
  assert.ok(other.rate < lame.rate && down.rate < lame.rate && down.volume > lame.volume);
  assert.equal(wound(0, true, false), null, 'and it cannot get worse');
  pain.healed();
  assert.ok(wound(0, true, true), 'all at once');
  assert.equal(wound(0, true), null, 'which is one cry');
});

test('all three cries are heard, about as often, and never one twice running', () => {
  let seed = 7, last;
  const pain = new Pain(() => (seed = (seed * 16807) % 2147483647) / 2147483647), n = {};
  for (let i = 0; i < 3000; i++) {
    const { key } = pain.saw({ who: 0, crippled: true, down: false });
    assert.notEqual(key, last);
    n[last = key] = (n[key] ?? 0) + 1;
    pain.healed();
  }
  assert.deepEqual(Object.keys(n).sort(), ['wound', 'wound2', 'wound3']);
  assert.ok(Object.values(n).every((k) => k > 850), JSON.stringify(n));
});

test('about one death in four is the long scream, and never two running', () => {
  let seed = 11, screams = 0, last;
  const pain = new Pain(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 20000; i++) {
    const { key, rate } = pain.died(i % 2);
    if (key === 'die') assert.equal(rate, 1, 'the one from 2013 is left as it was');
    else { screams++; assert.notEqual(last, key); }
    last = key;
  }
  assert.ok(screams > 4400 && screams < 5400, `${screams}`);
});
