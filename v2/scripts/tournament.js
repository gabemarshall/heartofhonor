// Plays the bot styles against each other and prints who wins, and how.
//   node scripts/tournament.js [rounds per pairing]
import { Duel } from '../src/combat.js';
import { makeBot } from '../src/bots.js';

const rounds = Number(process.argv[2] ?? 1500);
const styles = ['aggressive', 'defensive', 'patient'];

export function round(red, blue, seed, wounds) {
  const d = new Duel({ wounds });
  d.setPhase('fight');
  const bots = [makeBot(0, seed, red), makeBot(1, seed, blue)];
  const log = [];
  let t = 0;
  for (; t < 7200 && d.phase === 'fight'; t++) for (const e of d.step(bots[0](d), bots[1](d))) log.push({ ...e, t });
  return { winner: d.winner, t, log };
}

for (const wounds of [false, true]) {
  console.log(`\n${wounds ? 'WOUNDS' : 'ONE HIT'}  (${rounds} rounds each, sides swapped halfway)`);
  const tally = { bind: 0, shove: 0, caught: 0, slip: 0, leap: 0, noslip: 0, part: 0, parry: 0, block: 0, winded: 0 };
  const after = { shove: [0, 0], caught: [0, 0], slip: [0, 0], leap: [0, 0] };
  for (const [x, y] of [[0, 1], [0, 2], [1, 2]].map((p) => p.map((i) => styles[i]))) {
    const won = [0, 0];
    let time = 0; let open = 0;
    for (let i = 0; i < rounds; i++) {
      const swap = i % 2;
      const r = round(swap ? y : x, swap ? x : y, i + 1, wounds);
      time += r.t;
      if (r.winner === 'both' || r.winner === null) open++;
      else won[r.winner ^ swap]++;
      for (const [k, e] of r.log.entries()) {
        if (e.type in tally) tally[e.type]++;
        if (e.type === 'shove' && e.caught) tally.caught++;
        if (!['shove', 'slip', 'leap'].includes(e.type)) continue;
        // Did it lead to drawing blood within a second?
        const next = r.log.slice(k).find((n) => (n.type === 'hit' || n.type === 'wound') && n.t < e.t + 60);
        const kind = e.type !== 'shove' ? e.type : e.caught ? 'caught' : 'shove';
        after[kind][0]++;
        if (next && next.who !== e.who) after[kind][1]++;
      }
    }
    const share = Math.round((won[0] / (won[0] + won[1])) * 100);
    console.log(`  ${x} ${share}% v ${100 - share}% ${y}   (${(time / rounds / 60).toFixed(1)}s a round, ${open} undecided)`);
  }
  console.log('  events', JSON.stringify(tally));
  console.log('  draws blood within 1s:', Object.entries(after).map(([k, [n, h]]) => `${k} ${Math.round((h / n) * 100)}% of ${n}`).join(', '));
}
