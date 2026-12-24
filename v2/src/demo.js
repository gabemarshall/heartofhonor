// A scripted showcase. Each act presses buttons in a real duel, so what you see
// is the actual game; nothing is faked. Acts may also be a bot-versus-bot round.

import { Duel } from './combat.js';
import { makeBot } from './bots.js';

const A = { attack: 1 };
const UP = { up: true };
const DOWN = { down: true };
const IN = [{ right: true }, { left: true }];
const OUT = [{ left: true }, { right: true }];

/** Merges { tick: input } presses with inputs held between ticks. */
const play = (presses, holds = []) => (t) => Object.assign({}, presses[t], ...holds.filter(([a, b]) => t >= a && t < b).map((h) => h[2]));
const every = (n, from, to) => (t) => (t >= from && t < to && (t - from) % n === 0 ? A : {});
const both = (...fns) => (t, duel) => Object.assign({}, ...fns.map((fn) => fn(t, duel)));
const nothing = () => ({});
/** Hold up from one tick, thrust at another; or let go of up instead. */
const aimed = (from, thrust, until = thrust + 1) => (t) => ({ up: t === from, upHeld: t >= from && t < until, attack: t === thrust ? 1 : 0 });

export const ACTS = [
  { title: 'Heart of Honor', card: true, gap: 152, ticks: 170 },
  {
    title: 'One clean thrust ends it', note: 'Strike where they are not guarding', gap: 62, ticks: 230,
    red: play({ 25: UP, 45: A }), blue: nothing, expect: ['hit'],
  },
  {
    title: 'Block', note: 'Hold the same height', gap: 60, ticks: 120,
    red: play({ 25: A }), blue: nothing, expect: ['block'],
  },
  {
    title: 'Parry', note: 'Match their height at the last moment', gap: 60, ticks: 270,
    red: play({ 25: UP, 35: A }), blue: play({ 43: UP, 78: A }), expect: ['parry', 'hit'],
  },
  {
    title: 'Dodge', note: 'Sway out of the way, briefly untouchable', gap: 60, ticks: 130,
    red: play({ 25: UP, 35: A }), blue: play({ 47: { dodge: true } }), expect: ['dodge'],
  },
  {
    title: 'Charge', note: 'Double-tap forward to run, and thrust on the way', gap: 112, ticks: 230,
    red: play({ 15: DOWN, 30: { sprint: 1 }, 47: A }), blue: nothing, expect: ['sprint', 'hit'],
  },
  {
    title: 'Give ground', note: 'Double-tap back. It costs you dearly', gap: 62, ticks: 190,
    red: play({ 25: UP, 35: A }), blue: play({ 40: { sprint: 1 }, 90: { sprint: 1 } }), expect: ['sprint'], never: 'hit',
  },
  {
    title: 'The bind', note: 'Spears lock: tap to push', gap: 96, ticks: 190,
    red: both(play({}, [[10, 40, IN[0]]]), every(7, 40, 118)),
    blue: both(play({}, [[10, 40, IN[1]]]), every(12, 42, 108)), expect: ['bind', 'shove'], never: 'hit',
  },
  {
    title: 'Win it, then leap', note: 'Double-tap thrust. Their spear is down', gap: 96, ticks: 330,
    red: both(play({}, [[10, 40, IN[0]]]), every(7, 40, 97), play({ 122: A, 127: A, 133: UP })),
    blue: play({}, [[10, 40, IN[1]]]), expect: ['bind', 'shove', 'leap', 'hit'],
  },
  {
    title: 'Answer the leap', note: 'The loser starts low. Rise to meet it', gap: 96, ticks: 330,
    red: both(play({}, [[10, 40, IN[0]]]), every(7, 40, 97), play({ 122: A, 127: A })),
    blue: play({ 141: UP, 172: A }, [[10, 40, IN[1]]]), expect: ['bind', 'shove', 'leap', 'parry', 'hit'],
  },
  {
    title: 'Slip', note: 'Dodge at the very brink, and they fall past you', gap: 96, ticks: 330,
    red: both(play({}, [[10, 40, IN[0]]]), every(9, 40, 110)),
    blue: play({ 100: { dodge: true }, 118: A }, [[10, 40, IN[1]]]), expect: ['bind', 'slip', 'hit'],
  },
  {
    title: 'Too early', note: 'Lose your nerve and you are caught', gap: 96, ticks: 330,
    red: both(play({}, [[10, 40, IN[0]]]), every(9, 40, 70), play({ 90: A, 95: A })),
    blue: play({ 68: { dodge: true } }, [[10, 40, IN[1]]]), expect: ['bind', 'shove', 'leap', 'hit'],
  },
  {
    title: 'Go low', note: 'Fast. Once is a limp, twice and they are crippled', wounds: true, gap: 60, ticks: 330,
    red: play({ 20: DOWN, 35: A, 128: A }, [[84, 118, IN[0]]]), blue: play({}, [[76, 100, OUT[1]], [165, 320, OUT[1]]]), expect: ['wound', 'winded', 'wound'], never: 'hit',
  },
  {
    title: 'Go for the body', note: 'Bleeding keeps the heart racing', wounds: true, gap: 60, ticks: 230,
    red: play({ 15: DOWN }, [[80, 130, OUT[0]], [150, 200, IN[0]]]), blue: play({ 35: A }), expect: ['wound'],
  },
  {
    title: 'Mind your heart', note: 'Swing too much and you are winded', wounds: true, gap: 100, bpm: [118, 70], ticks: 420,
    red: every(48, 15, 150), blue: play({ 178: UP, 215: A }, [[165, 212, IN[1]]]), expect: ['winded', 'hit'],
  },
  {
    title: 'Throw it', note: 'Hold up to aim, thrust to throw. Finish them from afar', wounds: true, gap: 120, hurt: [null, 'mid'], ticks: 420,
    red: aimed(20, 62), blue: nothing, expect: ['throwing', 'throw', 'hit'],
  },
  {
    title: 'Or only pretend to', note: 'Let go of up, and go in under their guard', wounds: true, gap: 57, hurt: [null, 'mid'], ticks: 330,
    red: both(aimed(20, 999, 72), play({ 75: DOWN, 80: A })), blue: play({ 56: UP }), expect: ['throwing', 'fake', 'hit'], never: 'throw',
  },
  {
    title: 'It only goes so far', note: 'Less so when you are hurt. And now you have no spear', wounds: true, gap: 230, bpm: [150, 80], hurt: ['mid', null], ticks: 620,
    red: both(aimed(15, 82), play({ 262: { dodge: true } }, [[160, 430, OUT[0]]])),
    blue: both(play({}, [[60, 520, IN[1]]]), (t, duel) => (duel.gap < 64 && !duel.fighters[0].armed && t % 20 === 0 ? A : {})), expect: ['throw', 'stick', 'hit'],
  },
  {
    title: 'Mind the angle', note: 'What goes up...', wounds: true, gap: 150, bpm: [150, 80], hurt: ['mid', null], ticks: 560,
    red: aimed(10, 119), blue: nothing, expect: ['throwing', 'throw', 'hit'],
  },
  { title: 'Put it all together', bots: 4769, styles: ['aggressive', 'defensive'], wounds: true, gap: 110, ticks: 2400, expect: ['bind', 'slip', 'leap', 'parry', 'wound', 'sprint', 'hit'] },
  { title: 'Heart of Honor', card: true, gap: 152, ticks: 200 },
];

/** After winning a bind: double-tap, then raise the spear in the air. */
const leapUp = (t, { fighters: [me] }) => (me.leap === 38 || me.leap === 32 ? A : me.state === 'leap' && me.t === 4 ? UP : {});

/** A short reel for someone who already knows the game: the newest moves, then real fights. */
export const REEL = [
  { title: 'Heart of Honor', card: true, gap: 152, ticks: 100 },
  {
    title: 'The sway', note: 'Lean out of the way, then answer', wounds: true, gap: 52, hurt: ['mid', null], ticks: 330,
    red: play({ 30: UP, 45: A }), blue: play({ 63: { dodge: true }, 85: A }), expect: ['dodge', 'hit'],
  },
  {
    title: 'The charge', note: 'Run them down', wounds: true, gap: 116, ticks: 330,
    red: play({ 20: UP, 40: { sprint: 1 }, 58: A }), blue: nothing, expect: ['sprint', 'hit'],
  },
  {
    title: 'Give ground', note: 'Let them overreach, then make them pay', wounds: true, gap: 118, hurt: ['mid', null], ticks: 400,
    red: play({ 20: UP, 40: { sprint: 1 }, 54: A }), blue: play({ 62: { sprint: 1 }, 84: { sprint: -1 }, 90: A }), expect: ['sprint', 'sprint', 'sprint', 'hit'],
  },
  {
    title: 'Crash into the bind', note: 'Charge a matching spear', wounds: true, gap: 98, ticks: 420,
    red: both(play({ 30: { sprint: 1 } }), every(5, 56, 160), leapUp),
    blue: every(11, 58, 118), expect: ['sprint', 'bind', 'shove', 'leap', 'hit'],
  },
  { title: '', bots: 1135, styles: ['defensive', 'patient'], wounds: true, gap: 120, ticks: 2400, expect: ['sprint', 'dodge', 'hit'] },
  { title: '', bots: 1885, styles: ['patient', 'balanced'], wounds: true, gap: 120, ticks: 2400, expect: ['sprint', 'slip', 'hit'] },
  { title: '', bots: 537, styles: ['patient', 'patient'], wounds: true, gap: 120, ticks: 2400, expect: ['sprint', 'parry', 'hit'] },
  { title: 'Heart of Honor', card: true, gap: 152, ticks: 170 },
];

const RED_BLUE = { watching: [2, 3] };
const GREEN_GOLD = { fighting: [2, 3], names: ['Green', 'Gold'], watching: [0, 1] };

/** About the onlookers. `view` is for the video: the left edge of a close-up half the screen wide. */
export const CROWD = [
  { ...RED_BLUE, title: 'Heart of Honor', card: true, gap: 152, ticks: 130 },
  {
    ...RED_BLUE, title: 'The village has come to watch', note: 'So have the knights who fight next', wounds: true, gap: 116, ticks: 260,
    red: play({}, [[40, 58, IN[0]], [150, 175, OUT[0]]]), blue: play({}, [[60, 74, OUT[1]], [160, 180, IN[1]]]), never: 'hit',
  },
  { ...RED_BLUE, title: 'Green cannot keep still', view: 0, fidget: 0, wounds: true, gap: 110, ticks: 300, red: nothing, blue: nothing },
  { ...RED_BLUE, title: 'Gold likes to be noticed', view: 160, fidget: 1, wounds: true, gap: 110, ticks: 270, red: nothing, blue: nothing },
  { ...GREEN_GOLD, title: 'Red is itching to fight', view: 0, fidget: 0, wounds: true, gap: 110, ticks: 270, red: nothing, blue: nothing },
  { ...GREEN_GOLD, title: 'Blue is made of stone', view: 160, fidget: 1, wounds: true, gap: 110, ticks: 240, red: nothing, blue: nothing },
  {
    ...RED_BLUE, title: 'They lean in for a bind', view: 30, wounds: true, gap: 96, ticks: 210,
    red: both(play({}, [[20, 50, IN[0]]]), every(9, 50, 190)), blue: both(play({}, [[20, 50, IN[1]]]), every(9, 54, 190)), expect: ['bind'], never: 'hit',
  },
  {
    ...RED_BLUE, title: 'Flinch at a wound', view: 30, wounds: true, gap: 60, ticks: 190,
    red: nothing, blue: play({ 20: DOWN, 45: A }), expect: ['wound'], never: 'hit',
  },
  {
    ...RED_BLUE, title: 'And cheer a kill', wounds: true, gap: 60, ticks: 330,
    red: play({ 20: UP, 40: A }), blue: nothing, expect: ['hit'],
  },
  { ...GREEN_GOLD, title: '', bots: 342, styles: ['aggressive', 'balanced'], wounds: true, gap: 120, ticks: 2400, expect: ['sprint', 'leap', 'hit'] },
  { ...RED_BLUE, title: 'Heart of Honor', card: true, gap: 152, ticks: 180 },
];

/** Runs one act: next() gives this tick's two inputs, or null when it is finished. */
export class Act {
  constructor(spec) {
    this.spec = spec;
    this.t = 0;
    this.duel = new Duel({ wounds: spec.wounds });
    const [a, b] = this.duel.fighters;
    const gap = spec.gap ?? 60;
    a.x = 160 - gap / 2;
    b.x = 160 + gap / 2;
    (spec.bpm ?? []).forEach((bpm, i) => { this.duel.fighters[i].bpm = bpm; });
    (spec.hurt ?? []).forEach((wound, i) => { if (wound) Object.assign(this.duel.fighters[i], { wound, [wound === 'mid' ? 'body' : 'legs']: 1 }); });
    this.duel.setPhase('fight');
    this.bots = spec.bots ? [0, 1].map((side) => makeBot(side, spec.bots, spec.styles[side])) : null;
  }

  next() {
    const t = this.t++;
    if (t >= this.spec.ticks || (this.duel.phase === 'over' && this.duel.t > 150)) return null;
    if (this.spec.card) return [{}, {}];
    return this.bots ? this.bots.map((bot) => bot(this.duel)) : [this.spec.red(t, this.duel), this.spec.blue(t, this.duel)];
  }
}
