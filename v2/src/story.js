// Story mode: one knight, the road through every other knight's realm, and the King at the end of it.
// No Phaser in here: only who comes next, how good they are, and how far somebody has got.
import { ORDER } from './realms/list.js';
import { KING, LIVERIES } from './livery.js';

// How good each opponent on the road is, as in `skilled` in bots.js: the first two are beginners, then a little better every time.
// The one before the King fights as well as the Hard setting, and the King better than that.
export const LADDER = [0, 0, 0.45, 0.8, 1.1, 1.35, 1.6, 1.9, 2.3, 3, 3.6];
// How each of them fights. Nobody early on is patient, who are hard to beat however slow they are.
const MANNERS = { green: 'balanced', blue: 'defensive', orange: 'aggressive', gold: 'balanced', teal: 'defensive', pink: 'aggressive', red: 'aggressive', violet: 'balanced', rust: 'defensive', silver: 'patient', black: 'defensive', king: 'defensive' };

/** The realms in the way of `me`, a place in LIVERIES. Nobody has to conquer their own. */
export const road = (me) => ORDER.filter((key) => key !== LIVERIES[me].key);

/** The weather a realm has in the story: the frozen one is under snow, and the moor under fog. */
export const natural = (key) => ({ silver: 'snow', black: 'fog' })[key] ?? 'none';

/** The fight at a step of it: whose realm, who they are, how they fight and how well. The first two throw nothing. */
export function trial(me, step) {
  const key = road(me)[step];
  if (!key) return null;
  const foe = key === 'king' ? KING : LIVERIES.findIndex((l) => l.key === key);
  return { step, key, foe, style: MANNERS[key], skill: LADDER[step], timid: step < 2, weather: natural(key) };
}

const KEY = 'heart-of-honor-story';

/** How far they have got, kept between visits where the browser allows it. `box` is localStorage, or anything like it. */
export class Journey {
  constructor(box) {
    try { this.box = box ?? localStorage; } catch { this.box = null; }
    Object.assign(this, { me: 0, step: 0, crowned: false });
    try {
      const { me, step, crowned } = JSON.parse(this.box.getItem(KEY)) ?? {};
      if (LIVERIES[me]) this.me = me;
      if (Number.isInteger(step) && step >= 0 && step < LADDER.length) this.step = step;
      this.crowned = crowned === true; // has beaten the King, some time
    } catch { /* nothing kept, or nothing we can read */ }
  }

  save() { try { this.box.setItem(KEY, JSON.stringify({ me: this.me, step: this.step, crowned: this.crowned })); } catch { /* private browsing */ } }
  begin(me) { Object.assign(this, { me, step: 0 }); this.save(); }
  get trial() { return trial(this.me, this.step); }
  get under() { return this.step > 0; }

  /** They won. True if that was the King, and the road starts again from the beginning. */
  won() {
    const last = this.step >= LADDER.length - 1;
    this.step = last ? 0 : this.step + 1;
    if (last) this.crowned = true;
    this.save();
    return last;
  }
}
