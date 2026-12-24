// Dusk sky, moon, and a far-off castle, painted in chunky pixels.

import { MOON } from './sky.js';

export function paintBackdrop(scene, w, groundY) {
  const tex = scene.textures.createCanvas('backdrop', w, groundY + 4); // sky and moon
  const land = scene.textures.createCanvas('hills', w, groundY + 4);   // in front of the clouds
  let c = tex.getContext();
  const box = (color, x, y, bw, bh) => { c.fillStyle = color; c.fillRect(x, y, bw, bh); };

  const bands = ['#0d0b1e', '#14102a', '#1e1536', '#2b1b42', '#3a214c', '#4c2852', '#5c2f55', '#6a3656'];
  const bandH = Math.ceil((groundY + 4) / bands.length);
  bands.forEach((color, i) => {
    box(color, 0, i * bandH, w, bandH);
    if (i > 0) for (let x = i % 2; x < w; x += 2) box(color, x, i * bandH - 1, 1, 1); // dithered edge
  });

  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 45; i++) box(rnd() < 0.3 ? '#c9b8e0' : '#5d4a7a', Math.floor(rnd() * w), Math.floor(rnd() * 70), 1, 1);

  const disc = (color, cx, cy, r) => {
    for (let y = -r; y <= r; y++) {
      const half = Math.floor(Math.sqrt(r * r - y * y));
      box(color, cx - half, cy + y, half * 2 + 1, 1);
    }
  };
  disc('#e8c9a0', MOON.x, MOON.y, MOON.r);
  disc('#d4ab86', MOON.x - 4, MOON.y - 4, 3);
  disc('#d4ab86', MOON.x + 5, MOON.y + 4, 2);

  c = land.getContext();
  const ridge = (color, base, amp, k, phase) => {
    for (let x = 0; x < w; x++) {
      const y = Math.round(base + Math.sin(x * k + phase) * amp + Math.sin(x * k * 2.7 + phase) * amp * 0.4);
      box(color, x, y, 1, groundY + 4 - y);
    }
  };
  ridge('#3a2242', 108, 7, 0.022, 1);
  // castle on the ridge
  const wall = '#291834';
  box(wall, 232, 92, 44, 40);
  for (const [x, y, tw] of [[228, 80, 9], [248, 72, 11], [271, 82, 9]]) {
    box(wall, x, y, tw, 50);
    for (let i = 0; i < tw; i += 2) box(wall, x + i, y - 2, 1, 2);
    box('#e8b060', x + (tw >> 1), y + 7, 1, 2);
  }
  for (let x = 232; x < 276; x += 3) box(wall, x, 90, 2, 2);
  ridge('#44283f', 124, 4, 0.035, 4);
  tex.refresh();
  land.refresh();
}
