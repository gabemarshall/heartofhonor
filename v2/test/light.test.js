import test from 'node:test';
import assert from 'node:assert/strict';
import { Candle, Flashes, Light, drift, wind } from '../src/light.js';

test('torchlight wanders gently: no flashing', () => {
  let most = 0; let low = 9; let high = -9;
  for (let t = 1; t < 60000; t++) {
    const level = (at) => 0.92 + 0.12 * drift(at, 17) - 0.25 * Math.max(0, wind(at, 242) - 0.9);
    most = Math.max(most, Math.abs(level(t) - level(t - 1)));
    low = Math.min(low, level(t)); high = Math.max(high, level(t));
  }
  assert.ok(most < 0.03, `${most} in one tick`);
  assert.ok(low > 0.45 && high < 1.1, `${low} to ${high}`);
});

test('windows go out and come back, and always fade', () => {
  const c = new Candle(3);
  let before = c.level; let most = 0; let dark = 0; let relit = 0; let lit = 0; const all = 400000;
  for (let t = 1; t < all; t++) {
    c.draw(1, t);
    most = Math.max(most, Math.abs(c.level - before));
    if (before < 0.1 && c.level >= 0.1) relit++;
    if (c.level < 0.1) dark++;
    if (c.level > 0.8) lit++;
    before = c.level;
  }
  assert.ok(most < 0.06, `${most} in one tick`);
  assert.ok(relit > 5 && dark > all * 0.05 && lit > all * 0.5, `${relit} ${dark} ${lit}`);
});

test('sparks flash at once, die away, and never come faster than three a second', () => {
  const f = new Flashes(); let shown = 0; let last = Infinity;
  assert.ok(f.add(100, 125, 1));
  f.step(0);
  assert.equal(f.live[0].level, 1, 'holds while the blow hangs in the air');
  for (let t = 0; t < 30 && f.live.length; t++) { assert.ok(f.live[0].level <= last); last = f.live[0].level; f.step(1); }
  assert.equal(f.live.length, 0);
  for (let t = 0; t < 600; t++) { shown += f.add(100, 125, 1); f.step(1); }
  assert.ok(shown > 20 && shown <= 30, `${shown} in ten seconds`);
});

// ---- the picture itself ----

const STEPS = 14, TOP = 72;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16 - 0.5);
const fall = (d) => (d >= 1 ? 0 : (1 - d * d) ** 2);

/** The lighting worked out the plain way, pixel by pixel, as it was first written. */
function plainly(lamps, flashes, town, moon, scroll, groundY) {
  const w = 360, h = 108, edge = scroll - town.x - 20;
  const [sum, haze, hot] = [0, 0, 0].map(() => new Float32Array(w * h));
  for (const { x, y, level } of flashes) {
    const left = Math.round(x - town.x - edge) - 78, top = Math.round(y) - TOP - 78;
    for (let j = Math.max(0, -top); j < 157 && top + j < h; j++) for (let i = Math.max(0, -left); i < 157 && left + i < w; i++) {
      const k = Math.fround(fall(Math.hypot(i - 78, j - 78) / 78)) * level;
      sum[(top + j) * w + left + i] += k;
      hot[(top + j) * w + left + i] += k * k * 0.42;
    }
  }
  for (const lamp of lamps) {
    if (lamp.seen === 0 || lamp.level < 0.01) continue;
    const level = lamp.level * (lamp.seen ?? 1), reach = lamp.far ? 16 : lamp.ww ? 36 : 92, strength = lamp.far ? 0 : lamp.ww ? 0.5 : 1;
    const from = lamp.x + (lamp.plane?.x ?? 0) - town.x - edge - reach, mid = (lamp.ww ?? 0) / 2, cy = lamp.y + (lamp.wh ?? 0) / 2;
    for (let j = 0; j < h; j++) for (let i = Math.max(0, -from); i < reach * 2 + 1 && from + i < w; i++) {
      const x = i - reach + 0.5 - mid, y = j + TOP + 0.5;
      const pool = fall(Math.hypot(x / (lamp.ww ? 34 : 92), (y - groundY + 4) / 40)), near = fall(Math.hypot(x, y - cy) / (lamp.far ? 9 : lamp.ww ? 15 : 34));
      const pane = lamp.ww && Math.abs(x) <= lamp.ww / 2 && Math.abs(y - cy) <= lamp.wh / 2;
      sum[j * w + from + i] += Math.fround(pane ? 1 : Math.min(1, strength * pool + near * (lamp.far ? 0.5 : lamp.ww ? 0.7 : 0.8))) * level;
      haze[j * w + from + i] += Math.fround(near * near * (lamp.ww ? 0.28 : 0.2) + pool * strength * 0.13) * level;
    }
  }
  const high = [0.70, 0.70, 0.78].map((v) => 1 - (1 - v) * (1 - moon)), hidden = [0.31, 0.30, 0.47];
  const low = [0.65, 0.61, 0.78].map((v, k) => hidden[k] + (v - hidden[k]) * moon);
  const bright = 1 + 0.3 * (1 - moon), draw = 0.75 * (1 - moon);
  const dusk = new Uint8ClampedArray(w * h * 4).fill(255), warm = new Uint8ClampedArray(w * h * 4).fill(255);
  for (let i = 0; i < sum.length; i++) {
    const x = i % w + edge, y = (i / w) | 0, dither = BAYER[(y & 3) * 4 + (x & 3)], near = Math.min(1, sum[i]);
    const dark = 1 - Math.max(0, Math.min(1, Math.round((near * near * draw + near * (1 - draw)) * STEPS + dither) / STEPS));
    const glow = Math.max(0, Math.round(haze[i] * bright * STEPS * 3 + dither) / (STEPS * 3));
    const white = hot[i] > 0 ? Math.max(0, Math.round(hot[i] * STEPS * 2 + dither) / (STEPS * 2)) : 0;
    for (let k = 0; k < 3; k++) {
      dusk[i * 4 + k] = 255 * (1 - dark * (1 - high[k] - (low[k] - high[k]) * Math.fround(Math.min(1, y / 40))));
      warm[i * 4 + k] = Math.min(255, [255, 150, 70][k] * glow + [255, 226, 176][k] * white);
    }
  }
  return { dusk: new Uint32Array(dusk.buffer), warm: new Uint32Array(warm.buffer), edge };
}

test('the quick lighting paints exactly what the plain one would', () => {
  let seed = 5;
  const luck = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const town = { x: 0 }, far = { x: 0 }, lamps = [];
  for (let i = 0; i < 9; i++) lamps.push({ x: -240 + i * 82, y: 112, plane: town });
  for (let i = 0; i < 24; i++) lamps.push({ x: -230 + i * 31, y: 95 + (i % 4) * 8, ww: 4 + i % 3, wh: 6, plane: town });
  for (let i = 0; i < 4; i++) lamps.push({ x: 180 + i * 14, y: 78 + i * 5, far: true, plane: far });
  let shown = 0;
  const thing = () => new Proxy({ x: 0 }, { get: (o, k) => (k === 'x' ? o.x : () => o.self), set: (o, k, v) => { o[k] = v; return true; } });
  const make = () => { const t = thing(); t.self = t; return t; };
  const scene = {
    sys: { renderer: { gl: {} } }, add: { image: make, rectangle: make },
    textures: { addUint8Array: () => ({ source: [{ update: () => { shown++; } }] }) },
  };
  const light = new Light(scene, 320, 180, 150, lamps, town);
  const same = (want, why) => {
    for (const k of ['dusk', 'warm']) for (let i = 0; i < want[k].length; i++) if (light[k].dots[i] !== want[k][i]) assert.fail(`${why}: ${k} differs at ${i % 360}, ${(i / 360) | 0}`);
    assert.equal(light.left, want.edge);
  };
  const stir = (scroll) => {
    lamps.forEach((l) => { l.level = luck() * 1.1; l.seen = Math.round(luck() * 5) / 5; });
    town.x = scroll - Math.round(scroll * 0.6); far.x = scroll - Math.round(scroll * 0.24);
  };
  for (let n = 0; n < 40; n++) {
    const scroll = n * 13 - 260, moon = n % 3 ? luck() : 1;
    stir(scroll);
    if (n % 2) light.flash(scroll + luck() * 320, 130, 0.3 + luck() * 0.7);
    light.draw(25, moon, scroll);  // at once: sparks, or the picture has moved on too far
    if (n % 2) light.flash(scroll + 9, 120, 1);
    light.left = -1e9;
    light.draw(0, moon, scroll);
    same(plainly(lamps, light.flashes.live, town, moon, scroll, 150), `repaint ${n}`);
    // And in bands, from how things stood when it began.
    light.flashes.live = [];
    stir(scroll + 2);
    const want = plainly(lamps, [], town, 0.4, scroll + 2, 150), before = shown;
    light.clock = 9;
    for (let k = 0; k < 4; k++) {
      assert.equal(shown, before, 'not shown until it is whole');
      light.draw(1, 0.4, scroll + 2);
      lamps.forEach((l) => { l.level = luck(); });
    }
    assert.equal(shown, before + 2);
    same(want, `bands ${n}`);
  }
});
