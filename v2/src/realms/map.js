// The map of the realms: an island, with a castle for every knight, the road between them, and the King in the middle.
import { REALMS } from './realms.js';
import { ORDER } from './list.js';
import { mix } from './brush.js';
import { KING, LIVERIES, wearer } from '../livery.js';
import { paper } from '../paper.js';

export const PLACES = { green: [62, 46], blue: [50, 92], orange: [94, 130], gold: [160, 138], teal: [228, 142], pink: [274, 106], red: [272, 60], rust: [214, 34], silver: [142, 28], black: [104, 82], violet: [220, 92], king: [164, 82] };
const LAND = { green: '#3f6a3c', blue: '#4a7a6c', orange: '#a0702c', gold: '#cfa45c', teal: '#d9cc98', pink: '#b88496', red: '#5a3430', rust: '#7c5a48', silver: '#c4d0e4', black: '#444a4c', violet: '#77689a', king: '#8a9a58' };
const NAMES = { king: 'Crown Keep' };
const W = 320, H = 180;

const lattice = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
// The same at whole numbers, which `noise` asks for over and over.
const known = new Float64Array(256 * 256).fill(-1);
const corner = (i, j) => { const at = j * 256 + i; return known[at] < 0 ? (known[at] = lattice(i, j)) : known[at]; };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (corner(i, j) * (1 - a) + corner(i + 1, j) * a) * (1 - b) + (corner(i, j + 1) * (1 - a) + corner(i + 1, j + 1) * a) * b; };
const rough = (x, y) => noise(x / 26, y / 26) * 0.6 + noise(x / 11, y / 11) * 0.28 + noise(x / 5, y / 5) * 0.12;

export function paintMap(scene) {
  const tex = paper(scene, 'map', W, H), c = tex.getContext();
  const box = (color, x, y, w = 1, h = 1) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), w, h); };
  const shore = (x, y) => Math.hypot((x - 164) / 146, (y - 88) / 80) ** 1.6 + (rough(x + 40, y + 9) - 0.5) * 0.85;
  const holds = Object.entries(PLACES);
  const whose = (x, y) => { const wx = x + (rough(x, y + 200) - 0.5) * 34, wy = y + (rough(x + 300, y) - 0.5) * 34; let best = null, near = 1e9; for (const [k, [px, py]] of holds) { const d = Math.hypot(wx - px, (wy - py - 4) * 1.25) - (k === 'king' ? 4 : 0); if (d < near) { near = d; best = k; } } return best; };
  const land = [], shade = {}; // each land's colours: at the shore, high, low, and plain
  for (const [k, base] of Object.entries(LAND)) shade[k] = [mix(base, '#e8d8a4', 0.6), mix(base, '#ffffff', 0.1), mix(base, '#000000', 0.12), base];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const s = shore(x, y), i = y * W + x;
    if (s > 1) { land[i] = null; box(s < 1.05 ? '#8fc0bc' : s < 1.13 ? '#3f7f94' : s < 1.24 && (x + y) % 2 ? '#2c6480' : '#1f4a6c', x, y); continue; }
    const k = land[i] = whose(x, y), n = rough(x * 2, y * 2);
    box(shade[k][s > 0.955 ? 0 : n > 0.6 ? 1 : n < 0.42 ? 2 : 3], x, y);
  }
  const at = (x, y) => land[Math.round(y) * W + Math.round(x)];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const k = at(x, y); if (k && ((at(x + 1, y) && at(x + 1, y) !== k) || (at(x, y + 1) && at(x, y + 1) !== k)) && (x + y) % 3) box(mix(LAND[k], '#1c1420', 0.55), x, y); if (k && !at(x, y + 1)) box('#5a4838', x, y + 1); }
  for (let i = 0; i < 70; i++) { const x = lattice(i, 3) * W, y = lattice(i, 7) * H; if (shore(x, y) > 1.28 && shore(x + 6, y) > 1.28) { box('#4f8ca8', x, y, 3); box('#4f8ca8', x + 3, y - 1, 2); box('#4f8ca8', x + 5, y, 2); } }

  // the road
  const road = ORDER.map((k) => PLACES[k]);
  const pave = [];
  road.slice(1).forEach(([bx, by], i) => { const [ax, ay] = road[i], n = Math.hypot(bx - ax, by - ay), bend = (i % 2 ? 1 : -1) * n * 0.12; for (let t = 9; t < n - 8; t += 1) { const k = t / n, q = Math.sin(k * Math.PI) * bend; pave.push([ax + (bx - ax) * k - ((by - ay) / n) * q, ay + 4 + (by - ay) * k + ((bx - ax) / n) * q, t]); } });
  const busy = (x, y, r = 8) => Object.values(PLACES).some(([px, py]) => Math.abs(x - px) < 13 && y > py - 16 && y < py + 12) || Object.entries(PLACES).some(([k, [px, py]]) => Math.abs(x - px) < (NAMES[k] ?? REALMS[k].name).length * 3 + 3 && y > py + 5 && y < py + 17) || pave.some(([px, py]) => Math.abs(px - x) < r * 0.55 && Math.abs(py - y + 2) < r * 0.55);

  const dot = {
    green(x, y) { box('#1e3a24', x, y, 1, 2); for (const [w, d] of [[1, 6], [3, 5], [3, 4], [5, 3], [5, 2], [7, 1]]) box(d % 2 ? '#2c5a30' : '#4a7e3e', x - (w >> 1), y - d, w); },
    blue(x, y) { box('#2f6a94', x - 5, y - 1, 11, 3); box('#2f6a94', x - 3, y - 2, 7, 5); box('#8ec4dc', x - 2, y - 1, 4); box('#8ec4dc', x + 1, y + 1, 3); },
    orange(x, y, n) { if (n % 3) { box('#4a2c20', x, y, 1, 2); box('#c0602a', x - 2, y - 4, 5, 4); box('#e89040', x - 1, y - 5, 3, 2); } else for (let i = 0; i < 4; i++) box(i % 2 ? '#d8a848' : '#b07c30', x - 4, y - i, 9); },
    gold(x, y, n) { if (n % 4) { box('#e8c47c', x - 5, y, 6); box('#e8c47c', x - 3, y - 1, 3); box('#a87c40', x + 1, y, 5); box('#a87c40', x, y - 1, 3); } else for (let i = 0; i < 7; i++) { box('#e8c47c', x - i, y - 6 + i, i + 1); box('#94683c', x + 1, y - 6 + i, i + 1); } },
    teal(x, y, n) { if (n % 2) { box('#5a4636', x, y - 5, 1, 6); box('#2f7a5c', x - 3, y - 6, 7); box('#2f7a5c', x - 4, y - 5, 2); box('#2f7a5c', x + 3, y - 5, 2); box('#5aa878', x - 1, y - 7, 3); } else { box('#e8d8a4', x - 4, y, 8, 2); } },
    pink(x, y, n) { if (n % 3) { box('#5a3444', x, y, 1, 2); box('#d87ca4', x - 2, y - 4, 5, 4); box('#f8bcd4', x - 2, y - 5, 3, 2); } else { box('#e4d0d4', x - 5, y - 3, 11, 1); box('#a48ca4', x - 5, y - 2, 11, 5); box('#7a6484', x - 1, y - 1, 1, 4); box('#7a6484', x + 3, y - 2, 1, 4); } },
    red(x, y, n) { for (let i = 0; i < 9; i++) { box('#7a443c', x - i * 0.8, y - 8 + i, Math.ceil(i * 0.8) + 1); box('#33181e', x + 1, y - 8 + i, Math.ceil(i * 0.8) + 1); } if (n % 2) { box('#ff8a30', x - 1, y - 8, 3, 2); box('#ff5a20', x, y - 6, 1, 4); box('#ff5a20', x + 1, y - 3, 1, 3); } },
    rust(x, y) { for (let i = 0; i < 11; i++) { box(i < 3 ? '#f4ecec' : '#b08468', x - i * 0.7, y - 10 + i, Math.ceil(i * 0.7) + 1); box(i < 3 ? '#b8a8b4' : '#523c3c', x + 1, y - 10 + i, Math.ceil(i * 0.7) + 1); } },
    silver(x, y, n) { if (n % 3) { box('#2c4a58', x - 1, y - 2, 3, 2); box('#2c4a58', x, y - 5, 1, 5); box('#ffffff', x - 1, y - 4, 3); box('#ffffff', x - 2, y - 2, 5); } else for (let i = 0; i < 9; i++) { box('#ffffff', x - i * 0.7, y - 8 + i, Math.ceil(i * 0.7) + 1); box('#8498c0', x + 1, y - 8 + i, Math.ceil(i * 0.7) + 1); } },
    black(x, y, n) { if (n % 2) { box('#17181e', x, y - 6, 1, 8); box('#17181e', x - 2, y - 6, 1, 2); box('#17181e', x - 1, y - 4); box('#17181e', x + 2, y - 7, 1, 3); box('#17181e', x + 1, y - 4); } else { box('#8a909a', x - 1, y - 2, 3, 4); box('#8a909a', x, y - 3); } },
    violet(x, y) { box('#c8b8dc', x - 3, y - 3, 6, 4); box('#8a78a8', x + 1, y - 3, 2, 4); box('#5a2f96', x - 4, y - 4, 8); box('#5a2f96', x - 3, y - 5, 6); box('#8a50cc', x - 2, y - 6, 3); box('#ffe09a', x - 1, y - 1, 1, 2); },
    king(x, y, n) { if (n % 2) { box('#4a6a34', x - 2, y - 3, 5, 4); box('#6a8a44', x - 1, y - 4, 3, 2); } else { box('#d8c070', x - 4, y - 1, 8, 3); box('#b89c50', x - 4, y, 8); } },
  };
  const spots = [];
  for (let i = 0; i < 2600; i++) { const x = 6 + lattice(i, 1.5) * (W - 12), y = 8 + lattice(i, 9.5) * (H - 14), k = at(x, y); if (!k || busy(x, y) || !at(x - 6, y) || !at(x + 6, y) || !at(x, y + 3) || at(x - 4, y) !== k || at(x + 4, y) !== k || spots.some(([a, b]) => Math.abs(a - x) < 9 && Math.abs(b - y) < 6)) continue; spots.push([Math.round(x), Math.round(y), k]); }
  spots.sort((a, b) => a[1] - b[1]).forEach(([x, y, k], i) => dot[k](x, y, i));

  pave.forEach(([x, y, t]) => { if (t % 5 < 3) { box('#2a1c1c', x, y + 1, 2, 1); box('#f4e4b8', x, y, 2, 1); } });
  for (const [k, [x, y]] of Object.entries(PLACES)) { // a castle in the colours of whoever holds it
    const color = `#${tint(k).toString(16).padStart(6, '0')}`, dark = mix(color, '#1a1020', 0.45), big = k === 'king', o = '#1c1420', stone = big ? '#f4dca0' : '#dcd4dc', dim = big ? '#b88c40' : '#9a90a4';
    const tower = (tx, top, w, foot, roof) => { box(o, tx - 1, top - 1, w + 2, foot - top + 2); box(stone, tx, top, w, foot - top); box(dim, tx + w - 1, top, 1, foot - top); for (let i = 0; i < roof; i++) { const n = Math.max(1, w + 2 - Math.floor(i * (w + 2) / roof)); box(o, tx - 2 + (w + 2 - n) / 2, top - 1 - i, n + 2); } for (let i = 0; i < roof; i++) { const n = Math.max(1, w + 2 - Math.floor(i * (w + 2) / roof)); box(color, tx - 1 + (w + 2 - n) / 2, top - 1 - i, n); box(dark, tx - 1 + (w + 2 - n) / 2 + n - 1, top - 1 - i, 1); } };
    if (big) { tower(x - 11, y - 5, 5, y + 5, 6); tower(x + 6, y - 5, 5, y + 5, 6); }
    tower(x - 7, y - 3, 4, y + 5, 5); tower(x + 3, y - 3, 4, y + 5, 5); box(o, x - 4, y - 2, 8, 8); box(stone, x - 3, y - 1, 6, 6); tower(x - 2, y - 8, 4, y + 1, big ? 8 : 6); box(o, x - 1, y + 2, 2, 3); box(big ? '#fff0a0' : '#ffd070', x, y - 5, 1, 2);
    if (big) for (const [dx, h] of [[-3, 2], [0, 3], [3, 2]]) box(o, x + dx - (dx > 0 ? 1 : 0) - 1, y - 18 - h, 3, h + 2), box(o, x - 4, y - 18, 8, 3);
    if (big) for (const [dx, h] of [[-3, 2], [0, 3], [3, 2]]) box('#ffe060', x + dx - (dx > 0 ? 1 : 0), y - 17 - h, 1, h + 1), box('#ffe060', x - 3, y - 17, 6, 2);
  }
  // a compass, and a ship on her way there
  const cx = 296, cy = 158; for (let i = 0; i < 9; i++) { box('#e8d8a4', cx, cy - i); box('#e8d8a4', cx, cy + i); if (i < 7) { box('#e8d8a4', cx - i, cy); box('#e8d8a4', cx + i, cy); } if (i < 4) for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) box('#b89c6c', cx + a * i, cy + b * i); } box('#ff5050', cx - 1, cy - 9, 3, 2); box('#ff5050', cx, cy - 11, 1, 2);
  box('#4a2c28', 16, 158, 20, 2); box('#4a2c28', 18, 160, 16, 2); box('#7a4a38', 16, 158, 20, 1); box('#4a2c28', 34, 155, 4, 3); for (const [x, h] of [[21, 13], [29, 11]]) { box('#33201f', x, 158 - h - 2, 1, h + 2); for (let i = 0; i < h - 2; i++) box(i % 4 === 1 ? '#c83848' : '#f0e8d0', x - 3 + Math.round(Math.sin(i / h * 3) * 2), 157 - h + i, 7, 1); } box('#8fc0bc', 13, 162, 26); box('#4f8ca8', 8, 164, 12);
  tex.refresh();
}

const place = (k) => (k === 'king' ? KING : LIVERIES.findIndex((l) => l.key === k));
export const tint = (k) => wearer(place(k)).tint;

const FLAG = ['##.....', '#####..', '#######', '#####..', '##.....', '#......', '#......', '#......', '#......'];
const PIN = ['#...', '###.', '#...', '#...'];
const PANEL = { w: 150, h: 52 };
/** Where the panel goes, by its top and its middle, so as not to hide the castle at [px, py] or the flag over it. `floor`: how far down can be seen, which on a phone is not
 *  all the way. It may cover the castle's name, which is written on it. */
export function panelAt([px, py], tall = PANEL.h, floor = H - 3) {
  const y = py > 95 ? 6 : Math.min(108, floor - tall), beside = PANEL.w / 2 + 32;
  const hides = y > 6 && py + 4 > y && Math.abs(px - 160) < PANEL.w / 2 + 10;
  return { x: hides ? px + (px > 160 ? -beside : beside) : 160, y };
}
// The King's tax cart, as small as a castle.
const CART = ['..wwwwwwww..........', '.wwwggwwwww.........', '.wwwwwwwwww......hh.', '.rrrrrrrrrr....hhhhh', '.nnnnnnnnnnnnhhhhh..', '..kok...kok..hhhhh..', '..oko...oko..h..h...', '..kok...kok..h..h...'];
const DYES = { w: '#f6eed8', g: '#f0c850', r: '#b02c42', n: '#a06e42', k: '#3b2329', o: '#c4935a', h: '#7a5238' };
const HALF = 0.42; // not quite half way, which leaves room for it
const WALK = 1100, ROLL = 1300, STARE = 900; // ms to go from one realm to the next, for the cart to come up, and to look at it

/** The map as a screen: where they are, what they have won, and a panel about whoever is next. */
export class RealmMap {
  constructor(scene) {
    this.scene = scene;
    this.box = scene.add.container(0, 0).setScrollFactor(0).setVisible(false);
  }

  /** Painted the first time anyone looks at it. */
  make() {
    if (this.flag) return;
    const { scene, box } = this;
    paintMap(scene);
    scene.stamp('flag', FLAG);
    scene.stamp('pin', PIN);
    box.add(scene.add.image(0, 0, 'map').setOrigin(0));
    const word = (x, y, text, color) => box.add(scene.add.bitmapText(x, y, 'font', text, 8).setOrigin(0.5, 0).setTint(color));
    for (const [k, [x, y]] of Object.entries(PLACES)) {
      const name = NAMES[k] ?? REALMS[k].name;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) word(x + dx, y + 8 + dy, name, 0x140c18);
      word(x, y + 8, name, k === 'black' ? 0xd8dce8 : k === 'silver' ? 0xffffff : tint(k));
    }
    this.pins = ORDER.map(() => [0x140c18, 0xffffff].map((color, i) => { const pin = scene.add.image(0, 0, 'pin').setOrigin(0, 1).setTint(color).setVisible(false); pin.off = i ? 0 : 1; box.add(pin); return pin; }));
    this.flags = [[-1, 0], [1, 0], [0, -1], [0, 1], [0, 0]].map(([dx, dy], i) => { const flag = scene.add.image(0, 0, 'flag').setOrigin(0, 1).setTint(0x140c18); box.add(flag); return Object.assign(flag, { dx, dy, top: i === 4 }); });
    this.flag = this.flags[4];
    const cart = scene.textures.createCanvas('map_cart', 22, 10), c = cart.getContext(), solid = (x, y) => (CART[y]?.[x] ?? '.') !== '.';
    for (let y = -1; y < 9; y++) for (let x = -1; x < 21; x++) {
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => solid(x + a, y + b));
      if (!solid(x, y) && !near) continue;
      c.fillStyle = solid(x, y) ? DYES[CART[y][x]] : '#140c18';
      c.fillRect(x + 1, y + 1, 1, 1);
    }
    cart.refresh();
    this.cart = scene.add.image(0, 0, 'map_cart').setOrigin(0.5, 1).setVisible(false);
    this.alarm = [0x140c18, 0xffe9a0].map((tint, i) => scene.add.bitmapText(0, 0, 'font', '!', 16).setOrigin(0.5, 1).setTint(tint).setVisible(false).setData('off', i ? 0 : 1));
    this.walkers = [0xe8c49a, 0xb87848, 0x9ab0c8, 0xd8a0a0, 0xa8b878, 0xc8a8d8, 0xe0d0b0, 0x98a8a0, 0xd8b070, 0xb0a0b8].map((tint, i) => {
      if (!i) { const t = scene.textures.createCanvas('walker', 3, 4), k = t.getContext(); k.fillStyle = '#140c18'; k.fillRect(0, 0, 3, 4); k.fillStyle = '#ffffff'; k.fillRect(1, 0, 1, 3); t.refresh(); }
      return scene.add.image(0, 0, 'walker').setOrigin(0.5, 1).setTint(tint).setVisible(false);
    });
    box.add([...this.walkers, this.cart, ...this.alarm]);
    this.panel = [scene.add.rectangle(0, 0, PANEL.w, PANEL.h, 0x6a3656).setOrigin(0.5, 0), scene.add.rectangle(0, 0, PANEL.w - 2, PANEL.h - 2, 0x1e1536).setOrigin(0.5, 0)];
    box.add(this.panel);
  }

  /** `done`: keys of realms already won. `from` and `at`: where they come from, if they are on the move, and where they are. Returns the top of the panel.
   *  `meet`: they meet the tax cart half way, or `who` else it is, and this is called once they have. `half`: they set off from there. `walkers`: how many come along behind. `tall` and `floor`: see panelAt. Where its middle is is left in `mid`. */
  open({ me, done, at, from = null, meet = null, half = false, walkers = 0, who = 'cart', tall = PANEL.h, floor = H - 3 }) {
    this.make();
    const color = wearer(me).tint;
    this.pins.forEach((pair, i) => pair.forEach((pin) => { const [x, y] = PLACES[ORDER[i]]; pin.setVisible(done.includes(ORDER[i])).setPosition(x + 9 + pin.off, y + 5 + pin.off); if (!pin.off) pin.setTint(color); }));
    this.flag.setTint(color);
    this.way = { from: PLACES[from ?? at], to: PLACES[at], t: half ? HALF : from ? 0 : 1, stop: meet ? HALF : 1, meet, since: 0 };
    const about = meet ? PLACES[from].map((n, i) => (n + PLACES[at][i]) / 2) : PLACES[at], { x: mid, y } = panelAt(about, tall, floor);
    this.mid = mid;
    this.cart.setVisible(false).setTexture(who === 'cart' ? 'map_cart' : 'walker').setScale(who === 'cart' ? 1 : 2).setTint(who === 'cart' ? 0xffffff : 0xd8c8a8);
    this.alarm.forEach((a) => a.setVisible(false));
    this.walkers.forEach((w, i) => w.setVisible(i < walkers));
    this.panel.forEach((p, i) => p.setPosition(mid, y + i).setSize(PANEL.w - 2 * i, tall - 2 * i));
    this.box.setVisible(true);
    this.draw(0);
    return y;
  }

  close() { this.box.setVisible(false); }

  draw(ms) {
    if (!this.box.visible) return;
    this.clock = (this.clock ?? 0) + ms;
    const { way } = this;
    way.t = Math.min(way.stop, way.t + ms / WALK);
    const k = way.t * way.t * (3 - 2 * way.t), [ax, ay] = way.from, [bx, by] = way.to;
    const hop = way.t < way.stop ? Math.abs(Math.sin(way.t * 15)) * 4 : Math.abs(Math.sin(this.clock / 330)) * 3;
    const x = Math.round(ax + (bx - ax) * k) - 1, y = Math.round(ay + (by - ay) * k - 17 - hop);
    this.flags.forEach((f) => f.setPosition(x + f.dx, y + f.dy));
    // Whoever is walking with them strings out along the road, and gathers round when they stop.
    this.walkers.forEach((w, i) => {
      if (!w.visible) return;
      const on = Math.max(0, way.t - 0.05 - i * 0.028), q = on * on * (3 - 2 * on), rest = way.t < way.stop ? 0 : 1, side = (i % 2 ? 1 : -1) * (6 + (i >> 1) * 4);
      w.gather = (w.gather ?? 0) + ((rest && way.from !== way.to ? 1 : rest) - (w.gather ?? 0)) * Math.min(1, ms / 260);
      const step = way.t < way.stop ? Math.floor(this.clock / 110 + i) % 2 : Math.sin(this.clock / 300 + i * 2) > 0.8 ? 1 : 0;
      w.setPosition(Math.round((ax + (bx - ax) * q) * (1 - w.gather) + (ax + (bx - ax) * k + side) * w.gather), Math.round((ay + (by - ay) * q) * (1 - w.gather) + (ay + (by - ay) * k + (i % 3)) * w.gather + 6 - step));
    });
    if (way.meet && way.t === way.stop) this.approach(way, ms, ax + (bx - ax) * k, ay + (by - ay) * k);
  }

  /** The cart comes up the road from the other way, and stops short of them. */
  approach(way, ms, mx, my) {
    way.since += ms;
    const [ax, ay] = way.from, [bx, by] = way.to, n = Math.hypot(bx - ax, by - ay), east = bx >= ax ? 1 : -1;
    const k = Math.min(1, way.since / ROLL), left = (1 - k) * (1 - k), // it slows down
      from = Math.max(26, n * 0.6 - 6);
    const gone = 17 + (from - 17) * left, x = mx + ((bx - ax) / n) * gone + (Math.abs(bx - ax) / n < 0.6 ? east * 13 : 0), y = my + ((by - ay) / n) * gone + 5;
    this.cart.setVisible(true).setFlipX(east > 0).setPosition(Math.round(x), Math.round(y) - (k < 1 && Math.floor(way.since / 90) % 2)).setAlpha(Math.min(1, way.since / 150));
    this.alarm.forEach((a) => a.setVisible(k === 1).setPosition(Math.round(mx) + a.getData('off'), Math.round(my) - 20 + a.getData('off') - (way.since < ROLL + 120 ? 3 : 0)));
    if (k === 1 && !way.seen) { way.seen = true; this.scene.sfx.arrive(); }
    if (way.since < ROLL + STARE) return;
    const { meet } = way;
    way.meet = null;
    meet();
  }
}
