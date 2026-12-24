// Dusk over the village and the field, pushed back by torches and lit windows.
//
// Two layers cover the lower part of the picture. One multiplies: it is the dusk,
// thin where light falls and thicker away from it, so fighters walk in and out of
// it. The other adds: the warmth of the light, and the bloom around its source.
// How far each lamp reaches never changes, so that is worked out once; only the
// brightness does. Light falls in steps with a dithered edge, like the sky.

const TOP = 72;               // nothing above this is touched: the moon lights the sky
const DUSK = [0.65, 0.61, 0.78];   // what is left of red, green and blue where no lamp reaches, under a clear moon
const HIDDEN = [0.31, 0.30, 0.47]; // and with the moon behind a cloud
const SKY = [0.70, 0.70, 0.78];    // the sky and rooftops then
const WARM = [255, 150, 70];
const HOT = [255, 226, 176];   // struck sparks burn whiter than a torch
const THROW = 78;             // how far a spark's light carries, in pixels
const STEPS = 14;             // shades between dusk and full light
const EVERY = 4;              // ticks between repaints
const FADE = 24;              // ticks for a flash to die away
const REST = 21;              // fewest ticks from one flash to the next
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16 - 0.5);

/** 1 at the middle, 0 at the rim, with no hard edge at either. */
const fall = (d) => (d >= 1 ? 0 : (1 - d * d) ** 2);

export class Light {
  /** `lamps`: { x, y, level } plus, for a window, its size { ww, wh }. `level` (0 to about 1) is read afresh each repaint. */
  constructor(scene, w, h, groundY, lamps) {
    Object.assign(this, { w, h: h - TOP, lamps, clock: EVERY });
    const layer = (key, mode) => {
      const tex = scene.textures.createCanvas(key, w, this.h);
      scene.add.image(0, TOP, key).setOrigin(0).setBlendMode(mode);
      const c = tex.getContext();
      const image = c.createImageData(w, this.h);
      image.data.fill(255);
      return { tex, c, image };
    };
    this.above = scene.add.rectangle(0, 0, w, TOP, 0xffffff).setOrigin(0).setBlendMode('MULTIPLY'); // the same dusk for the open sky
    this.dusk = layer('dusk', 'MULTIPLY');
    this.warm = layer('warm', 'ADD');

    this.reach = lamps.map((lamp) => {
      const cast = new Float32Array(w * this.h);  // what it lights
      const bloom = new Float32Array(w * this.h); // the haze around it
      const wide = lamp.ww ? 34 : 92;
      const strength = lamp.ww ? 0.5 : 1;
      const cx = lamp.x + (lamp.ww ?? 0) / 2;
      const cy = lamp.y + (lamp.wh ?? 0) / 2;
      const foot = groundY - 4; // light pools on the ground in front of the lamp
      for (let i = 0; i < cast.length; i++) {
        const x = i % w + 0.5 - cx;
        const y = Math.floor(i / w) + TOP + 0.5;
        const pool = fall(Math.hypot(x / wide, (y - foot) / 40));
        const near = fall(Math.hypot(x, y - cy) / (lamp.ww ? 15 : 34));
        cast[i] = Math.min(1, strength * pool + near * (lamp.ww ? 0.7 : 0.8));
        bloom[i] = near * near * (lamp.ww ? 0.28 : 0.2) + pool * strength * 0.13;
        if (lamp.ww && Math.abs(x) <= lamp.ww / 2 && Math.abs(y - cy) <= lamp.wh / 2) cast[i] = 1; // the panes themselves
      }
      return { cast, bloom };
    });
    // Dusk gathers towards the ground; the rooftops still have the sky.
    this.depth = Float32Array.from({ length: this.h }, (_, y) => Math.min(1, y / 40));
    // The light of one spark, to be laid down wherever steel meets steel.
    this.size = THROW * 2 + 1;
    this.spark = Float32Array.from({ length: this.size ** 2 }, (_, i) => fall(Math.hypot(i % this.size - THROW, Math.floor(i / this.size) - THROW) / THROW));
    this.flashes = new Flashes();
    this.hot = new Float32Array(w * this.h);
    this.sum = new Float32Array(w * this.h);
    this.haze = new Float32Array(w * this.h);
  }

  /** Steel on steel at (x, y). `power`: 0 to 1. */
  flash(x, y, power) {
    if (this.flashes.add(x, y, power)) this.clock = EVERY; // show it at once, even while the blow hangs in the air
  }

  /** `moon`: how much moonlight there is, 0 to 1. Lamps do not care. */
  draw(ticks, moon = 1) {
    this.clock += ticks;
    const flashing = this.flashes.live.length > 0;
    this.flashes.step(ticks);
    if (this.clock < (flashing ? 1 : EVERY)) return;
    this.clock = 0;
    const { w, sum, haze, hot, depth } = this;
    sum.fill(0);
    haze.fill(0);
    hot.fill(0);
    for (const f of this.flashes.live) this.lay(f);
    this.lamps.forEach(({ level }, n) => {
      if (level < 0.01) return;
      const { cast, bloom } = this.reach[n];
      for (let i = 0; i < sum.length; i++) { sum[i] += cast[i] * level; haze[i] += bloom[i] * level; }
    });
    // The moon sets how dark it is away from the lamps, near the rooftops and near the ground.
    const high = SKY.map((v) => 1 - (1 - v) * (1 - moon));
    const low = DUSK.map((v, k) => HIDDEN[k] + (v - HIDDEN[k]) * moon);
    const [r, g, b] = high.map((v) => Math.round(v * 255));
    this.above.setFillStyle((r << 16) | (g << 8) | b);
    const bright = 1 + 0.3 * (1 - moon); // eyes grown used to the dark
    const draw = 0.75 * (1 - moon);      // the pools of light draw in: full at the middle, gone sooner at the rim
    const dusk = this.dusk.image.data;
    const warm = this.warm.image.data;
    for (let i = 0; i < sum.length; i++) {
      const x = i % w;
      const y = (i / w) | 0;
      const dither = BAYER[(y & 3) * 4 + (x & 3)];
      const near = Math.min(1, sum[i]);
      const lit = Math.max(0, Math.min(1, Math.round((near * near * draw + near * (1 - draw)) * STEPS + dither) / STEPS));
      const dark = 1 - lit;
      const glow = Math.max(0, Math.round(haze[i] * bright * STEPS * 3 + dither) / (STEPS * 3));
      const white = hot[i] > 0 ? Math.max(0, Math.round(hot[i] * STEPS * 2 + dither) / (STEPS * 2)) : 0;
      for (let k = 0; k < 3; k++) {
        dusk[i * 4 + k] = 255 * (1 - dark * (1 - high[k] - (low[k] - high[k]) * depth[y]));
        warm[i * 4 + k] = Math.min(255, WARM[k] * glow + HOT[k] * white);
      }
    }
    for (const { tex, c, image } of [this.dusk, this.warm]) { c.putImageData(image, 0, 0); tex.refresh(); }
  }

  /** How lit a spot is, 0 to 1. */
  at(x, y) {
    const i = Math.round(y - TOP) * this.w + Math.max(0, Math.min(this.w - 1, Math.round(x)));
    return Math.min(1, this.sum[i]);
  }

  lay({ x, y, level }) {
    const { w, h, size, spark, sum, hot } = this;
    const left = Math.round(x) - THROW;
    const top = Math.round(y) - TOP - THROW;
    for (let j = Math.max(0, -top); j < size && top + j < h; j++) for (let i = Math.max(0, -left); i < size && left + i < w; i++) {
      const at = (top + j) * w + left + i;
      const k = spark[j * size + i] * level;
      sum[at] += k;
      hot[at] += k * k * 0.42;
    }
  }
}

/** Flashes of struck steel: full at once, then dying away. Never more than three a second, because faster
 *  flashing can make people ill. */
export class Flashes {
  constructor() { this.live = []; this.since = Infinity; }

  add(x, y, power) {
    if (this.since < REST) return false;
    this.since = 0;
    this.live.push({ x, y, power, age: 0, level: power });
    return true;
  }

  step(ticks) {
    this.since += ticks;
    for (const f of this.live) { f.age += ticks; f.level = f.power * Math.max(0, 1 - f.age / FADE) ** 2; }
    this.live = this.live.filter((f) => f.age < FADE);
  }
}

/** Slow, uneven wandering between -1 and 1. Waves that never line up, so it never repeats. */
export const drift = (t, seed) => (Math.sin(t / 23 + seed) + Math.sin(t / 37 + seed * 2.3) + Math.sin(t / 11 + seed * 5.1) * 0.6) / 2.6;

/** The wind, felt by flames and plumes alike. Above 0.9 is a gust. */
export const wind = (t, x) => Math.sin(t / 97) + Math.sin(t / 41 + x / 60);

/** A candlelit window: burns, now and then is put out, and is lit again. */
export class Candle {
  constructor(seed) {
    this.seed = seed;
    this.level = this.goal = 1;
    this.next = 300 + Math.random() * 2400;
  }

  draw(ticks, clock) {
    if (clock > this.next) {
      const [goal, stay] = this.goal < 1 ? [1, 900 + Math.random() * 3000]   // back to it
        : Math.random() < 0.45 ? [0, 400 + Math.random() * 900]              // out for a while
          : [0.35, 40 + Math.random() * 60];                                 // someone walks past
      this.goal = goal;
      this.next = clock + stay;
    }
    // Eases in and out: about a second to settle.
    this.held = (this.held ?? 1) + (this.goal - (this.held ?? 1)) * (1 - 0.96 ** ticks);
    this.level = this.held * (0.93 + 0.07 * drift(clock, this.seed));
  }
}
