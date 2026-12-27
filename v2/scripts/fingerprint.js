// Fights 200 matches and prints a number that depends on every last bit of them.
//   npm run test:engines     Chrome's engine (Node) and Safari's (Bun) must print the same one
import { Duel } from '../src/combat.js';
import { STYLES, makeBot } from '../src/bots.js';
import { hashState, save } from '../src/online/rollback.js';

let print = 0; let ticks = 0;
const seen = {};
for (let k = 1; k <= 200; k++) {
  const duel = new Duel({ wounds: k % 2 === 1, heralded: k % 3 === 0 });
  const bots = [0, 1].map((side) => makeBot(side, k + side * 99, Object.keys(STYLES)[(k >> (side * 2)) % 4]));
  for (let n = 0; n < 9000 && duel.phase !== 'match'; n++, ticks++) {
    const pair = duel.calling ? [{ cry: n === k % 90 }, { attack: n % 50 === 9 ? 1 : 0, up: n === 30 }] : duel.phase === 'fight' ? bots.map((b) => b(duel)) : [{}, {}];
    // Bots seldom throw, and only throwing uses trig, so open some rounds with one.
    const turn = duel.round * 17 + k;
    if (duel.phase === 'fight' && k % 2 && duel.t < 40) { pair[0] = { left: true }; pair[1] = { right: true }; }
    else if (duel.phase === 'fight' && k % 2 && duel.t < 55 + (turn * 13) % 150) pair[turn % 2] = { upHeld: true, attack: duel.t % 50 === 49 ? 1 : 0 };
    for (const e of duel.step(...pair)) seen[e.type] = (seen[e.type] ?? 0) + 1;
    if (ticks % 30 === 0) print = (Math.imul(print, 31) + hashState(save(duel))) >>> 0;
  }
}
console.log(`${process.versions.bun ? 'JavaScriptCore' : 'V8'}  ${print}  (${ticks} ticks, ${seen.throw} throws, ${seen.sprint} sprints)`);
