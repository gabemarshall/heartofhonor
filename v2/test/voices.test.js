// The knights' voices: src/voices.js, and the files in public/assets/voices.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { Pain, SPEAKS, takes } from '../src/voices.js';
import { KING, LIVERIES, wearer } from '../src/livery.js';

const files = readdirSync(new URL('../public/assets/voices', import.meta.url)).filter((name) => !name.startsWith('.'));
const names = [...new Set(files.map((name) => name.replace(/\.\w+$/, '')))];
const lucky = (s = 11) => () => (s = (s * 16807) % 2147483647) / 2147483647;

test('every file is named as it should be, and there is an ogg and an mp3 of each', () => {
  for (const name of names) {
    assert.match(name, /^[A-Z0-9]+_(DEATH|WOUND|THRUST)_[1-9]\d*$/);
    for (const kind of ['ogg', 'mp3']) assert.ok(files.includes(`${name}.${kind}`), `${name}.${kind}`);
  }
  assert.equal(files.length, names.length * 2);
});

test('every knight has a voice, which can both be hurt and die', () => {
  const all = takes(names);
  for (const key of [...LIVERIES.map((l) => l.key), wearer(KING).key]) {
    const [voice, rate] = SPEAKS[key];
    assert.ok(all[voice].DEATH.length && all[voice].WOUND.length, key);
    assert.ok(rate > 0.8 && rate < 1.15);
  }
  assert.equal(new Set(Object.values(SPEAKS).map(String)).size, Object.keys(SPEAKS).length, 'and no two sound the same');
});

test('they cry out when crippled, and again, louder and deeper, when brought to their knees, each once a round', () => {
  const pain = new Pain(names, () => 0.6), wound = (who, crippled, down = false) => pain.saw({ who, crippled, down });
  assert.equal(wound(0, false), null);
  const lame = wound(0, true);
  assert.equal(wound(0, true), null, 'they were lame already');
  const down = wound(0, true, true);
  assert.ok(down.rate < lame.rate && down.volume > lame.volume);
  assert.equal(wound(0, true), null, 'and it cannot get worse');
  assert.match(wound(1, true).key, /^GB_WOUND/);
  pain.healed();
  assert.ok(wound(0, true, true), 'all at once');
  assert.equal(wound(0, true), null, 'which is one cry');
});

test('all of a voice is heard, and never the same twice running if there is another', () => {
  const pain = new Pain(['AB_WOUND_1', 'AB_WOUND_2', 'AB_WOUND_3', 'WL_WOUND_1', 'WL_WOUND_2', 'WL_WOUND_3', 'GB_WOUND_1', 'GB_DEATH_1', 'GB_DEATH_2', 'GB_DEATH_3'], lucky(7)), n = {};
  for (const [who, kind] of [[0, 'WOUND'], [1, 'DEATH']]) {
    let last;
    for (let i = 0; i < 3000; i++) { const { key } = pain.say(who, kind); assert.notEqual(key, last); n[last = key] = (n[key] ?? 0) + 1; }
  }
  assert.equal(Object.keys(n).length, 6);
  assert.ok(Object.values(n).every((k) => k > 850), JSON.stringify(n));
  assert.equal(pain.say(1, 'WOUND').key, pain.say(1, 'WOUND').key, 'if there is only one, that');
  assert.match(pain.say(0, 'DEATH').key, /^GB_DEATH/, 'and if there is none, one that is lent');
  assert.equal(new Pain(['WL_WOUND_1']).say(0, 'DEATH'), null, 'or else nothing');
});

test('half of those struck down die with the sound of 2013, whoever they are, and all who bleed to death, and it is always as it was', () => {
  const pain = new Pain(names, lucky());
  for (const key of Object.keys(SPEAKS)) {
    pain.wear([key, key]);
    for (const who of [0, 1]) {
      let shared = 0;
      const heard = new Set();
      for (let i = 0; i < 4000; i++) {
        const { key: played, rate } = pain.died(who);
        if (played === 'OG_DEATH_1') { shared++; assert.equal(rate, 1); } else { heard.add(played); assert.match(played, new RegExp(`^(GB|${SPEAKS[key][0]})_DEATH`)); }
      }
      assert.ok(shared > 1850 && shared < 2150, `${key} ${shared}`);
      assert.equal(heard.size, names.filter((n) => n.startsWith('GB_DEATH') || n.startsWith(`${SPEAKS[key][0]}_DEATH`)).length, `${key} can die all of them`);
      const bled = pain.died(who, true);
      assert.deepEqual([bled.key, bled.rate], ['OG_DEATH_1', 1]);
      assert.ok(bled.volume < pain.died(who).volume);
    }
  }
});

test('only what the two may say is fetched, and two of the same knight can be told apart', () => {
  const pain = new Pain(names, () => 0.5);
  assert.deepEqual(pain.wear(['red', 'gold']).filter((k) => !/^WL_|^GB_DEATH/.test(k)), ['OG_DEATH_1']);
  assert.ok(pain.wear(['red', 'blue']).length > pain.wear(['red', 'gold']).length);
  pain.wear(['blue', 'blue']);
  assert.ok(pain.say(1, 'WOUND').rate < pain.say(0, 'WOUND').rate);
  assert.deepEqual(pain.wear(['red', 'master']), pain.wear(['red', 'gold']), 'the old master is never hurt');
});

test('some cry out as they leap, loudest as the spear lands, and those who have no such cry are silent', () => {
  const pain = new Pain(names, lucky(5));
  const may = pain.wear(['pink', 'red']);
  const cries = Array.from({ length: 50 }, () => pain.thrust(0, 0.3));
  for (const { key, rate, seek, delay } of cries) {
    assert.ok(seek >= 0 && delay >= 0 && (seek === 0 || delay === 0));
    assert.ok(Math.abs(delay + ({ AN_THRUST_1: 0.08, AN_THRUST_2: 0.57 }[key] - seek) / rate - 0.3) < 1e-9, key);
  }
  assert.ok(cries.every(({ key }) => /_THRUST_/.test(key) && may.includes(key)));
  assert.equal(new Set(cries.map(({ key }) => key)).size, 2);
  assert.ok(cries.every(({ volume }) => volume < pain.saw({ who: 0, crippled: true, down: !pain.healed() }).volume), 'quieter than being hurt');
  assert.equal(pain.thrust(1, 0.3), null);
});

test('a voice with only one cry is heard every time', () => {
  const pain = new Pain(['GB_WOUND_1', 'GB_DEATH_1'], lucky(3));
  pain.wear(['violet', 'violet']);
  for (let i = 0; i < 2000; i++) {
    for (const who of [0, 1]) {
      for (const down of [false, true]) assert.equal(pain.saw({ who, crippled: true, down }).key, 'GB_WOUND_1');
      assert.match(pain.died(who).key, /^(GB|OG)_DEATH_1$/);
    }
    pain.healed();
  }
});
