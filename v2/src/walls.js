// The castle walls that close off either end of the field.
import { WALL, WORLD } from './view.js';
import { paper } from './paper.js';

const TOP = 30;
const STONE = ['#3d3350', '#463a58', '#514463', '#3a2f4a'];

/** Paints the left wall: its face, seen from the field, is on the right. The other end is its mirror. */
function paint(scene, groundY) {
  const w = WALL + 12;
  const h = groundY + 4 - TOP;
  const tex = paper(scene, 'wall', w, h);
  const c = tex.getContext();
  const box = (color, x, y, bw = 1, bh = 1) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), bw, bh); };
  let seed = 23;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const face = WALL - 6;
  // courses of stone
  for (let y = 12, row = 0; y < h; y += 8, row++) {
    box('#231a30', 0, y, face, 8);
    for (let x = -(row % 2) * 7; x < face;) {
      const bw = 10 + Math.floor(rnd() * 6);
      const color = STONE[Math.floor(rnd() * STONE.length)];
      const from = Math.max(0, x);
      const to = Math.min(face, x + bw - 1);
      if (to > from) {
        box(color, from, y, to - from, 7);
        box('#675a7a', from, y, to - from, 1);       // light on the upper edge
        box('#2c2239', from, y + 6, to - from, 1);
        if (rnd() < 0.3) box('#2c2239', from + 2 + rnd() * 6, y + 2 + rnd() * 3, 2, 1);
      }
      x += bw;
    }
  }
  // battlements, on a lip that juts out
  box('#231a30', 0, 10, face + 4, 5);
  box('#5b4d6e', 0, 9, face + 4, 2);
  for (let x = -3; x < face + 2; x += 12) { box('#463a58', x, 0, 8, 10); box('#675a7a', x, 0, 8, 1); box('#2c2239', x + 7, 1, 1, 9); }
  // an arrow slit, and a buttress to lean on
  box('#150f20', 14, 44, 3, 13); box('#150f20', 12, 49, 7, 3);
  for (let y = 58; y < h; y++) {
    const out = Math.min(7, Math.floor((y - 58) / 9) + 1);
    box((y - 58) % 8 === 7 ? '#231a30' : '#4b3f5e', face, y, out, 1);
    box('#6a5d7e', face + out - 1, y, 1, 1);
  }
  // ivy, and fallen stones at the foot
  for (let i = 0; i < 60; i++) { const y = 14 + rnd() * 62; box(rnd() < 0.5 ? '#33502f' : '#3f6338', 24 + Math.sin(y / 7) * 5 + rnd() * 7, y, 2, 1); }
  for (const [x, r] of [[face + 3, 5], [face + 9, 3], [face - 6, 4]]) for (let y = -r; y <= 0; y++) {
    const half = Math.floor(Math.sqrt(r * r - y * y) * 1.2);
    box('#4b3f5e', x - half, h - 5 + y, half * 2 + 1, 1);
    if (y === -r) box('#6a5d7e', x - half, h - 5 + y, half * 2 + 1, 1);
  }
  tex.refresh();
}

/** Is this spot on the field behind one of the walls? */
export const walled = (x) => x < WORLD.left + WALL - 4 || x > WORLD.right - WALL + 4;

/** Adds both walls, and says where a torch would hang on each. */
export function buildWalls(scene, groundY, tint = 0xffffff) {
  paint(scene, groundY);
  scene.add.image(WORLD.left, TOP, 'wall').setOrigin(0).setTint(tint);
  scene.add.image(WORLD.right, TOP, 'wall').setOrigin(1, 0).setFlipX(true).setTint(tint);
  return [WORLD.left + WALL - 13, WORLD.right - WALL + 13].map((x) => ({ x, y: 104 }));
}
