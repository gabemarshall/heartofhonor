// What the realms are painted with: chunky pixels, on a canvas for one plane in that plane's own coordinates.
import { span } from '../view.js';
import { paper } from '../paper.js';

const mix = (a, b, k) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`;
export { mix };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);

export class Brush {
  constructor(scene, key, plane, h, seed = 5) {
    const [left, width] = span(plane);
    this.tex = paper(scene, key, width, h);
    this.c = this.tex.getContext();
    this.c.translate(-left, 0);
    Object.assign(this, { key, h, left, width, right: left + width, windows: [], chimneys: [], seed });
  }

  rnd() { return (this.seed = (this.seed * 16807) % 2147483647) / 2147483647; }
  int(a, b) { return a + Math.floor(this.rnd() * (b - a + 1)); }
  box(color, x, y, w = 1, h = 1) { this.c.fillStyle = color; this.c.fillRect(Math.round(x), Math.round(y), Math.max(0, Math.round(w)), Math.max(0, Math.round(h))); }

  /** Some of the pixels of a box, in a regular pattern: `much` from 0 to 1. */
  dust(color, x, y, w, h, much) {
    this.c.fillStyle = color;
    for (let j = Math.round(y); j < y + h; j++) for (let i = Math.round(x); i < x + w; i++) if (BAYER[(j & 3) * 4 + (i & 3)] < much) this.c.fillRect(i, j, 1, 1);
  }

  /** Bands of colour down the whole of it, dithered where they meet. */
  bands(colors, y0 = 0, y1 = this.h) {
    const tall = (y1 - y0) / colors.length;
    colors.forEach((color, i) => {
      const y = Math.round(y0 + i * tall);
      this.box(color, this.left, y, this.width, Math.ceil(tall) + 1);
      if (i) { this.dust(color, this.left, y - 2, this.width, 1, 0.25); this.dust(color, this.left, y - 1, this.width, 1, 0.5); }
    });
  }

  stars(n, low = 70, bright = '#c9b8e0', dull = '#6a5a86') { for (let i = 0; i < n; i++) this.box(this.rnd() < 0.3 ? bright : dull, this.left + this.rnd() * this.width, this.rnd() * low); }

  disc(color, cx, cy, r, squash = 1) {
    for (let y = -Math.floor(r * squash); y <= r * squash; y++) { const half = Math.floor(Math.sqrt(Math.max(0, r * r - (y / squash) ** 2))); this.box(color, cx - half, cy + y, half * 2 + 1); }
  }

  /** Half a disc, flat side down on `y`. */
  mound(color, cx, y, r, squash = 1) { for (let j = 0; j <= r * squash; j++) { const half = Math.floor(Math.sqrt(Math.max(0, r * r - (j / squash) ** 2))); this.box(color, cx - half, y - j, half * 2 + 1); } }

  /** Rolling ground from edge to edge, down to `foot`. */
  ridge(color, base, amp, k, phase, { foot = this.h, crest = null, rough = 0 } = {}) {
    for (let x = this.left; x < this.right; x++) {
      const y = Math.round(base + Math.sin(x * k + phase) * amp + Math.sin(x * k * 2.7 + phase) * amp * 0.4 + (rough ? Math.sin(x * 1.7 + phase) * rough + Math.sin(x * 0.61 + phase * 3) * rough : 0));
      this.box(color, x, y, 1, foot - y);
      if (crest) this.box(crest, x, y);
    }
  }

  /** One peak, lit from the left. `snow`: how far down it lies, 0 to 1. */
  peak(cx, foot, tall, half, [lit, mid, dark], snow = 0, white = ['#e6e4f4', '#a9a6cc']) {
    let l = 0, r = 0, fold = 0;
    for (let i = 0; i < tall; i++) {
      const k = i / tall, y = foot - tall + i, w = half * k;
      l = l * 0.7 + (this.rnd() - 0.5) * 3 * Math.min(1, k * 4); r = r * 0.7 + (this.rnd() - 0.5) * 3 * Math.min(1, k * 4); fold += (this.rnd() - 0.42) * 1.8;
      const a = cx - w + l, b = cx + w * 1.05 + r, m = Math.max(a + 1, Math.min(b - 1, cx + fold * 0.5));
      this.box(lit, a, y, m - a, 1);
      this.box(dark, m, y, b - m, 1);
      this.dust(mid, m - w * 0.35, y, w * 0.35, 1, 0.5);
      const cap = snow * tall + Math.sin(i) * 2;
      if (i < cap) { this.box(white[0], a, y, m - a, 1); this.box(white[1], m, y, (b - m) * (i < cap * 0.6 ? 1 : 0.5), 1); }
      else if (i < cap * 1.6 && snow) for (let x = a; x < m; x += 5) if (this.rnd() < 0.55) this.box(white[0], x, y, 2, 1);
    }
  }

  /** Still water with the light lying on it. */
  water(y0, y1, [deep, mid, shine], glints = 90) {
    this.box(deep, this.left, y0, this.width, y1 - y0);
    this.box(mid, this.left, y0, this.width, 1);
    for (let i = 0; i < glints; i++) { const k = this.rnd(), y = y0 + 1 + k * (y1 - y0 - 1); this.box(this.rnd() < 0.3 ? shine : mid, this.left + this.rnd() * this.width, y, 2 + k * 9 * this.rnd(), 1); }
  }

  pane(x, y, w, h, { color = '#eaa850', frame = '#24162b', lit = true, bars = true } = {}) {
    if (frame) this.box(frame, x - 1, y - 1, w + 2, h + 2);
    this.box(lit ? color : mix(frame ?? '#24162b', '#6a5a80', 0.25), x, y, w, h);
    if (lit) this.windows.push({ x: Math.round(x), y: Math.round(y), ww: w, wh: h });
    if (bars && frame && w > 3) { this.box(frame, x + (w >> 1), y, 1, h); this.box(frame, x, y + (h >> 1), w, 1); }
  }

  /** A tower on `foot`. Colours: [edge, lit, wall, dark, trim, roof, roof's edge]. `top`: cone, needle, dome, onion, flat, spikes, snow or none. */
  tower(x, y, w, foot, [edge, lit, wall, dark, trim, roof, rim], { top = 'flat', rh = 14, slits = [], pane = '#e8b060', flag = null, size = [2, 3] } = {}) {
    this.box(wall, x, y, w, foot - y);
    this.box(lit, x, y, Math.max(2, w * 0.24), foot - y);
    this.box(edge, x, y, 1, foot - y);
    this.box(dark, x + w - Math.round(w * 0.26), y, Math.round(w * 0.26), foot - y);
    for (let i = 0; i < (foot - y) * w / 60; i++) this.box(dark, x + 2 + this.rnd() * (w - 5), y + 4 + this.rnd() * (foot - y - 5), 2, 1);
    this.box(trim, x - 1, y, w + 2, 2);
    const mid = x + w / 2;
    if (top === 'cone' || top === 'needle' || top === 'snow') for (let i = 0; i < rh; i++) {
      const half = (w / 2 + 2) * (1 - i / rh) ** (top === 'needle' ? 1.5 : 1), c = top === 'snow' && (i > rh * 0.25 || i % 3) ? ['#dfe2f4', '#a3a8cc'] : [rim, roof];
      this.box(c[1], mid - half, y - 1 - i, Math.max(1, half * 2), 1);
      this.box(c[0], mid - half, y - 1 - i, Math.max(1, half * 0.7), 1);
    } else if (top === 'dome' || top === 'onion') {
      for (let i = 0; i < rh; i++) {
        const k = i / rh, half = top === 'dome' ? (w / 2 + 1) * Math.sqrt(1 - k * k) : (w / 2 + 1.5) * Math.max(0.08, Math.cos(k * 1.5) + Math.sin(k * Math.PI) * 0.35 * (1 - k));
        this.box(roof, mid - half, y - 1 - i, Math.max(1, half * 2), 1);
        this.box(rim, mid - half * 0.7, y - 1 - i, Math.max(1, half * 0.5), 1);
      }
      this.box(rim, mid, y - rh - 4, 1, 4);
    } else if (top === 'spikes') for (let i = 0; i < w; i += 4) for (let j = 0; j < 7 + ((i * 7) % 5); j++) this.box(j % 2 ? wall : edge, x + i + (j > 4 ? 1 : 0), y - j, j > 4 ? 1 : 3, 1);
    else if (top === 'flat') for (let i = -1; i < w; i += 4) { this.box(wall, x + i, y - 3, 2, 3); this.box(edge, x + i, y - 3, 1, 3); }
    for (const [sx, sy] of slits) this.pane(x + sx, y + sy, ...size, { color: pane, frame: dark });
    if (flag) { const fy = y - (['cone', 'needle', 'snow'].includes(top) ? rh : top === 'flat' ? 2 : rh + 3) - 9; this.box(edge, mid, fy, 1, 10); this.box(flag, mid + 1, fy, 6, 2); this.box(flag, mid + 1, fy + 2, 4, 1); }
  }

  /** A roof's slope, course by course. kind: straw, slate, steep, sweep, snow, sod. `y`: its eaves. */
  slope(x, y, w, h, [dark, mid, lit], kind = 'slate') {
    for (let i = 0; i < h; i++) {
      const k = i / h, inset = kind === 'steep' ? (w / 2) * k : kind === 'sweep' ? w * 0.36 * Math.sin(k * 1.35) ** 0.75 - (i < 2 ? 3 - i : 0) : w * 0.02 + i * 0.5, row = y - i;
      const a = x + inset, n = w - inset * 2;
      if (n < 1) break;
      this.box(mid, a, row, n, 1);
      this.box(lit, a, row, 1 + n * 0.12, 1);
      this.box(dark, a + n - 1 - n * 0.1, row, 1 + n * 0.1, 1);
      if (i % 3 === 0) for (let q = a + (i % 2) * 2; q < a + n; q += kind === 'straw' ? this.int(2, 7) : 4) this.box(dark, q, row, kind === 'straw' ? this.int(1, 3) : 1, 1);
      else if (i % 3 === 1 && kind !== 'straw') this.dust(lit, a, row, n, 1, 0.12);
      if (kind === 'snow' && (i > 2 || (i > 0 && this.rnd() < 0.6))) { this.box('#cfd3ec', a, row, n, 1); this.box('#9ba0c8', a + n * 0.7, row, n * 0.3, 1); }
      if (kind === 'sod' && i > h - 3) this.box('#5f7a44', a, row, n, 1);
    }
    this.box(dark, x + (kind === 'sweep' ? -2 : 0), y + 1, w + (kind === 'sweep' ? 4 : 0), 1);
  }

  door(x, street, { h = 13, w = 7, frame = '#24162b', wood = '#4a2f38', round = false } = {}) {
    this.box(frame, x - 1, street - h - 1, w + 2, h + 1);
    this.box(wood, x, street - h, w, h);
    this.box(mix(wood, frame, 0.5), x + (w >> 1), street - h, 1, h);
    if (round) { this.box(frame, x - 1, street - h - 1, 2, 2); this.box(frame, x + w - 1, street - h - 1, 2, 2); }
    this.box('#b08a50', x + w - 2, street - (h >> 1));
  }

  /** A house: `s` is its style: { wall, beam, roof: [dark, mid, lit], kind, pane, timbers, stone, wood }. */
  house(s, x, y, w, rh, street, { floors = 1, door = 0.4, stilts = 0, smoke = 0, panes = [0.12, 0.72] } = {}) {
    const foot = street - stilts, frame = s.beam;
    if (smoke) { const cx = x + w * smoke; this.box(s.chimney ?? frame, cx, y - rh - 3, 5, rh); this.box(mix(s.chimney ?? frame, '#ffffff', 0.15), cx - 1, y - rh - 4, 7, 2); this.chimneys.push({ x: Math.round(cx + 2), y: Math.round(y - rh - 4) }); }
    for (let i = 0; stilts && i <= w; i += Math.round(w / 4)) this.box(frame, x + Math.min(i, w - 2), foot, 2, stilts);
    this.box(s.wall, x, y, w, foot - y);
    this.box(mix(s.wall, '#ffffff', 0.1), x, y, 2, foot - y);
    this.box(mix(s.wall, '#000000', 0.22), x + w - 4, y, 4, foot - y);
    if (s.stone) for (let j = y + 3, r = 0; j < foot; j += 4, r++) for (let i = x + (r % 2) * 4; i < x + w - 2; i += 8) { this.box(mix(s.wall, '#000000', 0.18), i, j, 6, 1); if (this.rnd() < 0.25) this.box(mix(s.wall, '#ffffff', 0.12), i, j - 2, 4, 1); }
    if (s.timbers) { for (let i = 0; i <= w; i += s.timbers) this.box(frame, x + Math.min(i, w - 1), y, 1, foot - y); this.box(frame, x, foot - 1, w, 1); }
    if (floors > 1) for (let f = 1; f < floors; f++) this.box(frame, x - (s.jut ?? 0), y + ((foot - y) * f) / floors, w + (s.jut ?? 0) * 2, 1);
    if (s.kind === 'gable') {
      for (let i = 0; i < rh; i++) { const q = (i * (w / 2)) / rh; this.box(s.wall, x + q, y - i, w - q * 2, 1); }
      for (let i = 0; i <= rh + 2; i++) { const q = (i * (w / 2 + 3)) / (rh + 2); this.box(s.roof[2], x - 3 + q - 1, y - i + 2, 3, 2); this.box(s.roof[0], x + w + 2 - q - 1, y - i + 2, 3, 2); }
      this.pane(x + (w >> 1) - 2, y - rh * 0.45, 4, 5, { color: s.pane, frame });
    } else if (s.kind === 'flat') {
      this.box(s.roof[2], x - 2, y - 2, w + 4, 2); this.box(s.roof[1], x - 2, y, w + 4, 1);
      for (let i = 0; i < w; i += 7) this.box(s.roof[1], x + i, y - 4, 4, 2);
      for (let i = 4; i < w - 2; i += 8) this.box(frame, x + i, y + 3, 2, 1);
    } else if (s.kind === 'dome') { this.box(s.roof[2], x - 1, y - 1, w + 2, 2); this.mound(s.roof[1], x + w / 2, y - 2, w * 0.42, 0.9); this.mound(s.roof[2], x + w * 0.4, y - 2, w * 0.24, 1.2); this.box(s.roof[2], x + w / 2, y - 2 - w * 0.42, 1, 4); }
    else this.slope(x - 3, y, w + 6, rh, s.roof, s.kind);
    const tall = (foot - y) / floors;
    for (let f = 0; f < floors; f++) for (const at of panes) {
      const px = Math.round(x + w * at), py = Math.round(y + tall * f + Math.max(3, tall * 0.25));
      if (f === floors - 1 && door && Math.abs(px + 2 - (x + w * door + 3)) < 8) continue;
      this.pane(px, py, 5, 6, { color: s.pane, frame, lit: this.rnd() < 0.86 });
    }
    if (door) this.door(Math.round(x + w * door), foot, { frame, wood: s.wood ?? '#4a2f38', round: s.round });
  }

  // ---- things that grow ----

  /** A clump of leaves: ragged at the edge, with light caught on the top left. */
  blob([dark, mid, lit], cx, cy, r, squash = 0.8) {
    const leaf = (color, a, d, n) => this.box(color, cx + Math.cos(a) * d - n / 2, cy + Math.sin(a) * d * squash, n, n > 2 ? 2 : 1);
    this.disc(dark, cx, cy + 1, r * 0.92, squash);
    for (let i = 0; i < r * 4; i++) leaf(dark, this.rnd() * 6.283, r * (0.85 + this.rnd() * 0.24), 3);
    this.disc(mid, cx - r * 0.1, cy - r * 0.12, r * 0.72, squash);
    for (let i = 0; i < r * 5; i++) leaf(mid, this.rnd() * 6.283, r * (0.55 + this.rnd() * 0.36), 3);
    for (let i = 0; i < r * 3.5; i++) leaf(dark, this.rnd() * 3 + 0.2, r * this.rnd() * 0.85, 2);
    for (let i = 0; i < r * 5; i++) leaf(lit, 3.3 + this.rnd() * 1.7, r * (0.15 + this.rnd() * 0.72), this.rnd() < 0.5 ? 3 : 2);
  }

  tree(x, foot, tall, leaves, trunk = '#2c1c26', r = tall * 0.3) {
    this.box(trunk, x - 1, foot - tall * 0.65, 3, tall * 0.65); this.box(mix(trunk, '#ffffff', 0.15), x - 1, foot - tall * 0.6, 1, tall * 0.6);
    for (const [dx, dy, k] of [[0.75, -0.55, 0.75], [-0.8, -0.58, 0.8], [0.15, -0.9, 0.8], [0, -0.68, 1]]) this.blob(leaves, x + dx * r, foot + dy * tall, r * k);
  }

  pine(x, foot, tall, [dark, lit], snow = null) {
    this.box('#241822', x, foot - 4, 2, 4);
    for (let i = 0; i < tall - 3; i++) {
      const tier = (i % 7) / 7, half = Math.max(0.5, (i / tall) * tall * 0.24 * (0.55 + tier * 0.6)), y = foot - tall + i;
      this.box(dark, x - half + 0.5, y, half * 2 + 1, 1); this.box(lit, x - half + 0.5, y, half * 0.8, 1);
      if (snow && (i % 7 > 4 || i < 5)) this.box(snow, x - half + 0.5, y, half * 1.3, 1);
    }
  }

  palm(x, foot, tall, [dark, lit], lean = 5) {
    for (let i = 0; i < tall; i++) this.box(i % 4 ? '#5e4636' : '#3f2d2a', x + lean * (i / tall) ** 2, foot - i, 2, 1);
    const tx = x + lean, ty = foot - tall;
    for (const [vx, drop] of [[-1, 0.09], [-0.8, 0.02], [1, 0.09], [0.8, 0.02], [-0.45, 0.16], [0.5, 0.16]]) for (let i = 0; i < 13; i++) { const px = tx + vx * i, py = ty - i * 0.35 * (1 - Math.abs(vx) * 0.4) + drop * i * i; this.box(vx < 0 ? lit : dark, px, py, 2, 1); if (i % 2 && i > 2) this.box(dark, px, py + 1, 1, 2); }
    this.box('#7a5230', tx - 1, ty + 1, 2, 2); this.box('#7a5230', tx + 2, ty + 2, 2, 2);
  }

  snag(x, foot, tall, color) {
    const limb = (px, py, ang, len, wide) => { for (let i = 0; i < len; i++) { px += Math.cos(ang); py += Math.sin(ang); this.box(color, px, py, wide, 1); if (i % 4 === 3) ang += (this.rnd() - 0.5) * 0.7; } if (len > 5) for (const d of [-0.7, 0.6]) limb(px, py, ang + d, len * 0.62, 1); };
    limb(x, foot, -Math.PI / 2, tall * 0.42, 2);
  }

  done(scene) { this.tex.refresh(); return scene.add.image(this.left, 0, this.key).setOrigin(0); }
}
