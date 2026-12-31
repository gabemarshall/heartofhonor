// The knights' voices: recordings of real people, crushed as the death sound of 2013 was (scripts/crush.py). They are in public/assets/voices, each as an .ogg and an .mp3, and named for
// the voice, what it is and which one: WL_WOUND_1. Add WL_WOUND_4 and it is used; a new voice needs somebody to speak for as well, in SPEAKS.

/** Whose voice each knight has, by their key in livery.js, and how fast to play it, which is also how deep: one voice can be several people. */
export const SPEAKS = {
  red: ['WL', 1], blue: ['GB', 1], green: ['GB', 0.95], gold: ['WL', 0.95], violet: ['GB', 1.05], black: ['WL', 0.9], silver: ['GB', 0.91], orange: ['WL', 1.05],
  teal: ['WL', 0.98], pink: ['AN', 1], rust: ['GB', 0.88], king: ['WL', 0.86],
};
const NAME = /^([A-Z0-9]+)_(DEATH|WOUND|THRUST)_(\d+)$/; // only some voices have a THRUST, and whoever has none leaps in silence
const SHARED = 'OG_DEATH_1';         // the death of 2013. It is nobody's voice and everybody's, and is always played just as it was
const LENT = ['GB'];                 // voices whose deaths every knight may die, as well as their own, until there are more voices
const OFTEN = 0.5;                   // how many of those struck down die with it. Whoever bleeds to death always does
const SHOUT = { AN_THRUST_1: 0.08, AN_THRUST_2: 0.57 }; // how many seconds into a THRUST its loudest part is, which is what the spear should land with
const TWINS = 0.93;                  // if both are the same knight, the second is this much deeper

const pick = (list, roll) => list[Math.min(list.length - 1, Math.floor(roll * list.length))]; // not the one in banter.js, which would rather say nothing than repeat itself

/** What there is, from the names of the files: { WL: { DEATH: [...], WOUND: [...], THRUST: [...] } }. */
export function takes(names) {
  const all = {};
  for (const name of names) {
    const [, voice, kind] = NAME.exec(name) ?? [];
    if (voice) ((all[voice] ??= { DEATH: [], WOUND: [], THRUST: [] })[kind]).push(name);
  }
  return all;
}

/** Knows when a wound is worth crying out over, and which death to die. On every so many wounds it sounded like a mistake, so a cry means that a leg is finished, or both are.
 *  It lasts from match to match. */
export class Pain {
  constructor(names, luck = Math.random) { Object.assign(this, { takes: takes(names), luck, last: {} }); this.wear(['red', 'blue']); this.healed(); }

  /** Who the two are: keys from livery.js. Returns the names of all they may say. */
  wear(keys) {
    this.voices = keys.map((key, i) => { const [voice, rate] = SPEAKS[key] ?? []; return { voice, rate: i && key === keys[0] ? rate * TWINS : rate }; });
    return [...new Set([SHARED, ...this.voices.flatMap(({ voice }) => ['DEATH', 'WOUND', 'THRUST'].flatMap((kind) => this.may(voice, kind)))])];
  }

  /** What a voice has of a kind, and what it is lent. */
  may(voice, kind) { return [...new Set([voice, ...(kind === 'DEATH' ? LENT : [])])].flatMap((v) => this.takes[v]?.[kind] ?? []); }

  /** A round begins, and both can walk. */
  healed() { this.worst = [0, 0]; }

  /** One of a kind, but never the same one twice running if there is another. { key, rate }, or null if they have none. */
  say(who, kind) {
    const { voice, rate } = this.voices[who], all = this.may(voice, kind), slot = kind === 'DEATH' ? kind : `${voice}_${kind}`;
    if (!all.length) return null;
    const others = all.filter((key) => key !== this.last[slot]), key = this.last[slot] = pick(others.length ? others : all, this.luck());
    return { key, rate: rate + (this.luck() - 0.5) * 0.08 };
  }

  /** Another wound. Returns { key, rate, volume } for the cry if it is one that cripples them, or that brings them to their knees, which is louder and deeper, or null. */
  saw(e) {
    const bad = e.down ? 2 : e.crippled ? 1 : 0;
    if (bad <= this.worst[e.who]) return null;
    this.worst[e.who] = bad;
    const cry = this.say(e.who, 'WOUND');
    return cry && { ...cry, rate: cry.rate - (bad > 1 ? 0.06 : 0), volume: bad > 1 ? 0.75 : 0.6 };
  }

  /** They leap, or lunge at the end of a run, and the spear lands in so many seconds. A plain thrust is silent: a cry as it is drawn back would tell it from a feint.
   *  The loudest part comes as it lands, so a long cry begins partway in (`seek`), and a short one waits (`delay`). Returns { key, rate, volume, seek, delay }, or null. */
  thrust(who, lands) {
    const cry = this.say(who, 'THRUST');
    if (!cry) return null;
    const early = (SHOUT[cry.key] ?? 0) - lands * cry.rate; // in seconds of the recording
    return { ...cry, volume: 0.45, seek: Math.max(0, early), delay: Math.max(0, -early / cry.rate) };
  }

  /** A death, or running out of blood, which is quieter. Returns { key, rate, volume }. */
  died(who, bled = false) {
    const own = !bled && this.luck() >= OFTEN ? this.say(who, 'DEATH') : null;
    return { ...(own ?? { key: SHARED, rate: 1 }), volume: bled ? 0.45 : 0.8 };
  }
}
