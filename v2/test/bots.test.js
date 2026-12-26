import test from 'node:test';
import assert from 'node:assert/strict';
import { Duel } from '../src/combat.js';
import { LEANS, LEVELS, STYLES, atLevel, leaning, makeBot } from '../src/bots.js';

/** How often an ordinary player (the balanced bot) beats an opponent at this level. */
function odds(level) {
  let won = 0; let n = 0;
  for (const wounds of [true, false]) for (const style of Object.keys(STYLES)) for (let i = 1; i <= 120; i++) {
    const d = new Duel({ wounds });
    d.setPhase('fight');
    const bots = [makeBot(0, i, 'balanced'), makeBot(1, i + 77, style, atLevel(style, level))];
    for (let t = 0; t < 7200 && d.phase === 'fight'; t++) d.step(bots[0](d), bots[1](d));
    assert.equal(d.phase, 'over', 'every round ends');
    if (d.winner !== 'both') { n++; won += d.winner === 0; }
  }
  return won / n;
}

test('easy, medium and hard are clearly different, and all beatable', () => {
  const [easy, medium, hard] = ['easy', 'medium', 'hard'].map(odds);
  assert.ok(easy > medium + 0.1 && medium > hard + 0.1, `${easy} ${medium} ${hard}`);
  assert.ok(easy < 0.92 && hard > 0.2, `${easy} ${hard}`);
});

test('no opponent reacts faster than a sharp person', () => {
  for (const { react } of Object.values(LEVELS)) assert.ok(react[0] >= 9);
});

test('leaning a little is between balanced and the style, and nothing leans off the edge', () => {
  const { balanced, aggressive } = STYLES, mild = leaning('aggressive', 0.5), wild = leaning('aggressive', 1.4);
  assert.ok(mild.attack > balanced.attack && mild.attack < aggressive.attack && wild.attack > aggressive.attack);
  assert.equal(leaning('patient'), STYLES.patient);
  for (const [style, leans] of Object.entries(LEANS)) for (const n of leans) for (const v of Object.values(leaning(style, n)).flat()) assert.ok(v === undefined || v >= 0);
});
