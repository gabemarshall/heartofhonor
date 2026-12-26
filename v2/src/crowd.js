// Knights waiting their turn, standing in the street behind the fight and following it.
import { plainclothes } from './livery.js';
import { STREET } from './village.js';
import { wind } from './light.js';

// Where they stand, best places first. The first two are clear of where the fighters start; a full street has to squeeze in.
const SPOTS = [58, 262, 30, 290, 146, 174, 82, 238];
const PACE = 0.8;             // walking along the rail to keep the fight in view
const SHADE = 0xd9cbd6;       // a touch of dusk, so nobody mistakes them for a fighter

// Frames of the `watch` move in scripts/draw_knights.py.
const [REST, OUT, WIND, GUST, EASE, EASE_AWAY, ASIDE, NOD, LEAN, LEAN_MORE, FLINCH, FIST, FIST_HIGH, TAP, LIFT] = Array(15).keys();

// Each gesture is [frame, ticks] steps.
const tapping = [[TAP, 7], [REST, 7], [TAP, 7], [REST, 7], [TAP, 7], [REST, 12]];
const thump = [[LIFT, 9], [REST, 12]];
export const GESTURES = {
  ease: [[EASE, 70], [EASE_AWAY, 40], [EASE, 50]],
  glance: [[ASIDE, 45]],
  nod: [[NOD, 9], [REST, 7], [NOD, 9]],
  tap: tapping,
  thump: [...thump, ...thump],
  lean: [[LEAN, 60]],
  // answers to the fight
  flinch: [[FLINCH, 26], [ASIDE, 14]],
  fist: [[FIST, 6], [FIST_HIGH, 14], [FIST, 6], [FIST_HIGH, 14], [FIST, 6]],
};
const CHEER = [1, 2, 2, 1, 2, 2, 1].map((i) => [i, 7]); // victory frames: spear to the sky

// Everyone waits differently: how long between fidgets, which ones, and what excites them. By place in LIVERIES;
// a knight added there without a line here borrows one of these.
export const TEMPERS = [
  { every: [110, 260], fidgets: ['lean', 'tap', 'ease'], pleased: 'fist', bold: 0.9 },      // Red: itching to be in there
  { every: [380, 800], fidgets: ['nod', 'glance'], pleased: 'nod', bold: 0.35 },            // Blue: made of stone
  { every: [70, 180], fidgets: ['tap', 'glance', 'ease', 'tap'], pleased: 'fist', bold: 0.7 }, // Green: cannot keep still
  { every: [180, 420], fidgets: ['thump', 'ease', 'nod'], pleased: 'thump', bold: 1 },      // Gold: likes to be noticed
  { every: [200, 460], fidgets: ['nod', 'ease', 'glance'], pleased: 'nod', bold: 0.6 },     // Violet: a courteous judge of form
  { every: [300, 700], fidgets: ['lean', 'thump'], pleased: 'thump', bold: 0.2 },           // Black: watches, and does not flinch
  { every: [240, 520], fidgets: ['ease', 'glance'], pleased: 'nod', bold: 0.5 },            // Silver: has seen better
  { every: [90, 220], fidgets: ['tap', 'thump', 'lean'], pleased: 'fist', bold: 1 },        // Orange: the loudest one here
  { every: [260, 560], fidgets: ['ease', 'lean', 'nod'], pleased: 'nod', bold: 0.6 },       // Teal: taking notes
  { every: [100, 240], fidgets: ['ease', 'tap', 'nod'], pleased: 'fist', bold: 1 },         // Pink: having a lovely time
  { every: [320, 640], fidgets: ['ease', 'ease', 'glance'], pleased: 'thump', bold: 0.4 },  // Rust: an old hand with a bad back
];
const between = ([a, b]) => a + Math.random() * (b - a);

export class Crowd {
  constructor(scene, groundY) {
    this.scene = scene;
    const { moves, spears } = scene.cache.json.get('moves');
    this.frame = (move, i) => moves[move].start + moves[move].ticks.length + i; // at middle height
    this.spears = spears;
    this.frames = ['watch', 'victory'].flatMap((move) => moves[move].ticks.map((_, i) => this.frame(move, i))); // all they ever use
    this.y = groundY - STREET;
    this.clock = 0;
    this.people = SPOTS.map((x, i) => ({
      x, y: this.y, spot: x,
      phase: i * 37,
      shadow: scene.add.rectangle(x, this.y, 16, 2, 0x000000, 0.3).setVisible(false),
      spear: scene.add.image(0, 0, 'spear').setTint(SHADE).setVisible(false),
      body: scene.add.sprite(x, this.y, 'red_moves', 0).setOrigin(0.5, 1).setTint(SHADE).setVisible(false),
    }));
  }

  /** Who is watching, as liveries, spot by spot; undefined for an empty one. `during` a fight, only what has changed. */
  seat(liveries, during = false) {
    this.people.forEach((p, i) => {
      if (during && p.livery === liveries[i]) return;
      p.livery = liveries[i];
      p.steps = null;    // the gesture under way
      const here = p.livery !== undefined;
      [p.shadow, p.spear, p.body].forEach((o) => o.setVisible(here));
      if (!here) return;
      p.temper = TEMPERS[p.livery % TEMPERS.length];
      p.next = this.clock + between(p.temper.every);
      p.wears = plainclothes(this.scene, p.livery, this.frames);
      p.body.setTexture(p.wears.moves, 0);
      if (during) p.x += p.spot < 160 ? -70 : 70; // they come walking up
    });
    if (!during) this.draw(0, 160);
  }

  /** `wait`: ticks before it starts, so they never move as one. */
  start(p, name, wait = 0) {
    p.move = name === 'cheer' ? 'victory' : 'watch';
    p.steps = name === 'cheer' ? CHEER : GESTURES[name];
    p.big = ['cheer', 'flinch', 'fist'].includes(name);
    p.t = -wait;
  }

  /** Something happened in the fight. */
  react(type) {
    this.people.forEach((p, i) => {
      if (p.livery === undefined || (p.steps && p.big)) return;
      const wait = 3 + i * 6 + Math.floor(Math.random() * 10);
      const { bold, pleased } = p.temper;
      if (type === 'hit') this.start(p, Math.random() < bold + 0.3 ? 'cheer' : pleased, wait);
      else if (type === 'wound' || type === 'glance' || type === 'clonk') this.start(p, Math.random() < bold ? 'flinch' : 'nod', wait >> 1);
      else if (type === 'parry' || type === 'foil' || type === 'slip') this.start(p, pleased, wait);
      else if (type === 'shame') this.start(p, 'fist', wait);
      else if (type === 'bled') this.start(p, 'nod', wait * 3);
      else if (type === 'throw' || type === 'lob') this.start(p, 'lean', wait);
    });
  }

  /** What they do when nothing is happening: breathe, and let the wind at the plume. */
  idle(p, tense) {
    const t = this.clock + p.phase;
    if (tense) return t % 34 < 17 && p.temper.bold > 0.5 ? LEAN_MORE : LEAN;
    const out = t % 104 > 58;
    if (wind(this.clock, p.x) > 0.9) return Math.floor(t / 9) % 2 ? WIND : GUST;
    return out ? OUT : REST;
  }

  /** `at` is where the fight is, so they can face it; `tense` while the spears are locked. */
  /** `slid` is how far the street has slid by; they walk to stay in the picture, or are simply there after a `cut`. */
  draw(ticks, at, tense = false, slid = 0, cut = false) {
    this.clock += ticks;
    for (const p of this.people) {
      if (p.livery === undefined) continue;
      const off = p.spot + slid - p.x;
      if (cut) { p.x += off; p.walking = false; }
      else if (Math.abs(off) > 46) p.walking = true;
      if (p.walking) { this.walk(p, off, ticks); continue; }
      if (!p.steps && this.clock > p.next && !tense) this.start(p, p.temper.fidgets[Math.floor(Math.random() * p.temper.fidgets.length)]);
      let frame = null;
      if (p.steps) {
        p.t += ticks;
        let left = p.t;
        const step = left < 0 ? null : p.steps.find(([, len]) => (left -= len) < 0);
        if (step) frame = this.frame(p.move, step[0]);
        else if (p.t >= 0) { p.steps = null; p.next = this.clock + between(p.temper.every); }
      }
      frame ??= this.frame('watch', this.idle(p, tense));
      if (Math.abs(at - p.x) > 10) p.dir = at > p.x ? 1 : -1; // no dithering when it is right in front
      const { dir = 1 } = p;
      const [sx, sy] = this.spears[frame];
      const x = Math.round(p.x);
      p.shadow.setX(x);
      p.body.setTexture(p.wears.moves, this.frames.indexOf(frame)).setX(x).setFlipX(dir < 0);
      p.spear.setPosition(x + sx * dir, this.y + sy).setAngle(-90).setFlipX(false);
    }
  }

  walk(p, off, ticks) {
    const dir = Math.sign(off);
    p.steps = null;
    p.x += dir * Math.min(Math.abs(off), PACE * ticks * (Math.abs(off) > 90 ? 1.8 : 1));
    p.next = this.clock + between(p.temper.every);
    if (Math.abs(off) < 4) p.walking = false;
    const x = Math.round(p.x);
    p.gone = (p.gone ?? 0) + PACE * ticks;
    p.shadow.setX(x);
    p.body.setTexture(p.wears.walk, 20 + Math.floor(p.gone / 1.3) % 20).setX(x).setFlipX(dir < 0);
    p.spear.setPosition(x + 7 * dir, this.y - 19).setAngle(-90).setFlipX(false); // carried upright
  }
}
