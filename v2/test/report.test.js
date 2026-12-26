import test from 'node:test';
import assert from 'node:assert/strict';
import { notable, note, page, tested, weigh } from '../scripts/report.js';

const kind = (ms, art, { weather = 'none', calls = 32 } = {}) => ({
  weather, fast: { typical: ms, calls }, art: { total: art, sound: [['battle', 15.8, 45], ['hit', 0.1, 1]], largest: [['red_moves', 512, 826, 1.7]] },
});
const version = (kinds, download = 1.5) => weigh({ kinds, download });
const calm = version({ plain: kind(0.45, 9.9), street: kind(0.5, 16) });
const OK = '✅ 1 tests passed';

test('a push that weighs nothing says so, and asks for nothing', () => {
  const said = note(calm, version({ plain: kind(0.5, 9.9), street: kind(0.48, 16) }), ['Better cheers'], OK);
  assert.match(said, /^\*\*Better cheers\*\*/);
  assert.match(said, /Artwork in memory: 9\.9 MB, no change/);
  assert.match(said, /Speed: about the same/);
  assert.match(said, /the "battle" sound, 15\.8 MB/);
  assert.doesNotMatch(said, /Worth a look|New,/);
});

test('it tells what grew, and when that is a lot', () => {
  const said = note(calm, version({ plain: kind(0.9, 60), street: kind(0.5, 70) }, 6), ['Horses'], OK);
  assert.match(said, /9\.9 MB → 60\.0 MB/);
  assert.match(said, /an ordinary fight takes about 100% more work/);
  assert.match(said, /Worth a look.*70\.0 MB.*load.*npm run profile/);
});

test('something new is held up against an ordinary fight, not against nothing', () => {
  const old = version({ plain: kind(0.45, 9.9, { weather: null }), snow: kind(0.45, 9.9, { weather: null }) });
  assert.deepEqual(Object.keys(old.work), ['plain'], 'a version without weather has no snow');
  assert.match(note(old, version({ plain: kind(0.45, 9.9), snow: kind(0.585, 11.1, { weather: 'snow' }) }), ['Snow'], OK), /New, snow: 1\.20 MB more artwork than an ordinary fight, and about 30% more work/);
});

test('nobody is told unless something really changed', () => {
  assert.equal(notable(calm, calm), false);
  assert.equal(notable(calm, version({ plain: kind(0.49, 10.1), street: kind(0.46, 16.2) }, 1.52)), false);
  assert.ok(notable(calm, version({ plain: kind(0.45, 11), street: kind(0.5, 17) })), 'artwork');
  assert.ok(notable(calm, version({ plain: kind(0.6, 9.9), street: kind(0.5, 16) })), 'speed');
  assert.ok(notable(calm, version({ plain: kind(0.45, 9.9), street: kind(0.5, 16), fog: kind(0.45, 9.9, { weather: 'fog' }) })), 'something new');
});

test('titles cannot mark up the note or call anybody', () => {
  const said = note(calm, calm, ['Hello @joe <img> [x](y)', 'And this'], OK);
  assert.doesNotMatch(said, /@joe|<img>|\[x\]/);
  assert.match(said, /and 1 more: And this/);
});

test('it reads what the tests printed', () => {
  assert.equal(tested('ℹ tests 3\nℹ pass 3\nℹ fail 0\n'), '✅ 3 tests passed');
  assert.match(tested('# tests 3\n# pass 2\n# fail 1\n'), /✋ 1 of 3/);
  assert.match(tested(''), /did not finish/);
});

test('the history is a table, newest first', () => {
  const row = (title) => ({ date: '2026-12-26', title, ...calm });
  assert.match(page([row('old'), row('new | er')]), /new {2}er[^]*old/);
});
