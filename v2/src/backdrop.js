// Dusk sky, moon, and the keep on its hill, painted in chunky pixels.

import { MOON } from './sky.js';
import { span } from './view.js';
import { paper } from './paper.js';

/** A canvas for one plane, painted in that plane's own coordinates. */
function sheet(scene, key, plane, h) {
  const [left, width] = span(plane);
  const tex = paper(scene, key, width, h);
  const c = tex.getContext();
  c.translate(-left, 0);
  const box = (color, x, y, bw = 1, bh = 1) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), bw, bh); };
  return { tex, box, left, right: left + width, width };
}

const place = (scene, key, plane) => scene.add.image(span(plane)[0], 0, key).setOrigin(0);

export function paintSky(scene, groundY) {
  const { tex, box, left, right, width } = sheet(scene, 'backdrop', 'sky', groundY + 4);
  const bands = ['#0d0b1e', '#14102a', '#1e1536', '#2b1b42', '#3a214c', '#4c2852', '#5c2f55', '#6a3656'];
  const bandH = Math.ceil((groundY + 4) / bands.length);
  bands.forEach((color, i) => {
    box(color, left, i * bandH, width, bandH);
    if (i > 0) for (let x = left + (i % 2); x < right; x += 2) box(color, x, i * bandH - 1); // dithered edge
  });

  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 52; i++) box(rnd() < 0.3 ? '#c9b8e0' : '#5d4a7a', left + Math.floor(rnd() * width), Math.floor(rnd() * 70));

  const disc = (color, cx, cy, r) => {
    for (let y = -r; y <= r; y++) {
      const half = Math.floor(Math.sqrt(r * r - y * y));
      box(color, cx - half, cy + y, half * 2 + 1);
    }
  };
  disc('#e8c9a0', MOON.x, MOON.y, MOON.r);
  disc('#d4ab86', MOON.x - 4, MOON.y - 4, 3);
  disc('#d4ab86', MOON.x + 5, MOON.y + 4, 2);
  tex.refresh();
  place(scene, 'backdrop', 'sky');
}

const KEEP = { dark: '#1f132a', wall: '#291834', lit: '#38243f', edge: '#4a3450', roof: '#241630', trim: '#45304c' };

/** Hills and the keep, in front of the clouds. Returns the keep's lit windows. */
export function paintHills(scene, groundY) {
  const { tex, box, left, right } = sheet(scene, 'hills', 'far', groundY + 4);
  const ridge = (color, base, amp, k, phase) => {
    for (let x = left; x < right; x++) {
      const y = Math.round(base + Math.sin(x * k + phase) * amp + Math.sin(x * k * 2.7 + phase) * amp * 0.4);
      box(color, x, y, 1, groundY + 4 - y);
    }
  };
  ridge('#3a2242', 108, 7, 0.022, 1);

  const windows = [];
  const base = 128;
  /** A round tower or square block, lit from the moon's side. */
  const tower = (x, y, w, { roof = 0, slits = [] } = {}) => {
    box(KEEP.wall, x, y, w, base - y);
    box(KEEP.lit, x, y, Math.max(2, Math.round(w * 0.22)), base - y);
    box(KEEP.edge, x, y, 1, base - y);
    box(KEEP.dark, x + w - Math.round(w * 0.25), y, Math.round(w * 0.25), base - y);
    for (let i = 0; i < w * 0.5; i++) box(KEEP.dark, x + 2 + ((i * 7) % (w - 4)), y + 6 + ((i * 13) % 34), 2); // worn stone
    box(KEEP.trim, x - 1, y, w + 2, 2);
    if (roof) {
      for (let i = 0; i < roof; i++) {
        const half = (w / 2 + 2) * (1 - i / roof);
        box(KEEP.roof, x + w / 2 - half, y - 1 - i, Math.max(1, Math.round(half * 2)));
        box(KEEP.edge, x + w / 2 - half, y - 1 - i);
      }
    } else for (let i = -1; i < w; i += 4) { box(KEEP.wall, x + i, y - 3, 2, 3); box(KEEP.edge, x + i, y - 3, 1, 3); }
    for (const [sx, sy] of slits) windows.push({ x: x + sx, y: y + sy, ww: 2, wh: 3 });
  };
  const flag = (x, y) => { box(KEEP.edge, x, y - 9, 1, 9); box('#7a2f3c', x + 1, y - 9, 5, 2); box('#7a2f3c', x + 1, y - 7, 3, 1); };

  // Back to front: far towers, the great keep, then the curtain wall before them.
  tower(199, 66, 15, { roof: 16, slits: [[7, 9]] });
  tower(258, 62, 16, { roof: 18, slits: [[7, 10], [7, 24]] });
  flag(266, 43);
  tower(212, 52, 48, { slits: [[10, 12], [22, 12], [34, 12], [16, 28], [29, 28]] });
  tower(228, 41, 15, { slits: [[7, 5]] });
  flag(235, 38);
  tower(176, 86, 122);
  tower(170, 74, 15, { slits: [[7, 10]] });
  tower(289, 78, 15, { roof: 13, slits: [[6, 9]] });
  box(KEEP.dark, 227, 104, 17, 24); box(KEEP.trim, 226, 103, 19, 1); // the gate
  for (let x = 229; x < 243; x += 3) box(KEEP.trim, x, 104, 1, 24);
  for (const { x, y, ww, wh } of windows) { box(KEEP.dark, x - 1, y - 1, ww + 2, wh + 2); box('#e8b060', x, y, ww, wh); }

  ridge('#44283f', 126, 4, 0.035, 4);
  tex.refresh();
  place(scene, 'hills', 'far');
  return windows;
}
