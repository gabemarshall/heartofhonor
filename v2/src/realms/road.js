// The King's road, out in the country between two realms, where things happen on the way. Nobody fights a duel here and nobody can choose it, so it is
// not one of the realms: see realms.js for what the parts of it are.
const STREET = 137, FOOT = 154;

export const ROAD = {
  clouds: ['#2c2748', '#4a3a5e', '#7c5468', '#b87c70'],
  name: "The King's Road", arena: 'Between two realms', land: 'Country', air: 'motes', wall: 0xc8b8a8, track: ['#c09a68', '#9c7850', '#755638', '#543c2a', '#7f9a4a'],
  rail: ['#6a5040', '#3c2c2a', '#7c6048'], moon: ['#f8ecd0', '#d8c4a8'], dusk: [0.82, 0.76, 0.8],
  sky(b) { b.bands(['#10142e', '#1b1e40', '#2c2a54', '#453a64', '#6a4c70', '#965f74', '#c47c70', '#e8a470']); b.stars(40, 60, '#f0e4e8', '#6a5f8a'); },
  far(b) {
    b.ridge('#5c4a68', 100, 6, 0.03, 0.4, { crest: '#7c6078' });
    // Crown Keep, a long way off: this is where it is all going
    for (const [x, y, w] of [[232, 74, 5], [240, 64, 6], [249, 70, 5]]) { b.box('#4a3c5c', x, y, w, 30); for (let i = 0; i < 8; i++) b.box('#4a3c5c', x + i * w / 16, y - i, w - i * w / 8, 1); b.pane(x + 2, y + 8, 1, 2, { color: '#ffd080', frame: null }); }
    b.box('#4a3c5c', 228, 84, 30, 18);
    b.ridge('#46465c', 108, 5, 0.041, 2, { crest: '#5f5c6c' });
    // fields, with a hedge round each
    for (let y = 112; y < 140; y++) for (let x = b.left; x < b.right; x++) {
      const row = (y - 112) / 28, u = (x - 160) / (0.5 + row * 1.6), plot = Math.floor(u / 26 + 40) + Math.floor(row * 3) * 7;
      const c = ['#4c5a48', '#6e6a48', '#5a5f42', '#7e7048', '#465446'][((plot * 13) % 5 + 5) % 5];
      if (y > 113 + Math.sin(x * 0.024 + 1) * 4) b.box((x + y * 2) % 5 || plot % 2 ? c : '#8a7c50', x, y);
    }
    for (let i = 0; i < 34; i++) b.blob(['#28323a', '#364438', '#4c5a42'], b.left + b.rnd() * b.width, 114 + b.rnd() * 14, 2 + b.int(0, 2), 0.7);
    // the road itself, climbing away
    for (let y = 108; y < 140; y++) { const k = (y - 108) / 32, x = 214 - k * 60 + Math.sin(k * 5) * 16, w = 2 + k * k * 24; b.box('#a88460', x - w / 2, y, w, 1); b.box('#c4a078', x - w / 2, y, Math.max(1, w * 0.3), 1); }
    // a windmill, with a light on
    b.box('#54465a', 66, 92, 12, 24); b.box('#6e5c68', 66, 92, 3, 24); b.mound('#3a3048', 72, 92, 7, 0.8); b.pane(71, 101, 3, 4, { color: '#ffc870', frame: '#2c2438' });
    for (const [vx, vy] of [[0.86, -0.5], [0.5, 0.86], [-0.86, 0.5], [-0.5, -0.86]]) for (let i = 2; i < 19; i++) { b.box('#8a7478', 72 + vx * i, 90 + vy * i); if (i > 5) b.dust('#a89090', 72 + vx * i - vy * 2, 90 + vy * i + vx * 2, 2, 2, 0.6); }
    for (const [x, y] of [[-30, 118], [20, 122], [330, 118], [380, 124]]) { b.box('#5a4a56', x, y, 11, 6); for (let i = 0; i < 5; i++) b.box('#3c3044', x - 1 + i, y - 1 - i, 13 - i * 2, 1); b.pane(x + 3, y + 2, 2, 2, { color: '#ffc870', frame: null }); }
  },
  town(b) {
    // standing corn, a hedge, and what has been left at the side of the road
    for (let x = b.left; x < b.right; x++) {
      const deep = Math.sin(x / 47) + Math.sin(x / 19 + 2) * 0.5;
      if (deep > 0.1) { const h = 12 + b.int(0, 4); b.box(['#8a6c38', '#a8854a', '#6e5430'][b.int(0, 2)], x, STREET - h, 1, h); b.box('#d0ac62', x, STREET - h, 1, 2); }
    }
    for (let x = b.left; x < b.right; x += 7) if (Math.sin(x / 47) + Math.sin((x) / 19 + 2) * 0.5 <= 0.2) b.blob(['#1e2a26', '#2c3e2e', '#42583a'], x, STREET - 5 - b.int(0, 3), 6 + b.int(0, 3), 0.8);
    for (const [x, t] of [[-190, 66], [-108, 78], [-30, 62], [44, 84], [330, 74], [414, 64], [498, 82]]) b.tree(x, STREET, t, ['#1c2828', '#2c4034', '#48603e'], '#2a2024', t * 0.27);
    for (const [x, r] of [[-62, 11], [98, 12], [112, 9], [268, 12], [372, 10], [458, 12]]) { // hay
      b.mound('#6e5430', x, STREET, r, 1.25); b.mound('#94743e', x - 1, STREET, r * 0.8, 1.3); b.mound('#c09a54', x - r * 0.28, STREET - 1, r * 0.45, 1.6);
      for (let i = 0; i < r * 2; i++) b.box('#d8b468', x - r * 0.7 + b.rnd() * r * 1.2, STREET - b.rnd() * r, 2, 1);
    }
    // a signpost where the ways part, and a milestone with a crown on it
    b.box('#3a2a28', 208, 104, 3, 33); b.box('#6a5040', 208, 104, 1, 33);
    b.box('#7c6048', 196, 107, 15, 5); b.box('#7c6048', 194, 109, 2, 1); b.box('#3a2a28', 199, 109, 9, 1); b.box('#8a6c50', 209, 115, 16, 5); b.box('#8a6c50', 225, 117, 2, 1); b.box('#3a2a28', 212, 117, 10, 1);
    b.box('#5f5c68', 156, 127, 9, 10); b.box('#7c7884', 156, 127, 2, 10); b.mound('#6c6874', 160, 127, 4, 0.7); b.box('#c8923a', 158, 131, 5, 2); for (const x of [158, 160, 162]) b.box('#c8923a', x, 130);
    b.box('#3c3a30', b.left, STREET, b.width, FOOT - STREET); b.box('#5a6040', b.left, STREET, b.width, 2);
    for (let i = 0; i < 520; i++) b.box(['#4c5438', '#5f6a40', '#2e2e28', '#6e6444'][b.int(0, 3)], b.left + b.rnd() * b.width, STREET + 1 + b.rnd() * 14, 1 + b.int(0, 2), 1);
    for (let i = 0; i < 70; i++) { const x = b.left + b.rnd() * b.width, y = STREET + 2 + b.rnd() * 10; b.box(['#d8c8a0', '#c88a8a', '#a89ac8'][b.int(0, 2)], x, y); b.box('#55603a', x, y + 1, 1, 2); }
  },
};

/** Packed earth, worn into ruts, for the frames `ground` has: tufts and stones that go behind, and the road. */
export function paintTrack(c, [light, mid, dark, deep, green]) {
  const box = (color, x, y, w = 1, h = 1) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  let s = 9;
  const rnd = (n) => Math.floor((s = (s * 16807) % 2147483647) / 2147483647 * n);
  for (const [x, h] of [[1, 2], [2, 4], [3, 3], [14, 2], [15, 3], [27, 2]]) box(green, 32 + x, 32 - h, 1, h);
  box(mid, 39, 31, 3); box(light, 40, 30, 1); box(dark, 53, 31, 2);
  box(mid, 64, 0, 32, 32);
  box(light, 64, 0, 32, 2);
  for (const [y, h, color] of [[5, 2, dark], [7, 1, deep], [8, 1, light], [15, 3, dark], [18, 1, deep], [19, 1, light], [25, 7, dark]]) for (let x = 0; x < 32; x++) box(color, 64 + x, y + Math.round(Math.sin(x / 32 * Math.PI * 2) * 0.7), 1, h);
  for (let i = 0; i < 46; i++) box([dark, light, deep][rnd(3)], 64 + rnd(31), 2 + rnd(29), 1 + rnd(2));
  for (const [x, y, w] of [[5, 11, 3], [21, 22, 4], [26, 3, 2]]) { box('#a89a90', 64 + x, y, w, 2); box('#cabcae', 64 + x, y, w - 1, 1); box(deep, 64 + x, y + 2, w, 1); }
}
