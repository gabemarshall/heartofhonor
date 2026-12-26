// Snow that people get in the way of: it lies on the field, where they plough a furrow through it, and it settles on anyone who stands
// still, spear and all, until they move and it falls off. Only to look at, like the rest of the weather (weather.js).
import { WORLD } from './view.js';

const UP = 10, DOWN = 9;       // how far the picture of the snow goes above and below the ground
export const DEEP = 8;         // it never stands higher than this, or a low spear would be lost behind it
const TRODDEN = 2;             // what is left where somebody has been
const HEAL = 0.0007;           // how fast a furrow fills again, a tick
const COAT = 540;              // ticks of standing still until someone is as white as they will get
const SHED = 26;               // and of moving, until it is all gone

const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

/** The snow on the field, as a height for every pixel along it. No Phaser in here. */
export class Snowfield {
  constructor(left, w) {
    Object.assign(this, { left, w });
    this.full = Float32Array.from({ length: w }, (_, x) => 5.4 + Math.sin(x / 31) * 0.8 + Math.sin(x / 11 + 2) * 0.6);
    this.h = this.full.slice();
  }

  reset() { this.h.set(this.full); }

  /** Press it down between two places. */
  press(from, to, depth = TRODDEN) {
    const { h, left, w } = this;
    let moved = 0;
    for (let x = Math.max(0, Math.round(from - left)); x <= Math.min(w - 1, Math.round(to - left)); x++) {
      if (h[x] <= depth) continue;
      moved += h[x] - depth;
      h[x] = depth;
    }
    return moved;
  }

  /** Someone walks from one place to another, pushing it along in front of them. */
  plough(from, to, wide = 3) {
    const way = Math.sign(to - from), { h, left, w } = this;
    let x = from;
    for (let n = Math.ceil(Math.abs(to - from)); n > 0; n--) {
      x = n === 1 ? to : x + way;
      let load = this.press(x - wide, x + wide) * 0.75; // the rest goes to either side
      for (let d = 1; d <= 6 && load > 0; d++) {
        const i = Math.round(x + way * (wide + d) - left);
        if (i < 0 || i >= w) break;
        const add = Math.max(0, Math.min(load, DEEP - d * 0.35 - h[i], load * 0.5 + 0.1));
        h[i] += add;
        load -= add;
      }
    }
  }

  /** A little more falls, and steep heaps slump. */
  settle(ticks) {
    const { h, full, w } = this, k = 1 - (1 - HEAL) ** ticks;
    for (let x = 0; x < w; x++) h[x] += (full[x] - h[x]) * k;
    for (let x = 1; x < w; x++) {
      const lean = h[x] - h[x - 1];
      if (Math.abs(lean) < 2.6) continue;
      const slip = (Math.abs(lean) - 2.6) * 0.04 * Math.sign(lean) * ticks;
      h[x] -= slip;
      h[x - 1] += slip;
    }
  }
}

/** Where snow would lie on a picture: [x, y, how soon], soonest nearest 0. The top of each column first, and ledges below it later. */
export function ledges(data, w, h) {
  const out = [], solid = (x, y) => y >= 0 && data[((y * w + x) << 2) + 3] > 128;
  for (let x = 0; x < w; x++) for (let y = 0, tops = 0; y < h; y++) {
    if (!solid(x, y) || solid(x, y - 1)) continue;
    if (tops++ > 1) break;
    out.push([x, y, hash(x, y) * 0.5 + (tops > 1 ? 0.45 : 0)]);
  }
  return out;
}

const ink = (hex) => (0xff000000 | ((hex & 255) << 16) | (hex & 0xff00) | (hex >> 16)) >>> 0; // little end first, as canvases want it
const [CREST, LIT, SOFT, DARK] = [0xf0ebff, 0xd3cce8, 0xaea5cf, 0x8a81b0].map(ink);
const PAD = 2; // room above a picture for snow to pile up in

/** Snow on one thing, such as a knight or a spear: a second picture laid over the first. */
class Coat {
  constructor(scene, key, over, w, h, thin = false) {
    this.tex = scene.textures.createCanvas(key, w, h + PAD);
    this.c = this.tex.getContext();
    this.img = scene.add.image(0, 0, key).setVisible(false);
    scene.children.moveAbove(this.img, over);
    Object.assign(this, { over, w, h, thin, amount: 0, drawn: '' });
  }

  /** `places`: from `ledges`, for the picture as it is now called `name`. */
  draw(places, name) {
    const { over, amount, w, h, c, thin } = this, on = amount > 0.02 && over.visible;
    this.img.setVisible(on);
    if (!on) return;
    this.img.setPosition(over.x, over.y).setRotation(over.rotation).setFlipX(over.flipX).setAlpha(over.alpha).setOrigin(over.originX, (over.originY * h + PAD) / (h + PAD));
    const step = Math.ceil(amount * 24), now = `${name} ${step}`;
    if (now === this.drawn) return;
    this.drawn = now;
    c.clearRect(0, 0, w, h + PAD);
    for (const [x, y, soon] of places) {
      const deep = step / 24 - soon * 0.8;
      if (deep <= 0) continue;
      c.fillStyle = '#e4def5';
      if (!thin) c.fillRect(x, y + PAD, 1, 1);
      if (deep > (thin ? 0 : 0.3)) c.fillRect(x, y + PAD - 1, 1, 1);
      if (deep > 0.72 && (!thin || Math.sin(x / 2.3) + Math.sin(x / 5.1) > 0.3)) { c.fillStyle = '#fbf8ff'; c.fillRect(x, y + PAD - 2, 1, 1); }
    }
    this.tex.refresh();
  }
}

export class Drift {
  /** `blood` is drawn on top of it. */
  constructor(scene, groundY, knights, blood) {
    Object.assign(this, { scene, groundY, knights, clock: 0, known: new Map() });
    const w = WORLD.right - WORLD.left;
    this.field = new Snowfield(WORLD.left, w);
    this.tex = scene.textures.createCanvas('snowed', w, UP + DOWN);
    this.c = this.tex.getContext();
    this.image = this.c.createImageData(w, UP + DOWN);
    this.dots = new Uint32Array(this.image.data.buffer);
    this.img = scene.add.image(WORLD.left, groundY - UP, 'snowed').setOrigin(0);
    scene.children.moveBelow(this.img, blood);
    const flakes = (config) => scene.add.particles(0, 0, 'px', { tint: [0xf4f0ff, 0xd3cce8, 0xb8b0d8], emitting: false, ...config });
    this.kicked = flakes({ speedY: { min: -46, max: -14 }, speedX: { min: -14, max: 14 }, gravityY: 170, lifespan: 420 });
    this.clumps = flakes({ speedY: { min: -6, max: 12 }, speedX: { min: -10, max: 10 }, gravityY: 190, lifespan: 480, scale: { start: 2, end: 1 } });

    this.scratch = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const spear = scene.textures.getFrame('spear');
    this.coats = knights.map((k, i) => ({
      body: new Coat(scene, `coat_${i}`, k.stains[1].sprite, 64, 44), spear: new Coat(scene, `coat_spear_${i}`, k.spear, spear.realWidth, spear.realHeight, true), // thin: it lies along the top, and the wood still shows
    }));
    this.coats.forEach((c, i) => { c.body.over = knights[i].body; });
    this.reset();
  }

  reset() {
    this.field.reset();
    this.at = [null, null];
    this.walked = [0, 0];
    this.guards = [];
    this.coats.forEach((c) => { c.body.amount = c.spear.amount = 0; });
    this.paint();
  }

  show(on) {
    this.img.setVisible(on);
    if (!on) this.coats.forEach((c) => [c.body, c.spear].forEach((o) => o.img.setVisible(false)));
  }

  /** Where snow lies on whatever drawing an image is showing, worked out once for each. */
  places(img, w, h) {
    const { frame, texture } = img, name = `${texture.key}/${frame.name}`;
    let found = this.known.get(name);
    if (!found) {
      const { canvas } = this.scratch;
      canvas.width = w;
      canvas.height = h;
      // A smaller drawing stands in the middle, on the bottom edge, as its origin has it.
      this.scratch.drawImage(frame.source.image, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight,
        ((w - frame.realWidth) >> 1) + frame.x, h - frame.realHeight + frame.y, frame.cutWidth, frame.cutHeight);
      found = ledges(this.scratch.getImageData(0, 0, w, h).data, w, h);
      if (this.known.size > 600) this.known.clear();
      this.known.set(name, found);
    }
    return [found, name];
  }

  /** Some of it comes off a coat, and falls. */
  shake(coat, places, much) {
    const lost = Math.min(coat.amount, much);
    if (lost <= 0 || !places.length) return;
    coat.amount -= lost;
    const { over, w, h } = coat, turn = Math.cos(over.rotation), rise = Math.sin(over.rotation);
    for (let n = lost * places.length * 0.9; n > 0; n--) {
      if (n < 1 && Math.random() > n) break;
      const [px, py] = places[Math.floor(Math.random() * places.length)];
      const dx = (over.flipX ? w - 1 - px : px) - w * over.originX, dy = py - h * over.originY;
      this.clumps.explode(1, over.x + dx * turn - dy * rise, over.y + dx * rise + dy * turn);
    }
  }

  draw(ticks, fighters) {
    const { field, knights } = this;
    knights.forEach((k, i) => {
      const f = fighters[i], coat = this.coats[i];
      if (k.away) { coat.body.img.setVisible(false); coat.spear.img.setVisible(false); return; }
      const dead = f.state === 'dead', before = this.at[i] ?? f.x, went = f.x - before;
      this.at[i] = f.x;
      const far = Math.abs(went);
      if (ticks || far) {
        if (far > 0.05 && far < 60 && !dead) {
          field.plough(before, f.x);
          this.walked[i] += far;
          const way = Math.sign(went);
          if (Math.random() < far * 0.5) this.kicked.explode(1 + Math.floor(Math.min(3, far)), f.x + way * (3 + Math.random() * 4), this.groundY - 4);
          if (this.walked[i] > 13) { this.walked[i] = 0; this.scene.sfx.crunch(); }
        } else field.press(f.x - 3, f.x + 3);
        // Whoever has fallen lies on it and not under it.
        if (dead && k.drop > 25) field.press(k.shadow.x - 15, k.shadow.x + 15);
        else if (f.legs > 2) field.press(f.x - 7, f.x + 7);
        for (const o of [k.helmet, k.arm]) if (o.visible && o.y > this.groundY - 8) field.press(o.x - 3, o.x + 3);
      }

      const [on, name] = this.places(k.body, 64, 44), [onSpear, spearName] = this.places(k.spear, coat.spear.w, coat.spear.h);
      const still = dead ? k.drop > 110 : (f.state === 'guard' && far < 0.05 && k.clock - k.movedAt > 5 && !k.flourish);
      if (still) {
        coat.body.amount = Math.min(1, coat.body.amount + ticks / COAT);
        coat.spear.amount = Math.min(1, coat.spear.amount + ticks / COAT);
      } else {
        this.shake(coat.body, on, ticks / SHED);
        this.shake(coat.spear, onSpear, ticks / SHED);
      }
      if (this.guards[i] !== f.guard) this.shake(coat.spear, onSpear, 0.5); // raising or lowering it tips half of it off
      this.guards[i] = f.guard;
      if (Math.abs(Math.sin(k.spear.rotation)) > 0.6) this.shake(coat.spear, onSpear, 1); // nothing lies on an upright spear
      coat.body.draw(on, name);
      coat.spear.draw(onSpear, spearName);
    });
    if (!ticks) return;
    field.settle(ticks);
    if ((this.clock += ticks) < 2) return;
    this.clock = 0;
    this.paint();
  }

  paint() {
    const { dots, field: { h, w } } = this;
    dots.fill(0);
    for (let x = 0; x < w; x++) {
      const top = UP - Math.round(h[x]), low = UP + 4 + Math.round(Math.sin(x / 17) + Math.sin(x / 6.3 + 1) * 0.8 + hash(x, 1));
      const wall = Math.max(h[x - 1] ?? 0, h[x + 1] ?? 0, h[x - 2] ?? 0) - h[x] > 1.4; // in the shadow of the side of a furrow
      for (let y = top; y <= low; y++) {
        const d = y - top, up = low - y;
        dots[y * w + x] = up < 1 ? DARK : up < 3 && (x + y) % 2 ? DARK : d === 0 ? (wall ? SOFT : CREST) : wall && d < 3 ? DARK : d < 3 ? LIT : d < 5 && (x + y) % 2 ? LIT : SOFT;
      }
    }
    this.c.putImageData(this.image, 0, 0);
    this.tex.refresh();
  }
}
