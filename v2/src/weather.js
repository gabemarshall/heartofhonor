// Snow, rain, thunderstorms and fog. Only to look at and listen to: the rules know nothing of it, so it cannot favour anyone or put two machines
// out of step. Online the room chooses, so that everybody stands in the same weather; where each drop falls is up to each machine.
//
// It is drawn beneath the dusk (light.js), so torches light the rain and the fog as they do everything else.
import { VIEW, span } from './view.js';
import { Drift } from './drift.js';

export const KINDS = ['none', 'snow', 'rain', 'thunderstorm', 'fog'];
export const CHOICES = [...KINDS, 'random'];

/** What a choice turns out to be. Random is always some weather, never none. */
export const pick = (choice, rnd = Math.random) => (choice === 'random' ? KINDS[1 + Math.floor(rnd() * (KINDS.length - 1))] : KINDS.includes(choice) ? choice : 'none');

// Snow and rain come out of a sky that is clouded over from end to end: no moon, no stars, and a light that does not change.
// `deck` dyes the clouds. Fog only veils the sky (`veil`: colour and thickness), and lets the moon through.
const SKIES = {
  none: { moon: 1 },
  snow: { deck: 0xffffff, light: 0.62 },
  rain: { deck: 0xa8a4c4, light: 0.38 },
  thunderstorm: { deck: 0x8f8bb0, light: 0.25 },
  fog: { veil: [0x4a4060, 0.62], moon: 0.7 },
};
const CLOUDS = [[0x2a, 0x24, 0x40], [0x33, 0x2c, 0x4c], [0x3d, 0x35, 0x58], [0x48, 0x3f, 0x65], [0x55, 0x4b, 0x73]]; // hollows to swells

// far: behind the fighters. near: in front of them. How many, how fast they fall and drift (pixels a tick), and how bright.
const FALLING = {
  rain: { far: { n: 110, looks: ['rain_far'], fall: [3.6, 4.4], drift: -0.22, alpha: [0.3, 0.5] }, near: { n: 80, looks: ['rain_near'], fall: [5.4, 6.6], drift: -0.22, alpha: [0.45, 0.7] } },
  thunderstorm: { far: { n: 140, looks: ['rain_far'], fall: [4, 5], drift: -0.24, alpha: [0.35, 0.55] }, near: { n: 100, looks: ['rain_near'], fall: [6, 7.4], drift: -0.24, alpha: [0.5, 0.75] } },
  snow: { far: { n: 80, looks: ['px'], fall: [0.28, 0.5], drift: -0.25, sway: 5, alpha: [0.5, 0.8] }, near: { n: 44, looks: ['px', 'flake', 'flake'], fall: [0.55, 0.95], drift: -0.25, sway: 9, alpha: [0.75, 1] } },
};
// ---- lightning ----

const EVERY = 9;       // seconds, and in each such stretch it strikes once, or now and then not at all
const LASTS = 1;       // seconds until the light has gone
const BOLTS = 5;       // shapes of bolt
const chance = (n) => { const s = Math.sin(n * 91.345 + 47.853) * 47453.5453; return s - Math.floor(s); };

/** The strike in the stretch of time that `seconds` falls in, or null. Worked out from the clock, like the clouds, so everyone sees the
 *  same one. `x` is where in the picture, `near` is 0 to 1, and `age` is seconds since, which may be less than nothing. */
export function strike(seconds) {
  const n = Math.floor(seconds / EVERY), id = n % 100000;
  if (chance(id) < 0.2) return null;
  // Never within two seconds of either end, so that no two come close together and each is over before the next stretch.
  const at = n * EVERY + 2 + chance(id + 0.31) * (EVERY - 4);
  return { n, age: seconds - at, x: 24 + chance(id + 0.57) * (VIEW - 48), near: chance(id + 0.73), bolt: Math.floor(chance(id + 0.91) * BOLTS) };
}

/** How bright it is `age` seconds after: a flash, a flicker, a second flash, and away. Twice in a second and no more, for people whom
 *  flashing lights make ill. */
export function glare(age) {
  if (age < 0 || age >= LASTS) return 0;
  if (age < 0.09) return 1;
  if (age < 0.17) return 0.35;
  if (age < 0.25) return 0.9;
  return 0.8 * (1 - (age - 0.25) / (LASTS - 0.25)) ** 1.6;
}

/** A jagged line down the sky, and its branches: [x, y, how wide]. */
export function forks(seed, h) {
  const out = [];
  const run = (x, y, end, wide, lean, k) => {
    for (let i = 0; y < end; i++) {
      const way = (chance(seed * 31 + k * 17 + i) - 0.5) * 2.6 + lean, len = 3 + Math.floor(chance(seed * 7 + k * 5 + i * 3) * 6);
      for (let j = 0; j < len && y < end; j++, y++) { x += way * 0.55; out.push([Math.round(x), y, wide]); }
      if (wide > 1 && k < 9 && chance(seed * 13 + i * 11) < 0.3) run(x, y, Math.min(end, y + 14 + chance(i + seed) * 26), 1, way > 0 ? 1.7 : -1.7, k + i + 1);
    }
  };
  run(48, 0, h, 2, 0, 0);
  return out;
}

const PASSING = { far: 0.6, near: 1 }; // how fast each goes by as the camera moves: with the street, and with the field

const LAP = 512; // a fog bank's width, after which it repeats
// Each bank: top, height, pixels a tick, how fast it goes by as the camera moves, how thick, and what it lies behind.
const BANKS = [
  { y: 62, h: 82, drift: 0.05, rate: 0.35, alpha: 0.75, under: 'town' },
  { y: 92, h: 58, drift: -0.09, rate: 0.6, alpha: 0.55, under: 'fighters' },
  { y: 132, h: 34, drift: 0.14, rate: 1, alpha: 0.42 }, // about their ankles, so that spears can always be seen
];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16 - 0.5);

const wrap = (x, n) => ((x % n) + n) % n;
const among = ([a, b]) => a + Math.random() * (b - a);

/** How thick the fog is at a spot in a bank, 0 to 1. Comes round again after LAP. */
export function haze(x, y, h, seed) {
  const a = (x / LAP) * Math.PI * 2, v = y / h;
  const lumps = Math.sin(a * 3 + seed + v * 2.2) + Math.sin(a * 5 - seed * 2 - v * 3.1) * 0.8 + Math.sin(a * 11 + seed * 3 + v * 6) * 0.45 + Math.sin(a * 23 - v * 9 + seed) * 0.25;
  return Math.max(0, Math.min(1, (0.55 + lumps * 0.24) * Math.sin(Math.PI * v * 0.75) ** 1.3));
}

/** How pale the clouds are at a spot, 0 to 1. Long rolls, one behind another, comes round again after LAP. */
export function overcast(x, y) {
  const a = (x / LAP) * Math.PI * 2, v = y / 26;
  const bend = Math.sin(a * 2 + v) * 0.9 + Math.sin(a * 5 - v * 1.7) * 0.5;
  const roll = Math.sin(v * 2.6 + bend) + Math.sin(a * 4 + v * 1.3 + bend) * 0.7 + Math.sin(a * 9 - v * 3.2 + bend * 2) * 0.45 + Math.sin(a * 17 + v * 5) * 0.2;
  return Math.max(0, Math.min(1, 0.48 + roll * 0.24));
}

const THATCH = 0.42; // how much of a straw roof is under snow
const SNOW = [214, 208, 232], SHADE = [156, 147, 190];

/** Snow for a picture: along everything that faces up, and here and there on straw. `data` is RGBA, and so is what comes back. */
export function settle(data, w, h, straw = []) {
  const out = new Uint8ClampedArray(data.length);
  const solid = (x, y) => y < h && data[((y * w + x) << 2) + 3] > 200;
  const put = (x, y, c) => { if (solid(x, y)) out.set([...c, 255], (y * w + x) << 2); };
  for (let x = 0; x < w; x++) for (let y = 1; y < h; y++) {
    if (!solid(x, y)) continue;
    if (!solid(x, y - 1)) { put(x, y, SNOW); put(x, y + 1, (x * 7) % 5 < 3 ? SNOW : SHADE); if ((x * 11) % 7 < 3) put(x, y + 2, SHADE); }
    else {
      const i = (y * w + x) << 2, n = straw.indexOf((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
      if (n >= 0 && !out[i + 3] && BAYER[(y & 3) * 4 + (x & 3)] + 0.5 < THATCH) put(x, y, n ? SNOW : SHADE);
    }
  }
  return out;
}

export class Weather {
  /** Goes in just before the light. `under`: what the banks of fog lie behind, and the blood, which lies on the snow. */
  constructor(scene, groundY, under, straw, knights) {
    Object.assign(this, { scene, groundY, under, straw, knights, kind: 'none', clock: 0, scroll: 0 });
    scene.stamp('rain_far', ['.#', '.#', '.#', '#.', '#.']);
    scene.stamp('rain_near', ['..#', '..#', '..#', '.#.', '.#.', '.#.', '#..', '#..', '#..']);
    scene.stamp('flake', ['##', '##']);
    scene.stamp('splash_0', ['.#.', '#.#']);
    scene.stamp('splash_1', ['#...#']);
    this.veil();

    const drop = (where) => {
      const img = scene.add.image(0, 0, 'px').setOrigin(0).setScrollFactor(0).setVisible(false);
      if (where === 'far') scene.children.moveBelow(img, under.fighters);
      return { img, x: 0, y: 0 };
    };
    this.drops = Object.fromEntries(['far', 'near'].map((where) => [where, Array.from({ length: Math.max(...Object.values(FALLING).map((f) => f[where].n)) }, () => drop(where))]));
    this.splashes = Array.from({ length: 24 }, () => ({ t: 99, x: 0, img: scene.add.image(0, 0, 'splash_0').setOrigin(0.5, 1).setVisible(false) }));
  }

  /** What hangs in the sky, before anything is hung there. */
  veil() {
    const [left, width] = span('sky');
    this.cloud = this.scene.add.rectangle(left, 0, width, this.groundY + 4, 0, 0).setOrigin(0).setVisible(false);
    this.scene.view.planes.sky.add(this.cloud);
  }

  /** The scenery has been pulled down and other scenery put up: whatever hung on it went with it. */
  rehang(under) {
    Object.assign(this.under, under);
    for (const cap of this.caps ?? []) if (cap.scene) cap.destroy();
    for (const key of ['village', 'rail', 'hills', 'wall']) if (this.scene.textures.exists(`${key}_snow`)) this.scene.textures.remove(`${key}_snow`);
    this.caps = this.deck = this.lit = this.bolt = null;
    this.veil();
    this.set(this.kind);
  }

  /** Fog and settled snow take a moment to paint, so they wait until somebody asks for them. */
  makeFog() {
    this.banks ??= BANKS.map((bank, n) => {
      const tex = this.scene.textures.createCanvas(`fog_${n}`, LAP, bank.h), c = tex.getContext(), image = c.createImageData(LAP, bank.h);
      for (let y = 0; y < bank.h; y++) for (let x = 0; x < LAP; x++) {
        const v = Math.floor(haze(x, y, bank.h, n * 2.1 + 1) * 6 + BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 6;
        image.data.set([186, 178, 210, Math.max(0, Math.min(1, v)) * 255], (y * LAP + x) << 2);
      }
      c.putImageData(image, 0, 0);
      tex.refresh();
      const imgs = [0, 1].map(() => {
        const img = this.scene.add.image(0, bank.y, `fog_${n}`).setOrigin(0).setScrollFactor(0).setAlpha(bank.alpha);
        this.scene.children.moveBelow(img, this.under[bank.under] ?? this.under.light);
        return img;
      });
      return { ...bank, imgs };
    });
    return this.banks;
  }

  makeDeck() {
    if (this.deck) return;
    const { scene, groundY } = this, h = groundY + 4;
    if (!scene.textures.exists('overcast')) {
      const tex = scene.textures.createCanvas('overcast', LAP, h), c = tex.getContext(), image = c.createImageData(LAP, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < LAP; x++) {
        const n = Math.floor(overcast(x, y) * (CLOUDS.length - 1) + BAYER[(y & 3) * 4 + (x & 3)] * 0.7 + 0.5);
        image.data.set([...CLOUDS[Math.max(0, Math.min(CLOUDS.length - 1, n))], 255], (y * LAP + x) << 2);
      }
      c.putImageData(image, 0, 0);
      tex.refresh();
    }
    this.deck = [0, 1].map(() => scene.add.image(0, 0, 'overcast').setOrigin(0));
    scene.view.planes.sky.add(this.deck);
  }

  makeBolts() {
    if (this.bolt) return;
    const { scene } = this, h = 118;
    for (let n = 0; n < BOLTS && !scene.textures.exists(`bolt_${n}`); n++) {
      const tex = scene.textures.createCanvas(`bolt_${n}`, 96, h), c = tex.getContext(), line = forks(n + 1, h);
      c.fillStyle = '#7f86c8';
      for (const [x, y, wide] of line) c.fillRect(x - 1, y, wide + 2, 1); // its glow
      c.fillStyle = '#f4f2ff';
      for (const [x, y, wide] of line) c.fillRect(x, y, wide, 1);
      tex.refresh();
    }
    // Behind the hills and the keep, which stand out black against it.
    this.lit = scene.add.rectangle(this.cloud.x, 0, this.cloud.width, this.groundY + 4, 0x8c93d8, 0).setOrigin(0).setBlendMode('ADD');
    this.bolt = scene.add.image(0, 0, 'bolt_0').setOrigin(0.5, 0).setVisible(false);
    scene.view.planes.sky.add([this.lit, this.bolt]);
  }

  /** The light of a strike, and its thunder some time after: sooner and louder the nearer it was. */
  lightning(seconds) {
    const s = strike(seconds), power = s ? glare(s.age) * (0.6 + 0.4 * s.near) : 0;
    this.flash = power;
    this.lit.setFillStyle(0x8c93d8, 0.62 * power);
    const seen = !!s && s.age >= 0 && s.age < 0.34;
    this.bolt.setVisible(seen);
    if (seen) this.bolt.setTexture(`bolt_${s.bolt}`).setFlipX(s.n % 2 === 1).setPosition(Math.round(s.x), Math.round(-26 * (1 - s.near))).setAlpha(glare(s.age));
    if (!s || this.heard === s.n) return;
    const wait = 0.35 + 1.9 * (1 - s.near);
    if (s.age > wait + 1) this.heard = s.n; // before we were listening
    else if (s.age > wait) {
      this.heard = s.n;
      if (this.scene.mode !== 'title') this.scene.sfx.thunder(s.near);
    }
  }

  makeSnow() {
    if (this.caps) return;
    const { scene } = this;
    const found = [...scene.children.list, ...Object.values(scene.view.planes).flatMap((p) => p.list)].filter((o) => ['village', 'rail', 'hills', 'wall'].includes(o.texture?.key));
    this.caps = found.map((o) => {
      const key = `${o.texture.key}_snow`;
      const source = o.texture.getSourceImage(), sw = source.width, sh = source.height;
      if (!scene.textures.exists(key)) {
        const from = source.getContext('2d').getImageData(0, 0, sw, sh);
        const tex = scene.textures.createCanvas(key, sw, sh);
        from.data.set(settle(from.data, sw, sh, this.straw));
        tex.getContext().putImageData(from, 0, 0);
        tex.refresh();
      }
      const cap = scene.add.image(o.x, o.y, key).setOrigin(o.originX, o.originY).setFlipX(o.flipX).setAlpha(o.texture.key === 'hills' ? 0.55 : 0.85);
      if (o.parentContainer) o.parentContainer.addAt(cap, o.parentContainer.getIndex(o) + 1);
      else scene.children.moveAbove(cap, o);
      return cap;
    });
  }

  set(kind = 'none') {
    const { realm } = this.scene;
    this.kind = KINDS.includes(kind) && !realm?.indoors ? kind : 'none'; // no weather comes in out of the rain
    const winter = this.kind === 'snow' && !!realm?.winter; // painted under snow already, and the sky there is worth seeing
    const { deck, veil: [color, thick] = [0, 0] } = this.look = SKIES[winter ? 'none' : this.kind];
    this.cloud.setFillStyle(color, thick).setVisible(thick > 0);
    if (deck) this.makeDeck();
    this.wet = this.kind === 'rain' || this.kind === 'thunderstorm';
    this.flash = 0;
    if (this.kind === 'thunderstorm') this.makeBolts();
    this.lit?.setVisible(this.kind === 'thunderstorm');
    this.bolt?.setVisible(false);
    this.deck?.forEach((img) => img.setVisible(!!deck).setTint(deck ?? 0));
    if (this.kind === 'snow') {
      if (!winter) this.makeSnow();
      this.drift ??= new Drift(this.scene, this.groundY, this.knights, this.under.blood);
      this.drift.reset();
    }
    if (this.kind === 'fog') this.makeFog();
    this.caps?.forEach((c) => c.setVisible(this.kind === 'snow' && !winter));
    this.drift?.show(this.kind === 'snow');
    this.banks?.forEach((b) => b.imgs.forEach((i) => i.setVisible(this.kind === 'fog')));
    this.splashes.forEach((s) => { s.t = 99; s.img.setVisible(false); });
    for (const [where, drops] of Object.entries(this.drops)) {
      const f = FALLING[this.kind]?.[where];
      drops.forEach((d, i) => {
        d.img.setVisible(i < (f?.n ?? 0));
        if (i < (f?.n ?? 0)) this.start(d, f, where, true);
      });
    }
  }

  start(d, f, where, anywhere) {
    d.fall = among(f.fall);
    d.phase = Math.random() * 7;
    d.floor = this.groundY + (where === 'far' ? -14 + Math.random() * 13 : Math.random() * 24);
    d.x = Math.random() * (VIEW + 20);
    d.y = anywhere ? Math.random() * d.floor : -10;
    d.img.setTexture(f.looks[Math.floor(Math.random() * f.looks.length)]).setAlpha(among(f.alpha)).setTint(this.wet ? 0xb4c4ec : 0xf4f0ff);
  }

  /** How much moonlight is left of `moon`, which is what the passing clouds let by. */
  dim(moon) { return this.look.light ?? moon * this.look.moon; }

  splash(x, y) {
    const s = this.splashes.find((p) => p.t >= 10);
    if (s) Object.assign(s, { t: 0, x }).img.setPosition(Math.round(x), Math.round(y)).setTexture('splash_0').setAlpha(0.6).setTint(0xc4d2f4).setVisible(true);
  }

  draw(ticks, scroll, fighters) {
    const { kind } = this, moved = scroll - this.scroll;
    this.scroll = scroll;
    this.clock += ticks;
    if (this.look.deck) this.deck.forEach((img, i) => img.setX(span('sky')[0] + Math.round(wrap(this.clock * 0.06, LAP)) - i * LAP));
    if (kind === 'thunderstorm') this.lightning(Date.now() / 1000);
    if (kind === 'fog') {
      for (const { imgs, drift, rate, alpha } of this.banks) {
        const x = Math.round(wrap(this.clock * drift - scroll * rate, LAP));
        const thick = alpha * (0.9 + 0.1 * Math.sin(this.clock / 170 + rate * 9));
        imgs.forEach((img, i) => img.setX(x - i * LAP).setAlpha(thick));
      }
      return;
    }
    const falling = FALLING[kind];
    if (!falling) return;
    for (const where of ['far', 'near']) {
      const f = falling[where];
      for (let i = 0; i < f.n; i++) {
        const d = this.drops[where][i];
        d.y += d.fall * ticks;
        if (d.y > d.floor - d.img.height) {
          if (this.wet && Math.random() < 0.5) this.splash(d.x - 10 + scroll, d.floor);
          this.start(d, f, where);
        }
        d.x = wrap(d.x + d.fall * f.drift * ticks - moved * PASSING[where], VIEW + 20);
        const sway = f.sway ? Math.sin(this.clock / 40 + d.phase) * f.sway * (d.fall / f.fall[1]) : 0;
        d.img.setPosition(Math.round(d.x - 10 + sway), Math.round(d.y));
      }
    }
    if (kind === 'snow') this.drift.draw(ticks, fighters);
    else for (const f of fighters) if (f.state !== 'dead' && Math.random() < 0.09 * ticks) this.splash(f.x - 4 + Math.random() * 8, this.groundY - 25); // rain rings off a helmet
    for (const s of this.splashes) {
      if (s.t >= 10) continue;
      s.t += ticks;
      if (s.t >= 5) s.img.setTexture('splash_1').setAlpha(0.4);
      s.img.setVisible(s.t < 10);
    }
  }
}
