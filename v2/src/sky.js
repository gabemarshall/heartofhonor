// Clouds that drift across the moon, and how much moonlight that leaves.
//
// The sky is worked out from the time of day and nothing else, so everyone in an
// online fight is under the same cloud at the same moment, with nothing to send.

import { span } from './view.js';
import { paper } from './paper.js';

export const MOON = { x: 62, y: 62, r: 13 };

// One line of clouds each: middle height, pixels a second, and pixels from one cloud to the next.
const LANES = [
  { y: 61, speed: 3.2, gap: 560, sizes: [[128, 40], [104, 38], [150, 42]] }, // big enough to swallow the moon
  { y: 66, speed: 2.1, gap: 760, sizes: [[62, 20], [80, 24]] },               // these only take a bite
  { y: 34, speed: 4.3, gap: 430, sizes: [[46, 9], [70, 11], [34, 8]] },       // high wisps, clear of it
];
const NIGHT = ['#2c2044', '#392a55', '#4a3868', '#62507f']; // belly to lit crown

const random = (seed) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

/** A cloud as rows of numbers: 0 for sky, else 1 (belly) to 4 (crown). Always the same for the same seed. */
export function shape(w, h, seed) {
  const rnd = random(seed * 7919 + 13);
  rnd(); rnd();
  const base = h * 0.88;                 // flat underneath, heaped on top
  const puffs = [];
  for (let x = h * 0.3; x < w - h * 0.2; x += h * (0.2 + 0.16 * rnd())) {
    const middle = Math.sin(Math.PI * x / w) ** 0.7;
    const r = Math.min(h * (0.16 + 0.32 * middle * (0.55 + 0.45 * rnd())), x, w - x);
    puffs.push({ x, r, y: base - r * 0.75 - (h * 0.42 * middle * rnd()) });
    puffs.push({ x, r: Math.min(h * 0.3 * middle + 2, x, w - x), y: base - h * 0.27 * middle }); // and solid within
  }
  return Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => {
    let best = 0;
    for (const p of puffs) {
      if (y > base || Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) > p.r) continue;
      const up = (p.y - y) / p.r + ((x + y) % 2 ? 0.14 : 0); // dithered between shades
      const lift = (base - y) / h;                          // the belly is in shadow
      best = Math.max(best, lift < 0.16 ? 1 : up > 0.7 ? 4 : up > 0.25 || lift > 0.6 ? 3 : 2);
    }
    return best;
  }));
}

/** Every cloud there is, ready to ask about. */
export const CLOUDS = LANES.flatMap((lane, l) => lane.sizes.map(([w, h], i) => ({ ...lane, l, i, of: lane.sizes.length, w, h, rows: shape(w, h, l * 10 + i + 1) })));

/** Left edge of a cloud at a time in seconds. They come in from the left, one lane's clouds taking turns. */
export function leftEdge(c, seconds) {
  const lap = c.gap * c.of;
  return ((seconds * c.speed + c.gap * c.i + c.l * 211) % lap) - c.w - 40;
}

// Where to look at the moon to see how much of it is showing.
const FACE = [];
for (let y = -MOON.r + 1; y < MOON.r; y += 2) for (let x = -MOON.r + 1; x < MOON.r; x += 2) if (Math.hypot(x, y) < MOON.r) FACE.push([MOON.x + x, MOON.y + y]);

/** Moonlight, from 0 (hidden) to 1 (clear). Slides between pixels, so it never steps. */
export function moonlight(seconds) {
  let hidden = 0;
  const near = CLOUDS.map((c) => [c, leftEdge(c, seconds)]).filter(([c, left]) => left < MOON.x + MOON.r && left + c.w > MOON.x - MOON.r - 1);
  if (!near.length) return 1;
  for (const [x, y] of FACE) {
    let most = 0;
    for (const [c, left] of near) {
      const row = c.rows[y - Math.round(c.y - c.h / 2)];
      if (!row) continue;
      const at = x - left;
      const i = Math.floor(at);
      const part = at - i;
      most = Math.max(most, (row[i] ? 1 - part : 0) + (row[i + 1] ? part : 0));
    }
    hidden += most;
  }
  // A sliver at the edge counts for nothing either way.
  const m = Math.max(0, Math.min(1, (1 - hidden / FACE.length - 0.06) / 0.88));
  return m * m * (3 - 2 * m);
}

const RIGHT = span('sky')[0] + span('sky')[1];

export class Sky {
  constructor(scene) {
    this.moon = 1;
    // A halo, so the moon looks like the light it is.
    this.realm = scene.realm;
    const tex = paper(scene, 'halo', 96, 96);
    const c = tex.getContext();
    for (let r = 47; r > MOON.r; r -= 4) {
      c.fillStyle = 'rgba(190,170,220,0.022)';
      for (let y = -r; y <= r; y++) { const half = Math.floor(Math.sqrt(r * r - y * y)); c.fillRect(48 - half, 48 + y, half * 2 + 1, 1); }
    }
    tex.refresh();
    this.halo = scene.add.image(MOON.x, MOON.y, 'halo').setBlendMode('ADD');

    const SHADES = this.realm?.clouds ?? NIGHT;
    this.clouds = CLOUDS.map((cloud, n) => {
      const t = paper(scene, `cloud_${n}`, cloud.w, cloud.h);
      const g = t.getContext();
      cloud.rows.forEach((row, y) => row.forEach((v, x) => { if (v) { g.fillStyle = SHADES[v - 1]; g.fillRect(x, y, 1, 1); } }));
      t.refresh();
      return { cloud, img: scene.add.image(0, Math.round(cloud.y - cloud.h / 2), `cloud_${n}`).setOrigin(0).setAlpha(0.96) };
    });
    this.draw();
  }

  draw(seconds = Date.now() / 1000) {
    if (this.realm?.indoors) { this.halo.setVisible(false); this.clouds.forEach(({ img }) => img.setVisible(false)); return; }
    if (Math.abs(seconds - this.at) < 0.07) return; // they barely move three or four pixels in one
    this.at = seconds;
    this.moon = this.realm?.day ? 0.9 + 0.1 * moonlight(seconds) : moonlight(seconds); // by day it is the sun, and a cloud only takes the edge off it
    this.halo.setAlpha(0.15 + 0.85 * this.moon);
    for (const { cloud, img } of this.clouds) {
      const x = Math.round(leftEdge(cloud, seconds));
      // Brighter as it nears the moon.
      const near = Math.max(0, 1 - Math.abs(x + cloud.w / 2 - MOON.x) / 110);
      const shade = Math.round(205 + 50 * near);
      img.setX(x).setVisible(x < RIGHT).setTint((shade << 16) | (shade << 8) | Math.min(255, shade + 18));
    }
  }
}
