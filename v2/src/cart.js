// The King's tax cart, met on the road between two realms, to be smashed to firewood before its guards are back with fresh horses.
// These are its rules, with no Phaser; src/wagon.js draws it. One knight has the yard to themselves, with the same moves as in a duel (see
// practice.js), and the cart stands where the dummy would. It runs on one machine only.
//
// The cart is a list of pieces, each at some height and some way along. A blow lands on the nearest one at its own height, or if there is nothing
// left there on the nearest of all, so that every way of going at it gets somewhere. As the near end goes to pieces the knight can walk further in.
import { ARENA, NO_INPUT, TUNE } from './combat.js';
import { Practice } from './practice.js';

export const LIMIT = 35 * 60;      // ticks to do it in
const READY = 100;                 // ticks to look at it first
const TALLY = 300;                 // and to look at what is left...
const STANDOFF = 690;              // ...which takes longer when its guards are back: see guards.js
const ENOUGH = 260;                // from here a thrust moves things along
export const NEAR = 188;           // where the near end stands
export const BAY = 34;             // it is three of these long
const TIP = 54;                    // how far in front of them a thrust gets

const POWER = [0.95, 1.1, 1.35];     // a low, mid or high thrust. High takes longest
const SURGE = 2.7;
const THROWN = 2;
const HELMET = 0.7;
const WEARY = 0.7;                // what is left of any of them out of breath
const SHAKY = 2;                   // with no more than this left in it, all the rest comes down together

/** Gold hidden about it, by the piece. It spills when that piece is gone. */
const GOLD = { gate: 1, side: 3, cover: 1, wheel: 2, load0: 8, load1: 8, load2: 14 };
const worth = (name) => GOLD[name] ?? GOLD[name.replace(/\d/, '')];

const LOW = [0], MID = [1], HIGH = [2], EITHER = [1, 2];
/** name: heights, from, to, blows it can take, bay */
const PIECES = {
  wheel0: [LOW, 3, 27, 3, 0], wheel1: [LOW, 75, 99, 3, 2],
  gate: [MID, 0, 3, 2, 0],
  side0: [MID, 2, 34, 2, 0], side1: [MID, 34, 68, 2, 1], side2: [MID, 68, 102, 2, 2],
  cover0: [HIGH, 0, 34, 2, 0], cover1: [HIGH, 34, 68, 2, 1], cover2: [HIGH, 68, 102, 2, 2],
  load0: [EITHER, 4, 32, 2, 0], load1: [EITHER, 38, 66, 2, 1], load2: [EITHER, 72, 100, 2, 2],
};

export class CartRound extends Practice {
  constructor() {
    super(0);
    this.cart = true;
    this.pieces = Object.entries(PIECES).map(([name, [heights, from, to, hp, bay]]) => ({ name, heights, from, to, hp, full: hp, bay }));
    this.whole = this.left;
    this.gold = 0;          // spilled so far
    this.wait = READY;
    this.clock = LIMIT;
    this.done = null;       // once it is over: { smashed, t }, where `t` is how long it took
    this.after = 0;
    this.cleared = [false, false, false];
    this.settle();
  }

  get standing() { return this.pieces.filter((p) => p.hp > 0); }
  get left() { return this.pieces.reduce((n, p) => n + p.hp, 0); }
  /** How much of it is in pieces, 0 to 1. */
  get ruin() { return 1 - this.left / this.whole; }
  /** Where the camera looks: from them to the middle of what is left. */
  get eyes() { return [this.fighters[0].x, NEAR + 62]; }

  /** What there is for the people whose it was: 0 for nothing, then a little, enough, a lot, and 4 for all of it. */
  get plenty() {
    const share = this.gold / this.pieces.reduce((n, p) => n + worth(p.name), 0);
    return share === 0 ? 0 : share < 0.3 ? 1 : share < 0.6 ? 2 : share < 1 ? 3 : 4;
  }

  spill(p) {
    this.gold += worth(p.name);
    this.emit('gold', { n: worth(p.name), at: NEAR + (p.from + p.to) / 2 });
  }

  piece(name) { return this.pieces.find((p) => p.name === name); }

  /** 0 whole, 1 knocked about, 2 hanging on, 3 gone. */
  static stage(p) { return p.hp <= 0 ? 3 : p.hp >= p.full ? 0 : p.hp > p.full / 2 ? 1 : 2; }

  step(a = NO_INPUT) {
    const idle = this.wait > 0 || this.done;
    const events = super.step(idle ? NO_INPUT : a, NO_INPUT);
    if (this.wait > 0) {
      if (--this.wait === 0) this.emit('go');
    } else if (!this.done) {
      if (--this.clock <= 0) this.finish(false); // the clock does not stop for a blow landing
    } else if (!this.told && (++this.after >= (this.done.smashed ? TALLY : STANDOFF) || (this.after > ENOUGH && a.attack))) {
      this.told = true;
      this.t = 0;
      this.emit('tally', this.done);
    }
    return events;
  }

  /** They can come as close as whatever still stands. */
  settle() {
    const edge = Math.min(...this.standing.map((p) => p.from), 3 * BAY);
    this.dummy.x = NEAR + edge + 5;
  }

  /** What a blow at this height would land on, from pieces that `can` be reached. */
  target(height, can) {
    const open = this.standing.filter((p) => can(p) && !(p.name.startsWith('load') && ['side', 'cover'].every((k) => this.piece(k + p.bay).hp > 0)));
    const near = (list) => list.reduce((a, b) => (a && a.from <= b.from ? a : b), null);
    return near(open.filter((p) => p.heights.includes(height))) ?? near(open);
  }

  resolveSpears() {
    const me = this.fighters[0];
    if (me.state !== 'strike' || me.spent || this.done) return;
    const tip = me.x + TIP + (me.surge ? TUNE.surgeReach : 0);
    const p = this.target(me.guard, (q) => NEAR + q.from <= tip);
    if (!p) return;
    me.spent = true;
    this.batter(p, POWER[me.guard] * (me.surge ? SURGE : 1), { x: Math.min(tip, NEAR + p.from + 6), height: me.guard, surge: me.surge });
    me.rush = false;
  }

  letFly(f) {
    super.letFly(f);
    this.spears.at(-1).passed = true; // there is no knight for it to meet: see fly
  }

  /** The point goes into whatever part of the cart it comes down on. */
  fly(s) {
    super.fly(s);
    if (s.state !== 'air' && s.state !== 'stuck') return;
    const slope = s.a * Math.PI / 180, x = s.x + Math.cos(slope) * 28, y = s.y - Math.sin(slope) * 28;
    if (this.done || y > 48) return;
    const height = y > 22 ? 2 : y > 12 ? 1 : 0;
    const p = this.target(height, (q) => NEAR + q.from <= x + 1 && NEAR + q.to >= x - 1);
    if (!p) return;
    this.batter(p, THROWN, { x, height, thrown: true });
    this.drop(s, this.dummy.x - TUNE.wrench);
  }

  helmetMeets(h, def) {
    Object.assign(h, { passed: true, vx: h.vx * -0.25, vy: 1.5 });
    if (this.done) return;
    const height = h.y > 20 ? 2 : h.y > 11 ? 1 : 0;
    const p = this.target(height, (q) => NEAR + q.from <= def.x + 12);
    if (p) this.batter(p, HELMET, { x: def.x, height, thrown: true });
  }

  /** A blow lands, and whatever follows from it. */
  batter(p, force, how) {
    const weary = this.fighters[0].winded;
    this.damage(p, force * (weary ? WEARY : 1), how);
    this.freeze = how.surge ? 9 : p.hp <= 0 ? 7 : how.thrown ? 6 : 4;
    if (this.left <= SHAKY) this.finish(true);
    this.settle();
  }

  damage(p, n, how = {}) {
    if (p.hp <= 0) return;
    p.hp = Math.max(0, p.hp - n);
    if (p.hp < 0.15) p.hp = 0; // hanging by a splinter
    this.emit('chop', { name: p.name, at: NEAR + (p.from + p.to) / 2, stage: CartRound.stage(p), blow: how.x !== undefined, ...how });
    if (p.hp > 0) return;
    this.spill(p);
    const { name, bay } = p, of = (k) => this.piece(k + bay);
    if (name.startsWith('wheel')) {
      // Down it comes on that corner, and nothing on it likes that.
      this.emit('lurch', { end: bay ? 1 : 0 });
      this.standing.forEach((q) => { if (!q.name.startsWith('wheel')) this.damage(q, q.bay === bay ? 0.7 : 0.3); });
    } else if (name.startsWith('side')) this.damage(of('cover'), 0.5); // which was nailed to it
    if (['side', 'cover'].some((k) => name.startsWith(k)) && of('side').hp + of('cover').hp === 0) this.damage(of('load'), 1); // nothing holds that in
    if (!this.cleared[bay] && this.standing.every((q) => q.bay !== bay)) {
      this.cleared[bay] = true;
      this.emit('clear', { bay });
    }
  }

  finish(smashed) {
    if (this.done) return;
    if (smashed) this.standing.forEach((p) => this.spill(p));
    this.done = { smashed, t: LIMIT - this.clock, plenty: this.plenty };
    if (smashed) {
      this.emit('smashed', { rest: this.standing.map((p) => p.name) });
      this.pieces.forEach((p) => { p.hp = 0; });
      this.cleared.forEach((was, bay) => { if (!was) { this.cleared[bay] = true; this.emit('clear', { bay }); } });
    } else this.emit('timeup');
  }

  drop(s, at) { super.drop(s, Math.max(ARENA.left + 4, at)); }
}
