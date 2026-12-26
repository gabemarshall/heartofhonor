// Story mode: one knight, the road through every other knight's realm, and the King at the end of it.
// No Phaser in here: only who comes next, how good they are, and how far somebody has got.
import { ORDER } from './realms/list.js';
import { KING, LIVERIES } from './livery.js';
import { LEANS } from './bots.js';

// How good each opponent on the road is, as in `skilled` in bots.js: the first two are beginners, then a little better every time.
// The one before the King fights as well as the Hard setting, and the King better than that.
export const LADDER = [0, 0, 0.45, 0.8, 1.1, 1.35, 1.6, 1.9, 2.3, 3, 3.6];
// How each of them likes to fight.
const MANNERS = { green: 'balanced', blue: 'defensive', orange: 'aggressive', gold: 'balanced', teal: 'defensive', pink: 'aggressive', red: 'aggressive', violet: 'balanced', rust: 'defensive', silver: 'patient', black: 'defensive', king: 'defensive' };

/** The realms in the way of `me`, a place in LIVERIES. Nobody has to conquer their own. */
export const road = (me) => ORDER.filter((key) => key !== LIVERIES[me].key);

/** The weather a realm has in the story: the frozen one is under snow, and the moor under fog. */
export const natural = (key) => ({ silver: 'snow', black: 'fog' })[key] ?? 'none';

const PATIENCE = 7; // the first step with anybody patient at it: they are hard to beat however slow they are

/** How everybody on the road fights, up to `step`: { style, lean }. It is dealt afresh for each journey, by its `seed`, so that no two are alike, but
 *  whoever beat you is the same when you come back. Half of them fight as they like to, and nobody fights in the style of the one before. */
export function temper(me, step, seed = 0) {
  let s = (seed * 7919 + me * 104729 + 12345) % 2147483647, last = null, out = null;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const [i, key] of road(me).entries()) {
    if (i > step) break;
    const may = Object.keys(LEANS).filter((k) => k !== last && (k !== 'patient' || i >= PATIENCE)), own = MANNERS[key];
    const [a, b, c] = [rnd(), rnd(), rnd()];
    const style = key === 'king' || (a < 0.5 && may.includes(own)) ? own : may[Math.floor(b * may.length)];
    // The King is always himself, and nobody is stubborn just before him, which is harder than he should have to follow.
    const leans = LEANS[style].filter((n) => n <= 1 || i < LADDER.length - 2);
    out = { style, lean: key === 'king' ? 1 : leans[Math.floor(c * leans.length)] };
    last = style;
  }
  return out;
}

/** The fight at a step of it: whose realm, who they are, how they fight and how well. The first two throw nothing. */
export function trial(me, step, seed = 0) {
  const key = road(me)[step];
  if (!key) return null;
  const foe = key === 'king' ? KING : LIVERIES.findIndex((l) => l.key === key);
  return { step, key, foe, ...temper(me, step, seed), skill: LADDER[step], timid: step < 2, weather: natural(key) };
}

const KEY = 'heart-of-honor-story';
const SEEDS = 1e5;

/** How far they have got, kept between visits where the browser allows it. `box` is localStorage, or anything like it. */
export class Journey {
  constructor(box) {
    try { this.box = box ?? localStorage; } catch { this.box = null; }
    Object.assign(this, { me: 0, step: 0, crowned: false, seed: 0 });
    try {
      const { me, step, crowned, seed } = JSON.parse(this.box.getItem(KEY)) ?? {};
      if (LIVERIES[me]) this.me = me;
      if (Number.isInteger(step) && step >= 0 && step < LADDER.length) this.step = step;
      if (Number.isInteger(seed) && seed >= 0 && seed < SEEDS) this.seed = seed;
      this.crowned = crowned === true; // has beaten the King, some time
    } catch { /* nothing kept, or nothing we can read */ }
  }

  save() { try { this.box.setItem(KEY, JSON.stringify({ me: this.me, step: this.step, crowned: this.crowned, seed: this.seed })); } catch { /* private browsing */ } }
  begin(me, seed = Math.floor(Math.random() * SEEDS)) { Object.assign(this, { me, step: 0, seed }); this.save(); }
  get trial() { return trial(this.me, this.step, this.seed); }
  get under() { return this.step > 0; }

  /** They won. True if that was the King, and the road starts again from the beginning. */
  won() {
    const last = this.step >= LADDER.length - 1;
    this.step = last ? 0 : this.step + 1;
    if (last) { this.crowned = true; this.seed = Math.floor(Math.random() * SEEDS); }
    this.save();
    return last;
  }
}
