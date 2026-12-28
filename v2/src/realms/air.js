// What drifts through the air of each realm. Only to look at.
import { VIEW } from '../view.js';

// how many, colours, pixels a tick across and down, how much they wander, and `glow` for things that give their own light
const KINDS = {
  embers: { n: 46, dye: [0xff7a2c, 0xffc050, 0xe04420], vx: [0.1, 0.4], vy: [-0.7, -0.25], sway: 5, glow: true },
  fireflies: { n: 24, dye: [0xe8ff8a, 0xc8f070], vx: [-0.08, 0.08], vy: [-0.05, 0.05], sway: 12, glow: true, blink: true, low: 70 },
  wisps: { n: 20, dye: [0x6affa8, 0xb8ffd8], vx: [-0.12, 0.05], vy: [-0.16, -0.03], sway: 14, glow: true, blink: true, low: 78 },
  leaves: { n: 32, dye: [0xe07a34, 0xf0b448, 0xc04a28], vx: [-0.75, -0.3], vy: [0.25, 0.55], sway: 9, wide: true },
  petals: { n: 46, dye: [0xffc8dc, 0xf898bc, 0xfff0f4], vx: [-0.7, -0.25], vy: [0.2, 0.45], sway: 10, wide: true },
  sand: { n: 50, dye: [0xf0d090, 0xc89858], vx: [-2.2, -1], vy: [-0.03, 0.06], sway: 2, low: 96, wide: true },
  flurry: { n: 50, dye: [0xffffff, 0xd4e0f8], vx: [-0.6, -0.2], vy: [0.2, 0.5], sway: 6 },
  spray: { n: 22, dye: [0xe8fff8, 0xa8dcd4], vx: [-0.5, -0.2], vy: [-0.08, 0.1], sway: 5, low: 90 },
  dust: { n: 26, dye: [0xc89870, 0x8a6a58], vx: [-0.4, -0.1], vy: [-0.06, 0.1], sway: 6, low: 60 },
  seeds: { n: 15, dye: [0xffffff, 0xf4f0dc], vx: [-0.32, -0.1], vy: [-0.05, 0.07], sway: 9, low: 40 }, // off the thistles
  motes: { n: 26, dye: [0xffe8b0, 0xe8d0a0], vx: [-0.08, 0.08], vy: [-0.1, 0.05], sway: 8, blink: true, glow: true },
};
const among = ([a, b]) => a + Math.random() * (b - a), wrap = (x, n) => ((x % n) + n) % n;

export class Air {
  constructor(scene, kind) {
    Object.assign(this, { k: KINDS[kind], clock: 0, scroll: 0 });
    const top = this.k.low ?? 0;
    this.bits = Array.from({ length: this.k.n }, () => ({
      x: Math.random() * VIEW, y: top + Math.random() * (150 - top), vx: among(this.k.vx), vy: among(this.k.vy), at: Math.random() * 99, near: 0.6 + Math.random() * 0.5,
      img: scene.add.image(0, 0, 'px').setOrigin(0).setScrollFactor(0).setTint(this.k.dye[Math.floor(Math.random() * this.k.dye.length)]),
    }));
    this.top = top;
  }

  destroy() { this.bits.forEach((b) => b.img.destroy()); }

  draw(ticks, scroll) {
    const { k, top } = this, moved = scroll - this.scroll;
    this.scroll = scroll;
    this.clock += ticks;
    for (const b of this.bits) {
      b.x = wrap(b.x + b.vx * ticks - moved * b.near, VIEW);
      b.y = top + wrap(b.y + b.vy * ticks - top, 152 - top);
      const w = Math.sin(this.clock / 38 + b.at);
      b.img.setPosition(Math.round(wrap(b.x + w * k.sway, VIEW)), Math.round(b.y + Math.cos(this.clock / 51 + b.at) * 3));
      b.img.setAlpha(k.blink ? Math.max(0, Math.sin(this.clock / 29 + b.at * 3)) * 0.95 : 0.85);
      if (k.wide) b.img.setScale(w > 0 ? 2 : 1, 1);
    }
  }
}
