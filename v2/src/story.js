// Story mode: one knight, the road through every other knight's realm, and the King at the end of it.
// No Phaser in here: only who comes next, how good they are, and how far somebody has got.
import { ORDER } from './realms/list.js';
import { KING, LIVERIES } from './livery.js';
import { LEANS } from './bots.js';
import { mend } from './following.js';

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

/** What may be met on the road between two realms. Each run meets each of them once. */
export const OUTINGS = ['cart', 'master'];
/** How many realms are behind them when they meet the tax cart: two, more often than not, or else three or four. It comes from the journey's `seed`, so
 *  that leaving and coming back changes nothing. */
export const cartAfter = (seed) => { const luck = (seed * 7907 + 31) % 100; return luck < 50 ? 2 : luck < 80 ? 3 : 4; };
/** And when they meet the old master, if they have not in this run (src/meeting.js): one or two realms after the cart. Whoever loses a match before that meets him there and then. */
export const masterAfter = (seed) => cartAfter(seed) + 1 + (seed * 6151 + 17) % 2;

const KEY = 'heart-of-honor-story';
const SEEDS = 1e5;
const WINS = 3; // rounds to a match
const whole = (n, below) => Number.isInteger(n) && n >= 0 && n < below;

/** One run at the crown, kept between visits where the browser allows it. Whoever loses a match may wager
 *  something and fight it again. Winning that keeps them on the road, winning the one after it as well buys back what they wagered, and losing before then is
 *  the end of the run.
 *  `box` is localStorage, or anything like it. */
export class Journey {
  constructor(box) {
    try { this.box = box ?? localStorage; } catch { this.box = null; }
    // `spared`: what they had to wager is wagered, and not won back yet. `pledged`: the step they wagered it at, or null. `freed`: how many realms were behind them
    // when they last won it back, or 0. `beaten`: has lost a match in this run, whatever came of it.
    // `best`: most realms won in a run that is over. `perfect`: has taken the crown without losing a match, some time.
    // `tally`: rounds won and lost in all the matches of this run that are over.
    // `folk`: the people who know them by now, and `word`: what is said of them, both for src/following.js and never to be shown.
    // `fight`: the one under way, { wins, round, live }, where `live` is that a round of it is being fought at this moment.
    // `outed`: how many realms were behind them when they met it, or 0. `feats`: their best time at each of OUTINGS, in ticks, from any run.
    // `met`: the old master, in any run, which is what opens his lessons in practice. `friend`: and in this one, which is what puts him on the map. `keen`: did well enough against him for the last of them.
    Object.assign(this, { met: false, friend: false, keen: false, me: 0, step: 0, seed: 0, spared: false, pledged: null, freed: 0, beaten: false, fight: null, best: 0, crowned: false, perfect: false, outed: 0, feats: {}, folk: [], word: 0, tally: [0, 0] });
    try {
      const { me, step, seed, spared, pledged, freed, beaten, fight, best, crowned, perfect, outed, feats, folk, word, tally, met, friend, keen } = JSON.parse(this.box.getItem(KEY)) ?? {};
      if (LIVERIES[me]) this.me = me;
      if (whole(step, LADDER.length)) this.step = step;
      if (whole(seed, SEEDS)) this.seed = seed;
      this.spared = spared === true;
      // Kept from when it could not be won back: nobody knows where it was wagered, so say the last realm.
      if (this.spared) this.pledged = whole(pledged, this.step + 1) ? pledged : Math.max(0, this.step - 1);
      if (whole(freed, LADDER.length)) this.freed = freed;
      this.beaten = beaten === true || this.spared;
      this.outed = whole(outed, LADDER.length) ? outed : fight ? this.step : 0; // in the middle of a fight kept from before there were any
      for (const k of OUTINGS) if (whole(feats?.[k], 1e6)) this.feats[k] = feats[k];
      this.crowned = crowned === true;
      this.met = met === true;
      this.friend = this.met && (friend ?? (this.step > 0 || this.spared || !!fight)) === true; // from when once was enough: whoever is on their way keeps him
      this.keen = keen === true;
      this.perfect = perfect === true;
      this.folk = mend(folk);
      if (tally?.length === 2 && tally.every((n) => whole(n, 1000))) this.tally = [...tally];
      if (Number.isFinite(word) && Math.abs(word) <= 1) this.word = word;
      this.best = this.crowned ? LADDER.length : whole(best, LADDER.length + 1) ? best : 0;
      if (fight?.wins?.length === 2 && fight.wins.every((n) => whole(n, WINS + 1)) && whole(fight.round, 1000)) this.fight = { wins: fight.wins, round: fight.round, live: fight.live === true };
    } catch { /* nothing kept, or nothing we can read */ }
    this.settle();
  }

  /** The game was closed in the middle of a fight. Whatever round was on is lost, or closing it would be a way out of losing. */
  settle() {
    const { fight } = this;
    if (!fight) return;
    if (fight.live) { fight.live = false; fight.wins[1]++; fight.round++; }
    if (fight.wins[1] >= WINS) this.lost();
    else if (fight.wins[0] >= WINS) { // it was over, but for saying so. For the King they must be there to see it
      if (this.step === LADDER.length - 1) fight.wins[0] = WINS - 1; else this.won();
    }
    this.save();
  }

  save() {
    const { me, step, seed, spared, pledged, freed, beaten, fight, best, crowned, perfect, outed, feats, folk, word, tally, met, friend, keen } = this;
    try { this.box.setItem(KEY, JSON.stringify({ me, step, seed, spared, pledged, freed, beaten, fight, best, crowned, perfect, outed, feats, folk, word, tally, met, friend, keen })); } catch { /* private browsing */ }
  }

  /** Where the fight has got to. `live`: a round is starting, and not just over. */
  score(wins, round, live) { this.fight = { wins: [...wins], round, live }; this.save(); }

  begin(me, seed = Math.floor(Math.random() * SEEDS)) { this.end(); Object.assign(this, { me, seed }); this.save(); }

  /** The run is over, however it went, and the next one would start from the beginning. */
  end() {
    this.best = Math.max(this.best, this.step);
    Object.assign(this, { step: 0, spared: false, pledged: null, freed: 0, beaten: false, friend: false, fight: null, outed: 0, folk: [], word: 0, tally: [0, 0], seed: Math.floor(Math.random() * SEEDS) });
  }

  get trial() { return trial(this.me, this.step, this.seed); }
  /** Which of OUTINGS they will meet on the way to the next fight, if any. */
  get outing() {
    if (this.fight) return null;
    if (!this.outed && this.step === cartAfter(this.seed)) return 'cart';
    return !this.friend && (this.spared || (this.step >= masterAfter(this.seed) && this.outed !== this.step)) ? 'master' : null;
  }

  /** They have met the old master. */
  meet() { this.met = this.friend = true; this.save(); }
  impress() { if (!this.keen) { this.keen = true; this.save(); } }

  /** They have been through it, or gone round it. */
  passed() { this.outed = this.step; this.save(); }

  /** How long they took over one of OUTINGS, or null if they did not manage it. Says what their best is. */
  feat(kind, ticks) {
    if (ticks !== null && !(this.feats[kind] <= ticks)) { this.feats[kind] = ticks; this.save(); }
    return this.feats[kind];
  }

  /** What people make of them now. It is kept the next time anything is. */
  known(folk, word) { Object.assign(this, { folk, word }); }

  /** What there is to say of their wager at this step: 'again' if this is the match they wagered it on, 'owing' if winning this one buys it back, 'freed' if the last one did, or null. */
  get pledge() {
    if (this.spared) return this.pledged === this.step ? 'again' : 'owing';
    return this.freed && this.freed === this.step ? 'freed' : null;
  }

  get under() { return this.step > 0 || this.spared || !!this.fight; }

  /** The match they were in is over: its rounds go on their record. */
  count() { this.fight?.wins.forEach((n, i) => { this.tally[i] += n; }); this.fight = null; }

  /** They won. Null, or if that was the King, { perfect }, and the road starts again from the beginning. */
  won() {
    const last = this.step >= LADDER.length - 1, perfect = !this.beaten, bought = this.pledge === 'owing';
    this.step++;
    if (bought) Object.assign(this, { spared: false, pledged: null, freed: this.step });
    this.count();
    if (last) { this.end(); this.crowned = true; this.perfect ||= perfect; }
    this.save();
    return last ? { perfect } : null;
  }

  /** They lost. Null if they have something to wager, or else how the run ended: { key, step, best, fresh }, where `fresh` is further than ever before. */
  lost() {
    this.count();
    if (!this.spared) { Object.assign(this, { spared: true, pledged: this.step, beaten: true }); this.save(); return null; }
    const { step, best } = this, { key } = this.trial;
    this.end();
    this.save();
    return { key, step, best: this.best, fresh: step > best };
  }
}
