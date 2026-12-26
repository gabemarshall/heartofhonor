// Dusk over the village and the field, pushed back by torches and lit windows.
//
// Two layers cover the lower part of the picture. One multiplies: it is the dusk,
// thin where light falls and thicker away from it, so fighters walk in and out of
// it. The other adds: the warmth of the light, and the bloom around its source.
// How far each lamp reaches never changes, so that is worked out once; only the
// brightness does. The layers ride along with the street between repaints, a little
// wider than the picture, and are laid down afresh around it each time. Light falls in steps with a dithered edge, like the sky.
//
// This was most of the work in a frame, which a phone may not have to spare, so three things keep it cheap without changing a pixel:
// - Light in steps means few colours. They are mixed once and looked up (`duskOf`, `warmOf`) and not worked out pixel by pixel.
// - A repaint is spread over PARTS frames, a band of rows in each, and shown when it is whole. Only a flash is done all at once.
// - Each lamp knows how wide its light is on every row, and the finished pixels go straight to the graphics card, with no canvas between.
// test/light.test.js has the plain version, and checks that the two agree.

const TOP = 72;               // nothing above this is touched: the moon lights the sky
const DUSK = [0.65, 0.61, 0.78];   // what is left of red, green and blue where no lamp reaches, under a clear moon
const HIDDEN = [0.31, 0.30, 0.47]; // and with the moon behind a cloud
const SKY = [0.70, 0.70, 0.78];    // the sky and rooftops then
const WARM = [255, 150, 70];
const HOT = [255, 226, 176];   // struck sparks burn whiter than a torch
const THROW = 78;             // how far a spark's light carries, in pixels
const STEPS = 14;             // shades between dusk and full light
const SPARE = 20;             // extra width either side
const EVERY = 4;              // ticks between repaints
const PARTS = 4;              // frames a repaint is spread over
const GLOWS = STEPS * 3;      // shades of warmth...
const WHITES = STEPS * 2;     // ...and of a spark
const FADE = 24;              // ticks for a flash to die away
const REST = 21;              // fewest ticks from one flash to the next
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16 - 0.5);

// A colour as one number, the way the graphics card wants its bytes. `of(k)`: red, green and blue, 0 to 255.
const mix = new Uint8ClampedArray(4).fill(255), mixed = new Uint32Array(mix.buffer);
const ink = (of) => { for (let k = 0; k < 3; k++) mix[k] = of(k); return mixed[0]; };

/** 1 at the middle, 0 at the rim, with no hard edge at either. */
const fall = (d) => (d >= 1 ? 0 : (1 - d * d) ** 2);

export class Light {
  /** `lamps`: { x, y, level, plane } plus, for a window, its size { ww, wh }, and `far` if it is too distant to light
   *  the street. `seen` (0 to 1) is how much of it shows past whatever is nearer. `plane` is the container it hangs in, if not the world itself. `level` (0 to about 1) is read afresh each repaint. */
  constructor(scene, view, h, groundY, lamps, street) {
    const w = view + SPARE * 2;
    const { realm } = scene;
    this.low = realm?.dusk ?? DUSK;
    const warmth = realm?.warm ?? WARM;
    Object.assign(this, { w, h: h - TOP, view, street, clock: EVERY, left: -1e9 }); // nowhere near, so the first repaint is done at once
    const direct = !!scene.sys?.renderer?.gl; // else through a canvas, for want of WebGL
    const layer = (key, mode) => {
      const bytes = new Uint8Array(w * this.h * 4).fill(255), dots = new Uint32Array(bytes.buffer);
      let show;
      if (direct) {
        const source = scene.textures.addUint8Array(key, bytes, w, this.h).source[0];
        show = () => source.update();
      } else {
        const tex = scene.textures.createCanvas(key, w, this.h), c = tex.getContext(), image = c.createImageData(w, this.h);
        show = () => { image.data.set(bytes); c.putImageData(image, 0, 0); tex.refresh(); };
      }
      return { dots, show, img: scene.add.image(0, TOP, key).setOrigin(0).setBlendMode(mode) };
    };
    this.above = scene.add.rectangle(0, 0, view, TOP, 0xffffff).setOrigin(0).setScrollFactor(0).setBlendMode('MULTIPLY'); // the same dusk for the open sky
    this.dusk = layer('dusk', 'MULTIPLY');
    this.warm = layer('warm', 'ADD');

    this.bolt = scene.add.rectangle(0, 0, view, h, 0xaab4ff, 0).setOrigin(0).setScrollFactor(0).setBlendMode('ADD');
    this.glaring = 0;

    const alike = {}; // lamps of one size at one height light the same, and there are many: worked out once
    this.lamps = lamps.map((lamp) => {
      const kind = [lamp.y, lamp.ww, lamp.wh, !!lamp.far].join();
      if (alike[kind]) return { ...alike[kind], lamp };
      const reach = lamp.far ? 16 : lamp.ww ? 36 : 92;
      const size = reach * 2 + 1;
      const cast = new Float32Array(size * this.h);  // what it lights
      const bloom = new Float32Array(size * this.h); // the haze around it
      const strength = lamp.far ? 0 : lamp.ww ? 0.5 : 1;
      const mid = (lamp.ww ?? 0) / 2;
      const cy = lamp.y + (lamp.wh ?? 0) / 2;
      const foot = groundY - 4; // light pools on the ground in front of the lamp
      const close = lamp.far ? 9 : lamp.ww ? 15 : 34;
      for (let i = 0; i < cast.length; i++) {
        const x = i % size - reach + 0.5 - mid;
        const y = Math.floor(i / size) + TOP + 0.5;
        const pool = fall(Math.hypot(x / (lamp.ww ? 34 : 92), (y - foot) / 40));
        const near = fall(Math.hypot(x, y - cy) / close);
        cast[i] = Math.min(1, strength * pool + near * (lamp.far ? 0.5 : lamp.ww ? 0.7 : 0.8));
        bloom[i] = near * near * (lamp.ww ? 0.28 : 0.2) + pool * strength * 0.13;
        if (lamp.ww && Math.abs(x) <= lamp.ww / 2 && Math.abs(y - cy) <= lamp.wh / 2) cast[i] = 1; // the panes themselves
      }
      const span = new Int16Array(this.h * 2); // on each row, the first and last it touches
      for (let y = 0; y < this.h; y++) {
        let a = 0, b = size;
        while (a < b && !cast[y * size + a] && !bloom[y * size + a]) a++;
        while (b > a && !cast[y * size + b - 1] && !bloom[y * size + b - 1]) b--;
        span.set([a, b], y * 2);
      }
      return (alike[kind] = { lamp, reach, size, cast, bloom, span, level: 0, from: 0 });
    });
    // Dusk gathers towards the ground; the rooftops still have the sky.
    this.depth = Float32Array.from({ length: this.h }, (_, y) => Math.min(1, y / 40));
    // The light of one spark, to be laid down wherever steel meets steel.
    this.size = THROW * 2 + 1;
    this.spark = Float32Array.from({ length: this.size ** 2 }, (_, i) => fall(Math.hypot(i % this.size - THROW, Math.floor(i / this.size) - THROW) / THROW));
    this.flashes = new Flashes();
    this.hot = new Float32Array(w * this.h);
    this.haze = new Float32Array(w * this.h);
    this.next = new Float32Array(w * this.h); // light falling, in the repaint under way...
    this.sum = new Float32Array(w * this.h);  // ...and in the one on show
    this.part = PARTS;                        // how much of the repaint is done; PARTS when there is none
    this.duskOf = new Uint32Array(this.h * 16); // by row and shade
    this.warmOf = Uint32Array.from({ length: 256 }, (_, g) => ink((k) => warmth[k] * (g / GLOWS)));
  }

  /** Everything it draws with, back to front. */
  get parts() { return [this.above, this.dusk.img, this.warm.img, this.bolt]; }

  /** Steel on steel at (x, y). `power`: 0 to 1. */
  flash(x, y, power) {
    if (this.flashes.add(x, y, power)) this.clock = EVERY; // show it at once, even while the blow hangs in the air
  }

  /** Lightning, 0 to 1: the dusk itself lifts for a moment, and all of it at once. Call after draw. */
  glare(power) {
    if (power === this.glaring) return;
    this.glaring = power;
    this.above.setAlpha(1 - 0.95 * power);
    this.dusk.img.setAlpha(1 - 0.95 * power);
    this.bolt.setFillStyle(0xaab4ff, 0.2 * power);
  }

  /** `moon`: how much moonlight there is, 0 to 1. Lamps do not care. */
  draw(ticks, moon = 1, scroll = 0) {
    this.clock += ticks;
    const flashing = this.flashes.live.length > 0;
    this.flashes.step(ticks);
    const edge = scroll - this.street.x - SPARE; // the picture's left edge on the street, and a bit more
    const strays = (left) => Math.abs(edge - left) >= SPARE - 2;
    if (this.clock >= (flashing ? 1 : EVERY) || strays(this.left)) {
      const now = flashing || strays(this.left); // no time to do it by halves
      if (now || this.part >= PARTS) this.begin(moon, edge);
      if (now) while (this.part < PARTS) this.paint();
    }
    if (this.part < PARTS) this.paint();
    this.ride();
  }

  /** Start a repaint, from how things stand now. */
  begin(moon, edge) {
    this.clock = 0;
    this.part = 0;
    this.edge = edge;
    this.next.fill(0);
    this.haze.fill(0);
    this.flashed = this.flashes.live.length > 0;
    if (this.flashed) {
      this.hot.fill(0);
      for (const f of this.flashes.live) this.lay(f);
    }
    for (const l of this.lamps) {
      const { lamp, reach, size } = l;
      l.level = lamp.level * (lamp.seen ?? 1);
      l.from = lamp.x + (lamp.plane?.x ?? 0) - this.street.x - edge - reach;
      l.out = lamp.seen === 0 || lamp.level < 0.01 || l.from >= this.w || l.from + size <= 0;
    }
    // The moon sets how dark it is away from the lamps, near the rooftops and near the ground.
    this.moon = moon;
    const high = SKY.map((v) => 1 - (1 - v) * (1 - moon));
    const low = this.low.map((v, k) => HIDDEN[k] + (v - HIDDEN[k]) * moon);
    const [r, g, b] = high.map((v) => Math.round(v * 255));
    this.sky = (r << 16) | (g << 8) | b;
    if (this.mixed === moon) return;
    this.mixed = moon;
    for (let y = 0; y < this.h; y++) for (let n = 0; n <= STEPS; n++) {
      this.duskOf[y * 16 + n] = ink((k) => 255 * (1 - (1 - n / STEPS) * (1 - high[k] - (low[k] - high[k]) * this.depth[y])));
    }
  }

  /** One band of rows. After the last, the whole of it goes on show. */
  paint() {
    const { w, h, next, haze, hot, edge, moon, flashed, duskOf, warmOf } = this;
    const top = Math.floor(h * this.part / PARTS), end = Math.floor(h * ++this.part / PARTS);
    for (const { out, level, from, size, cast, bloom, span } of this.lamps) {
      if (out) continue;
      const first = Math.max(0, -from), last = Math.min(size, w - from);
      for (let y = top; y < end; y++) {
        const a = Math.max(first, span[y * 2]), b = Math.min(last, span[y * 2 + 1]), k = y * size, at = y * w + from;
        for (let i = a; i < b; i++) {
          next[at + i] += cast[k + i] * level;
          haze[at + i] += bloom[k + i] * level;
        }
      }
    }
    const bright = (1 + 0.3 * (1 - moon)); // eyes grown used to the dark
    const draw = 0.75 * (1 - moon);        // the pools of light draw in: full at the middle, gone sooner at the rim
    const dusk = this.dusk.dots, warm = this.warm.dots;
    for (let y = top, i = top * w; y < end; y++) {
      const row = (y & 3) * 4, shades = y * 16;
      for (let x = 0; x < w; x++, i++) {
        const dither = BAYER[row + ((x + edge) & 3)];
        const near = next[i] < 1 ? next[i] : 1;
        const n = Math.floor((near * near * draw + near * (1 - draw)) * STEPS + dither + 0.5);
        dusk[i] = duskOf[shades + (n < 0 ? 0 : n > STEPS ? STEPS : n)];
        let g = Math.floor(haze[i] * bright * GLOWS + dither + 0.5);
        g = g < 0 ? 0 : g > 255 ? 255 : g;
        warm[i] = warmOf[g];
        if (flashed && hot[i] > 0) {
          const white = Math.max(0, Math.round(hot[i] * WHITES + dither) / WHITES);
          for (let k = 0; k < 3; k++) mix[k] = WARM[k] * (g / GLOWS) + HOT[k] * white;
          warm[i] = mixed[0];
        }
      }
    }
    if (this.part < PARTS) return;
    [this.sum, this.next] = [next, this.sum];
    this.left = edge;
    this.above.setFillStyle(this.sky);
    this.dusk.show();
    this.warm.show();
  }

  /** Keep the layers on the street as it slides. */
  ride() { for (const { img } of [this.dusk, this.warm]) img.x = this.left + this.street.x; }

  /** How lit a spot on the field is, 0 to 1. */
  at(x, y) {
    const i = Math.round(y - TOP) * this.w + Math.max(0, Math.min(this.w - 1, Math.round(x - this.street.x - this.left)));
    return Math.min(1, this.sum[i]);
  }

  lay({ x, y, level }) {
    const { w, h, size, spark, next, hot } = this;
    const left = Math.round(x - this.street.x - this.edge) - THROW;
    const top = Math.round(y) - TOP - THROW;
    for (let j = Math.max(0, -top); j < size && top + j < h; j++) for (let i = Math.max(0, -left); i < size && left + i < w; i++) {
      const at = (top + j) * w + left + i;
      const k = spark[j * size + i] * level;
      next[at] += k;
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
