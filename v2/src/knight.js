// Draws one fighter from its combat state, using the frames made by
// scripts/draw_knights.py. Each of those frames says where its spear sits.
// A healthy knight's walk and death are the original 2013 frames.

import Phaser from 'phaser';
import { ARENA, HAULED, STAYS, TUNE, aimAngle, bareheaded, dodgeSafe, downed, heftAngle } from './combat.js';
import { clothe } from './livery.js';

const HELMET_Y = 32 / 44;             // the middle of the loose helmet within its frame
const HEADSHOT_LANDS = 47;            // ticks until the body hits the ground
const LET_GO = 8;                     // ticks before the killer gives up on pulling a spear out
// The frames at which knees (or a spear's butt) and body meet the ground, how far in front of where they stood, how far they are
// knocked back, and the frame by which a thrown spear has swung from the angle it struck at to the one it is drawn at.
const FALLS = {
  run: { knees: [], body: [8], at: -16, slide: 5, settle: 5 },
  fold: { knees: [3], body: [8], at: 12, slide: 0 },
  flung: { knees: [], body: [4, 6], at: -16, slide: 16 },
  kneel: { knees: [4], body: [], at: 2, slide: 0 },
  sit: { knees: [], body: [2], at: -2, slide: 0, seated: 3 },
  arm: { knees: [], body: [9], at: -16, slide: 4 },
  spike: { knees: [5], body: [], at: 0, slide: 3, settle: 3 },
  pole: { knees: [], body: [9], at: -16, slide: 0, settle: 1 },
  pry: { knees: [], body: [12], at: 10, slide: 0 },
  boot: { knees: [], body: [6], at: -16, slide: 4 },
};
// Getting a spear back. `free` is the frame it comes out at, `tugs` the ones where it is pulled at, and `lets` and `takes` when they
// leave go of it to walk over, and take hold of it again. The drawings of the two of them share their timing.
const HAULS = {
  pry: { free: 9, tugs: [2, 4, 5, 6, 8] },
  boot: { free: 11, tugs: [8, 10], lets: 1, takes: 7 },
};
const SETTLE = 9;                     // ticks to shuffle to where they pull from
const LOOK = 22;                      // ticks after it is out before they celebrate
const DEG = Math.PI / 180;
const GRIP = 17;                      // spear height above the ground when on guard
const TILT = [11, 0, -11];            // spear angle for low / mid / high
const GLEAM = 7;                      // ticks the start-of-thrust gleam lasts
const sum = (ns) => ns.reduce((a, b) => a + b, 0);
const CARRIED = -82;           // how a spear is held by somebody who is only walking with it

/** The flight of something knocked off them: up and backwards, two bounces, then it lies there. */
function flight(y, vx, vy, spring, rest) {
  const path = [];
  const bounces = [];
  let [x, turn] = [1, 0];
  for (let t = 0; t < 140; t++) {
    path.push({ x, y, turn: Math.floor(turn) % 4 });
    if (vx === 0) continue;
    x += vx; y += vy; vy -= 0.14; turn += vx * 0.16;
    if (y > rest) continue;
    y = rest;
    if (bounces.push(t + 1) < 3) { vy *= -spring; vx *= 0.55; } else { vx = 0; turn = rest === 3 ? 1 : 2; }
  }
  return { path, bounces };
}
const HELMET = flight(23, 1.5, 2.3, 0.45, 3);
const ARM = flight(18, 1.05, 1.9, 0.25, 6);
const along = ({ path }, t) => path[Math.min(path.length - 1, Math.floor(t))];

export class Knight {
  constructor(scene, side, groundY) {
    this.away = false;    // not here at all: a dummy has their place
    this.scene = scene;
    this.data = scene.cache.json.get('moves');
    this.side = side;
    this.dir = side === 0 ? 1 : -1;
    this.groundY = groundY;

    this.shadow = scene.add.rectangle(0, groundY, 18, 2, 0x000000, 0.35);
    // A cold edge of light, so a dark knight can still be read on a dark night. From the moon's side: two copies, a pixel out.
    this.rims = [[-1, 0], [0, -1]].map(([dx, dy]) => ({
      dx, dy, sprite: scene.add.sprite(0, groundY, 'red_moves', 0).setOrigin(0.5, 1).setTint(0xb4bcd6).setTintMode(Phaser.TintModes.FILL).setVisible(false),
    }));
    // Their killer's spear, when it stays in them. It goes behind, so that it seems to pass through.
    this.skewer = scene.add.image(0, 0, 'spear').setFlipX(side === 0).setOrigin(side === 1 ? 16.5 / 57 : 40.5 / 57, 0.5).setVisible(false);
    this.body = scene.add.sprite(0, groundY, 'red_moves', 0).setOrigin(0.5, 1);
    this.wear(side);
    // One sheet has every frame three times over for a wound to the body, as it spreads, and then for one to the legs.
    this.stains = ['mid', 'low'].map((kind, i) => ({
      kind, from: i * 3, age: 0, sprite: scene.add.sprite(0, groundY, 'stains', 0).setOrigin(0.5, 1).setFlipX(side === 1).setVisible(false),
    }));
    this.spear = scene.add.image(0, 0, 'spear').setFlipX(side === 1).setOrigin(side === 0 ? 16.5 / 57 : 40.5 / 57, 0.5);
    this.glint = scene.add.image(0, 0, 'glint').setVisible(false).setDepth(5);
    this.gleam = scene.add.image(0, 0, 'gleam_0').setVisible(false).setDepth(5);
    this.helmet = scene.add.sprite(0, groundY, 'red_moves', 0).setOrigin(0.5, HELMET_Y).setVisible(false);
    this.arm = scene.add.sprite(0, groundY, 'red_moves', 0).setOrigin(0.5, HELMET_Y).setVisible(false);
    this.reset();
  }

  /** Dress in one of the LIVERIES. */
  wear(livery) {
    this.outfit = clothe(this.scene, livery, this.side);
    this.lost = this.open = false;
    this.body.setTexture(this.outfit.moves, 0).setFlipX(this.outfit.flip);
    // Whatever else was drawn from the old outfit lets go of it too: it is about to be thrown out, and a picture that still
    // points at it stops the whole game if the screen is drawn before they are.
    for (const o of [this.helmet, this.arm, ...this.rims.map((r) => r.sprite)]) o?.setTexture(this.outfit.moves, 0).setVisible(false);
  }

  reset() {
    this.shiver = 0;      // ticks for which their stick is still shaking
    this.tilt = 0;
    this.drop = 0;
    this.off = null;      // where and when the helmet was knocked off someone who lived
    this.skipped = 0;     // how much of a fall was left out, for someone already on one knee
    this.landed = null;   // what has just hit the ground, for the scene to make something of
    this.entered = null;  // the angle at which a thrown spear struck
    this.clock = 0;
    this.movedAt = -99;
    this.lastWalked = undefined;
    this.wonAt = null;    // when the victory pose began
    this.flourish = null; // a block or parry being shown
    this.stains.forEach((s) => { s.age = 0; }); // ticks since each wound
  }

  /** The drawings of them as they are now: with a helmet, or without. */
  get sheet() { return this.open ? this.outfit.bare : this.outfit.moves; }

  /** Strike the victory pose; `settled` skips straight to the end of it. */
  celebrate(settled = false) {
    if (this.wonAt === null) this.wonAt = settled ? -9999 : this.clock;
  }

  /** Play a block or parry over the guard stance. */
  show(move) {
    this.flourish = { move, at: this.clock };
  }

  /** A wooden stick is struck, and hums. `hard`: 0 to 1. */
  jar(hard) { this.shiver = Math.max(this.shiver, Math.round(30 * hard)); }

  /** Where the spear tip is, for sparks and glints. */
  tip() {
    const { x, y, rotation } = this.spear;
    return { x: x + Math.cos(rotation) * 40 * this.dir, y: y + Math.sin(rotation) * 40 * this.dir };
  }

  /** Frame of `move` at time t; `len` stretches the move to fit a state's length. */
  at(move, t, { len, loop } = {}) {
    const { ticks } = this.data.moves[move];
    const total = sum(ticks);
    let left = len ? (t / len) * total : loop ? t % total : t;
    let i = 0;
    while (i < ticks.length - 1 && left >= ticks[i]) left -= ticks[i++];
    return [move, i];
  }

  /** [move, frame], or null for the original walk cycle. */
  pick(f, lead) {
    const { state, t } = f;
    const { clock } = this;
    const walking = clock - this.movedAt < 5;
    const beat = Math.floor(clock / 5) % 2;

    if (this.haul && !this.haul.done) return this.haul.walk > 0 && this.haul.walk < 1 ? ['bare_run', Math.floor(this.haul.walked / 4) % 8] : [this.haul.way, this.haul.i];
    if (f.floored >= 0 && state === 'guard') return this.at('kneel', clock, { loop: true }); // only winded, and thinking it over: see meeting.js
    if (f.floored >= 0) return this.at('kneel_fall', t, { len: f.len });
    if (downed(f)) return this.pickLow(f, walking);
    if (this.wonAt !== null) return this.at(f.armed ? 'victory' : 'bare_win', clock - this.wonAt);
    switch (state) {
      case 'throw': {
        return ['throw', Math.round((90 - aimAngle(t)) / 10)];
      }
      case 'heft': return t < TUNE.helmetReady - 6 ? this.at('doff', t) : ['doff', 3 + Math.round(Math.max(0, heftAngle(t)) / 30)];
      case 'stunned': return this.at(f.len >= TUNE.clonkHead ? 'dazed' : 'hurt_mid', t, { len: f.len });
      case 'calloff': return f.armed ? ['idle', 0] : ['doff', t < 4 ? 1 : 0];
      case 'cry': {
        if (!f.armed) return this.at('bare_win', t);
        const down = f.len - t; // up, shake it at the sky, and back down
        return ['victory', t < 9 ? 0 : t < 17 ? 1 : down < 8 ? 0 : down < 16 ? 1 : (t - 17) % 24 < 16 ? 2 : 1];
      }
      case 'splat': return this.at(f.armed ? 'stagger' : 'hurt_mid', t, { len: f.len });
      case 'dodge': return this.at(f.armed ? 'dodge' : 'bare_dodge', t, { len: f.len });
      case 'guard': {
        const cycle = (step) => ((Math.floor(f.walked / step) % 8) + 8) % 8;
        if (f.begging) return this.at('beg', TUNE.beg - f.beg);
        if (!f.armed) return walking ? ['bare_run', cycle(3)] : this.at('bare_idle', clock, { loop: true });
        if (walking) {
          if (f.legs) return ['limp', cycle(2)];
          return f.body ? ['bleed_walk', cycle(2.5)] : f.bare ? ['stride', cycle(2.5)] : null;
        }
        if (this.flourish && clock - this.flourish.at < sum(this.data.moves[this.flourish.move].ticks)) {
          return this.at(this.flourish.move, clock - this.flourish.at);
        }
        const stance = f.winded ? 'winded' : f.body ? 'bleed' : f.legs ? 'lame' : 'idle';
        return this.at(stance, clock, { loop: true });
      }
      case 'charge':
      case 'retreat':
        if (!f.armed) return ['bare_run', (state === 'charge' ? Math.floor(t / 2.5) : 7 - Math.floor(t / 2.5)) & 7];
        return [state, Math.floor(t / 2.5) % 8];
      case 'windup': return this.at(f.surge ? 'surge' : 'windup', t, { len: f.len });
      case 'strike': return this.at(f.surge ? 'surge_strike' : 'strike', t);
      case 'hurt': return this.at(`hurt_${f.wound}`, t, { len: f.len });
      case 'bind':
        if (f.tapAge < 5) return ['bind', 2];
        return ['bind', (lead < -0.3 ? 3 : 0) + beat];
      default: return this.at(state, t, { len: f.len });
    }
  }

  /** The same, from one knee, or sitting on the ground. */
  pickLow(f, walking) {
    const { state, t } = f;
    const { clock } = this;
    const { moves } = this.data;
    const [as, rest, weak, win, bare, beg, fall, crawl] = f.seat ? ['sit', 'sit_kneel', 'sit_weak', 'sit_win', 'sit_bare', 'sit_beg', 'sit_fall', 'scoot']
      : ['low', 'kneel', 'kneel_weak', 'kneel_win', 'bare_kneel', 'beg', 'kneel_fall', 'crawl'];
    if (this.wonAt !== null) return f.armed ? this.at(win, clock - this.wonAt) : [bare, 0];
    if (state === 'hurt') return this.at(fall, f.ebb === TUNE.bleedOut ? t : t + 12, { len: f.ebb === TUNE.bleedOut ? f.len : undefined });
    if (state === 'guard' && f.begging) return this.at(beg, Math.max(6, Math.min(100, TUNE.beg - f.beg)));
    if (!f.armed) return this.at(bare, clock, { loop: true });
    if (state === 'guard') {
      if (walking) return [crawl, ((Math.floor(f.walked / 1.6) % 6) + 6) % 6];
      if (this.flourish && clock - this.flourish.at < sum(moves[this.flourish.move].ticks)) return this.at(`${as}_${this.flourish.move}`, clock - this.flourish.at);
    }
    if (state === 'splat' || state === 'stunned') return this.at(`${as}_stagger`, t, { len: f.len });
    if (state === 'strike') return this.at(`${as}_strike`, t);
    if (moves[`${as}_${state}`]) return this.at(`${as}_${state}`, t, { len: f.len });
    return this.at(f.ebb < TUNE.bleedOut / 2 ? weak : rest, clock, { loop: true });
  }

  /** This knight's spear is in the other one, and staying there. */
  lent(foe) {
    return foe?.state === 'dead' && foe.fate.how === 'thrust' && STAYS.includes(foe.fate.way) && foe.t >= LET_GO;
  }

  /** What there is to know of getting this knight's spear back out of `foe`, or null. Where to stand comes from the drawings: wherever
   *  puts the shaft in both of them at once. */
  hauling(foe) {
    if (foe?.state !== 'dead' || foe.fate.how !== 'thrust' || !HAULED.includes(foe.fate.way)) return null;
    const { moves, spears } = this.data;
    const { way } = foe.fate, { free, lets = free, takes = 0 } = HAULS[way];
    const ticks = moves[way].ticks, at = (n) => sum(ticks.slice(0, n)), t = foe.t;
    const [, i] = this.at(way, t);
    const stand = (n) => { // how far in front of the dead
      const [dx, , a] = spears[moves[`die_${way}`].start + 2 * ticks.length + n], [ax] = spears[moves[way].start + 2 * ticks.length + n];
      return dx + 32 * Math.cos(a * DEG) + ax;
    };
    const walk = lets < free && t >= at(lets) && t < at(takes) ? Math.max(0, Math.min(1, (t - at(takes - 1)) / (ticks[takes - 1] - 2))) : null;
    const from = stand(0), to = stand(takes);
    const away = t < at(lets) || lets === free ? from : walk === null ? to : from + (to - from) * walk;
    return { way, i, away, walk, walked: walk === null ? 0 : walk * (from - to), stuck: i < free, holds: i < free && walk === null, done: t >= at(free) + LOOK };
  }

  /** `lead` is how far ahead this knight is in a bind, from -1 to 1. */
  draw(f, ticks, lead = 0, foe = null) {
    [this.shadow, this.body].forEach((o) => o.setVisible(!this.away));
    if (this.away) {
      [this.skewer, this.spear, this.glint, this.gleam, this.helmet, this.arm, ...this.stains.map((s) => s.sprite)].forEach((o) => o.setVisible(false));
      return;
    }
    if (this.lent(foe) && f.armed) f = { ...f, armed: false, state: f.state === 'dead' ? 'dead' : f.state === 'strike' ? 'strike' : 'guard' };
    const haul = this.haul = f.state === 'dead' ? null : this.hauling(foe);
    if (haul) {
      f = { ...f, state: 'guard', begging: false };
      if (!haul.done) this.wonAt = null;
    }
    this.dir = (this.side === 0 ? 1 : -1) * (f.turned ? -1 : 1); // somebody may have their back to it: see meeting.js
    this.clock += ticks;
    if (this.lastWalked !== undefined && Math.abs(f.walked - this.lastWalked) > 0.01 && f.state === 'guard') this.movedAt = this.clock;
    this.lastWalked = f.walked;
    if (f.state !== 'guard') { this.movedAt = -99; this.flourish = null; }

    let x = Math.round(f.x);
    if (haul) x = Math.round(f.x + (this.laid(foe, foe.t, -this.dir) - this.dir * haul.away - f.x) * Math.min(1, foe.t / SETTLE));
    const ghostly = f.state === 'dodge' && f.t <= dodgeSafe(f);
    this.shadow.setPosition(x, this.groundY);
    this.body.setPosition(x, this.groundY).setAlpha(ghostly ? 0.55 : 1)
      .setTint(f.state === 'hurt' && f.t < 8 ? 0xff8080 : 0xffffff);

    this.stains.forEach((s) => { if (s.kind === 'mid' ? f.body : f.legs) s.age += ticks; });
    this.spear.setVisible(f.armed && !haul?.stuck);
    this.helmet.setVisible(false);
    this.arm.setVisible(false);
    this.skewer.setVisible(false);
    this.landed = null;
    this.clinks = false;
    this.lost = !!f.bare;
    this.open = bareheaded(f) || (f.state === 'dead' && f.fate.way === 'head'); // or a killing blow has just taken it
    this.body.setFlipX((this.open ? this.side === 1 : this.outfit.flip) !== !!f.turned); // Blue's own art already faces left; without a helmet everyone's faces right
    if (!f.bare) this.off = null;
    else if (!f.flung) this.drawHelmet((this.off ??= { x, t: 0 }).x, this.off.t, this.off.t += ticks);
    if (f.state !== 'dead') this.entered = null;
    if (f.state === 'dead' && f.fate.way === 'head') this.drawHeadshot(x, ticks, downed(f) && (f.seat ? 'sit' : 'low'));
    else if (f.state === 'dead' && f.fate.way !== 'classic') this.drawFall(f, x, ticks);
    else if (f.state === 'dead') this.drawDead(x, ticks);
    else this.drawAlive(f, x, ticks, lead);

    // A gleam on the point says a thrust has begun: brightest at once, then gone.
    const tip = this.tip();
    const begun = f.state === 'windup' && f.t < GLEAM;
    // On a charge, a faint one says that now is the time. Nobody is ever told.
    const now = f.state === 'charge' && f.armed && !f.winded && f.t >= TUNE.surgeFrom - 3;
    this.gleam.setVisible(begun || now).setPosition(tip.x, tip.y);
    if (begun || now) this.gleam.setTexture(`gleam_${begun ? (f.t < 4 ? 0 : 1) : f.t < TUNE.surgeFrom || f.t > TUNE.surgeFrom + 3 ? 1 : 0}`);

    // The smaller glint marks the moment a wind-up commits to its height.
    const lock = f.state === 'windup' || f.state === 'leap' ? f.t - (f.len - TUNE.windupLock) : -1;
    this.glint.setVisible(!begun && !now && lock >= 0 && lock < 5).setPosition(tip.x, tip.y);
  }

  /** `amount`: 0 beside a lamp or under the moon, up to 1 in the pitch dark. Call after draw. */
  edge(amount) {
    const { x, y, flipX, alpha, texture, frame } = this.body;
    for (const { dx, dy, sprite } of this.rims) {
      sprite.setVisible(amount > 0.02 && !this.away);
      if (sprite.visible) sprite.setTexture(texture.key, frame.name).setFlipX(flipX).setPosition(x + dx, y + dy).setAlpha(amount * alpha);
    }
  }

  drawAlive(f, x, ticks, lead) {
    const picked = this.pick(f, lead);
    let spear = [0, -GRIP, TILT[f.guard]];
    if (picked) {
      const [move, i] = picked;
      const { start, ticks: lengths } = this.data.moves[move];
      const frame = start + f.guard * lengths.length + i;
      spear = this.data.spears[frame];
      this.body.setTexture(this.sheet, frame);
      if (move === 'doff' && this.open) this.putHelmet(x + spear[0] * this.dir, this.groundY + spear[1], spear[2]);
      for (const s of this.stains) {
        const stage = s.age < 40 ? 0 : s.age < 180 ? 1 : 2;
        s.sprite.setTexture('stains', (s.from + stage) * this.data.spears.length + frame).setPosition(x, this.groundY).setAlpha(this.body.alpha);
      }
    } else {
      const step = ((Math.floor(f.walked / 1.3) % 20) + 20) % 20;
      this.body.setTexture(this.outfit.walk, f.guard * 20 + step);
    }
    this.stains.forEach((s) => s.sprite.setVisible(s.age > 0 && !!picked));

    // Glide between guard heights; every other pose is snapped to.
    const glide = f.state === 'guard' && this.wonAt === null;
    this.tilt += ((f.easy ? CARRIED : spear[2]) - this.tilt) * (glide ? 1 - Math.pow(0.6, ticks) : 1);
    this.shiver = Math.max(0, this.shiver - this.scene.game.loop.delta * 0.06); // by the clock, since the fight itself stands still for a moment
    const shake = this.shiver ? 3.2 * (this.shiver / 30) * Math.sin(this.shiver * 1.9) : 0;
    this.spear.setPosition(x + spear[0] * this.dir, this.groundY + spear[1]).setRotation((this.tilt + shake) * DEG * this.dir);
  }

  /** Helmet knocked off, a moment on dead legs, then flat on their back. */
  drawHeadshot(x, ticks, low) {
    const { moves } = this.data;
    const before = this.drop;
    this.drop += ticks;
    const t = this.drop;
    const [move, i] = this.at(low ? `${low}_headshot` : 'headshot', t);
    this.body.setTexture(this.sheet, moves[move].start + moves[move].ticks.length + i);
    this.stains.forEach((s) => s.sprite.setVisible(false));
    this.shadow.setPosition(x - (i > 6 ? this.dir * 14 : 0), this.groundY);

    this.dropSpear(x, 5);

    if (!this.lost) this.drawHelmet(x, before, t, low ? 7 : 0);
    this.landed = { body: before < HEADSHOT_LANDS && t >= HEADSHOT_LANDS, at: -20, helmet: this.clinks, spurting: t < HEADSHOT_LANDS - 8, low: !!low };
  }

  putHelmet(x, y, turn) {
    const { start, ticks } = this.data.moves.helmet;
    this.helmet.setVisible(true).setTexture(this.outfit.moves, start + ticks.length + turn).setFlipX(this.outfit.flip).setPosition(Math.round(x), Math.round(y));
  }

  /** The helmet they have thrown, from the duel's `helmets`. Call after draw. */
  drawFlung(h) { this.putHelmet(h.x, this.groundY - h.y, h.state === 'still' ? 1 : (1 + Math.floor(h.t / 4)) % 4); }

  /** The helmet, `t` ticks after it was struck off at `x`. It stays where it comes to rest. */
  drawHelmet(x, before, t, lower = 0) {
    const h = along(HELMET, t);
    this.putHelmet(Math.max(ARENA.left - 9, Math.min(ARENA.right + 9, x - this.dir * h.x)), this.groundY - Math.max(3, h.y - lower), h.turn);
    this.clinks = HELMET.bounces.some((at) => before < at && t >= at);
  }

  /** The other ways to go. */
  drawFall(f, x, ticks) {
    const { way, height } = f.fate;
    const { knees, body, at, slide, settle, seated } = FALLS[way];
    const from = `${f.seat ? 'sit' : 'low'}_die_${way}`;
    const low = downed(f) && this.data.moves[from];
    const move = low ? from : `die_${way}`;
    const { start, ticks: lengths } = this.data.moves[move];
    // On one knee already, or sitting: they go down from there.
    if (downed(f) && !low && this.drop === 0) this.drop = this.skipped = sum(lengths.slice(0, seated ?? knees[0]));
    const before = this.drop;
    const haul = HAULS[way];
    if (haul) this.drop = f.t; else this.drop += ticks; // these two have to keep time with each other
    const t = this.drop;
    const [, i] = this.at(move, t);
    const frame = start + height * lengths.length + i;
    const lands = (n) => sum(lengths.slice(0, n));
    x = this.laid(f, t);
    this.body.setTexture(this.sheet, frame).setPosition(x, this.groundY);
    this.stains.forEach((s) => s.sprite.setVisible(false));
    const down = body.length > 0 && t >= lands(body[0]);
    this.shadow.setPosition(x + (down ? this.dir * at : 0), this.groundY);

    const [sx, sy, sa] = this.data.spears[frame];
    if (way === 'kneel') {
      this.tilt += (sa - this.tilt) * (1 - 0.7 ** ticks);
      this.spear.setPosition(x + sx * this.dir, this.groundY + sy).setRotation(this.tilt * DEG * this.dir);
    } else this.dropSpear(x, 5);
    if (STAYS.includes(way)) {
      // Until the killer lets go it is still theirs to draw. Then it stands there, shivering.
      this.skewer.setVisible(f.fate.how !== 'thrust' || f.t >= LET_GO);
      const since = t - lands(body[0] ?? knees[0]);
      const shiver = since > 0 ? (way === 'run' ? 7 : 1.5) * Math.exp(-since / 22) * Math.sin(since * 0.55) : 0;
      const swing = this.entered === null ? 0 : (this.entered - this.data.spears[frame - i][2]) * Math.max(0, 1 - t / lands(settle));
      const up = (sa + shiver + swing) * DEG;
      this.skewer.setPosition(x + this.dir * (sx + 32 * Math.cos(up)), this.groundY + sy - 32 * Math.sin(up)).setRotation(-this.dir * up);
    }
    if (haul && i < haul.free) {
      const up = sa * DEG;
      this.skewer.setVisible(true).setPosition(x + this.dir * (sx + 32 * Math.cos(up)), this.groundY + sy - 32 * Math.sin(up)).setRotation(-this.dir * up);
    }
    const passed = (n) => before < lands(n) && t >= lands(n);
    this.landed = { body: body.some(passed), knees: knees.some(passed), at, seeping: t < 150 };
    if (haul) {
      const [wx, wy] = this.data.spears[start + height * lengths.length + Math.min(i, haul.free - 1)];
      Object.assign(this.landed, { tugged: haul.tugs.some(passed), freed: passed(haul.free), wound: { x: x + this.dir * wx, y: this.groundY + wy } });
    }
    if (way === 'arm') {
      const a = along(ARM, t), turns = this.data.moves.loose_arm;
      const ax = Math.max(ARENA.left - 9, Math.min(ARENA.right + 9, Math.round(x - this.dir * a.x)));
      this.arm.setVisible(true).setTexture(this.outfit.moves, turns.start + turns.ticks.length + a.turn).setFlipX(this.outfit.flip).setPosition(ax, Math.round(this.groundY - a.y));
      this.landed.stump = t < lands(6) && 1 - t / lands(6);   // how hard it is still pumping
      this.landed.arm = ARM.bounces.some((n) => before < n && t >= n) ? ax : null;
    }
  }

  /** Where someone struck down is `t` ticks later: knocked back, but not through the wall. */
  laid(f, t, dir = this.dir) {
    const room = Math.max(0, dir === 1 ? f.x - ARENA.left - 22 : ARENA.right - 22 - f.x);
    return Math.round(f.x) - Math.round(dir * Math.min(FALLS[f.fate.way].slide, room) * (1 - (1 - Math.min(1, t / 26)) ** 2));
  }

  /** It slips from their hands. */
  dropSpear(x, along) {
    const fall = Math.min(1, (this.drop - this.skipped) / 22);
    const from = this.skipped ? GRIP - 6 : GRIP; // held lower on one knee
    this.spear.setPosition(x + this.dir * along * fall, this.groundY - from + (from - 2) * fall * fall).setRotation(this.tilt * (1 - fall) * DEG * this.dir);
  }

  drawDead(x, ticks) {
    this.body.setTexture(this.outfit.walk, 120 + Math.min(19, Math.floor(this.drop / 5)));
    this.stains.forEach((s) => s.sprite.setVisible(false));
    this.drop += ticks;
    const fall = Math.min(1, this.drop / 30);
    this.spear.setPosition(x - this.dir * 6 * fall, this.groundY - GRIP + (GRIP - 2) * fall * fall)
      .setRotation(this.tilt * (1 - fall) * DEG * this.dir);
  }
}
