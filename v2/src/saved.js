// Fights kept to watch again. What is kept is not the picture but every button both knights pressed: the rules play out the same way
// every time, so that is the whole fight, in a few kilobytes. No Phaser in here.
//
// A fight only comes out the same under the rules it was fought with, and those change. So a copy of the rules themselves is kept
// beside the fights, once for each version that any of them needs.
import { decode } from './online/rollback.js';

const LIST = 'heart-of-honor-fights';
const RULES = 'heart-of-honor-rules-';
export const MOST = 100;   // fights kept. A long one takes about 10 KB, and a browser gives us at least 5 MB

// ---- the buttons ----

/** Both sides' buttons, one number a tick each, as text: every pair that differs from the last, and how long it stayed. */
export function pack([a, b]) {
  const out = [];
  for (let i = 0, n = Math.min(a.length, b.length); i < n;) {
    let k = i + 1;
    while (k < n && a[k] === a[i] && b[k] === b[i]) k++;
    out.push([a[i], b[i], k - i].map((x) => x.toString(36)).join(' ').replace(/ 1$/, ''));
    i = k;
  }
  return out.join(',');
}

export function unpack(text) {
  const tape = [[], []];
  if (text) for (const run of text.split(',')) {
    const [a, b, n = 1] = run.split(' ').map((x) => parseInt(x, 36));
    for (let i = 0; i < n; i++) { tape[0].push(a); tape[1].push(b); }
  }
  return tape;
}

/** Plays a fight through without showing it, up to the end of the match: { who, wins, ticks }, or null if nobody wins it. */
export function outcome(Duel, tape, wounds, heralded = false) {
  const duel = new Duel({ wounds, heralded });
  for (let t = 0; t < Math.min(tape[0].length, tape[1].length); t++) {
    const end = duel.step(decode(tape[0][t]), decode(tape[1][t])).find((e) => e.type === 'match');
    if (end) return { who: end.who, wins: duel.fighters.map((f) => f.wins), ticks: t + 1 };
  }
  return null;
}

/** Something to keep, or null if the buttons do not make a whole match. `about`: { names, worn, watching }, and `foe` for a computer. */
export function makeFight(Duel, tape, { wounds = true, heralded = false, rules, when = Date.now(), ...about }) {
  const end = outcome(Duel, tape, wounds, heralded);
  if (!end) return null;
  return { v: 1, when, rules, wounds, heralded, ...about, ...end, buttons: pack(tape.map((side) => side.slice(0, end.ticks))) };
}

/** Gives one tick's buttons at a time, like an act of the demo, then a few seconds of the ending, then null. */
export class Replay {
  constructor(fight, Duel, after = 210) {
    this.spec = { title: '', fight };
    this.duel = new Duel({ wounds: fight.wounds, heralded: fight.heralded ?? false });
    this.tape = unpack(fight.buttons);
    this.t = 0;
    this.end = this.tape[0].length + after;
  }

  next() {
    const t = this.t++;
    if (t >= this.end) return null;
    return t < this.tape[0].length ? [decode(this.tape[0][t]), decode(this.tape[1][t])] : [{}, {}];
  }
}

// ---- the rules ----

/** The rules as one piece of code that can be run on its own, from the text of combat.js and trig.js. */
export const bundle = (combat, trig) => `${trig.replace(/^export /gm, '')}\n${combat.replace(/^import .*'\.\/trig\.js';$/m, '')}`;

/** The Duel that a kept copy of the rules describes. */
export async function duelFrom(code) {
  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  try { return (await import(/* @vite-ignore */ url)).Duel; } finally { URL.revokeObjectURL(url); }
}

// ---- the shelf ----

/** Whether players are offered to save a fight: on the menu after a match, and online by K or a button. People took it for saving how far they had got, so
 *  it is out of sight until there is a better place for it. Everything behind it still works, and whoever has saved fights still has them under More. */
export const OFFERED = false;

export class Shelf {
  /** `current`: { id, code } of the rules being played now. `box` is localStorage, or anything like it. */
  constructor(current, box) {
    this.current = current;
    try { this.box = box ?? localStorage; } catch { this.box = null; } // blocked
  }

  /** Newest first. */
  all() { try { return JSON.parse(this.box.getItem(LIST)) ?? []; } catch { return []; } }

  /** False if there is no room, or no saving here at all. Nothing already kept is ever lost to make room. */
  add(fight) {
    const list = this.all();
    if (list.length >= MOST) return false;
    const rules = RULES + fight.rules;
    let fresh = false;
    try {
      fresh = this.box.getItem(rules) === null;
      if (fresh) this.box.setItem(rules, this.current.code);
      this.box.setItem(LIST, JSON.stringify([fight, ...list]));
      return true;
    } catch {
      if (fresh) try { this.box.removeItem(rules); } catch { /* it was never there */ }
      return false;
    }
  }

  remove(when) {
    const list = this.all(), gone = list.find((f) => f.when === when), left = list.filter((f) => f !== gone);
    if (!gone) return;
    try {
      this.box.setItem(LIST, JSON.stringify(left));
      if (!left.some((f) => f.rules === gone.rules)) this.box.removeItem(RULES + gone.rules);
    } catch { /* as it was */ }
  }

  /** The Duel to play a fight with: today's, or the one it was fought with. Null if that has been lost. */
  async duelFor(fight, Duel, load = duelFrom) {
    if (fight.rules === this.current.id) return Duel;
    try { return await load(this.box.getItem(RULES + fight.rules)) ?? null; } catch { return null; }
  }
}
