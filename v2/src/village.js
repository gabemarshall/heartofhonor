// The village square behind the fight: houses, torches, smoke, and villagers who
// came to watch. Kept darker and duller than the knights, who must stand out.

export const STREET = 9;             // how far above the fight's ground line the onlookers stand
const WALL = '#3a2640';
const DARK = '#24162b';
const THATCH = ['#2f1d35', '#3b2539', '#4b3040'];
const LIGHT = '#eaa850';

// x, feet offset, look, and how excitable (0 to 1).
const FOLK = [
  { x: 14, look: 'smith', zeal: 0.5 }, { x: 31, look: 'child', zeal: 1 },
  { x: 132, look: 'maid', zeal: 0.7 }, { x: 147, look: 'hood', zeal: 0.3 },
  { x: 176, look: 'elder', zeal: 0.15 }, { x: 190, look: 'child2', zeal: 0.9 },
  { x: 288, look: 'maid2', zeal: 0.8 }, { x: 304, look: 'farmer', zeal: 0.6 },
];
const LOOKS = {
  smith: { tall: 21, wide: 7, top: '#6b4a3c', apron: '#3d2a2a', legs: '#2a1c28', hat: null, hair: '#2b1a1c' },
  farmer: { tall: 20, wide: 6, top: '#56603f', legs: '#352433', hat: '#8a6b42' },
  hood: { tall: 20, wide: 6, top: '#4d3a5e', robe: true, hat: 'hood' },
  elder: { tall: 18, wide: 6, top: '#5a4a48', robe: true, hair: '#a89aa0', stick: true },
  maid: { tall: 19, wide: 6, top: '#7a3f48', robe: true, apron: '#a08a88', hat: 'scarf', scarf: '#9a8a94' },
  maid2: { tall: 19, wide: 6, top: '#3f5a68', robe: true, apron: '#8c7f86', hair: '#6b3b26' },
  child: { tall: 14, wide: 5, top: '#7d5a34', legs: '#352433', hair: '#7a5a30' },
  child2: { tall: 13, wide: 5, top: '#4b6350', legs: '#352433', hair: '#3a221e' },
};
const SKIN = '#b98a72';
const FW = 18;                       // villager frame size
const FH = 32;
const [REST, BREATHE, GLANCE, HANDS, SHOUT] = [0, 1, 2, 3, 4];

const tools = (c) => (color, x, y, w = 1, h = 1) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), w, h); };

/** One villager, five frames: at rest, breathing, glancing aside, hands up, hands high. */
function drawFolk(scene, key, k) {
  const canvas = document.createElement('canvas');
  canvas.width = FW * 5;
  canvas.height = FH;
  const box = tools(canvas.getContext('2d'));
  for (let f = 0; f < 5; f++) {
    const hop = f === SHOUT ? 1 : 0;
    const low = f === BREATHE ? 1 : 0;
    const feet = FH - hop;
    const left = f * FW + Math.floor((FW - k.wide) / 2);
    const top = feet - k.tall;
    const neck = top + 5 + low;
    const waist = feet - Math.round(k.tall * 0.38);
    // legs or skirts
    if (k.robe) {
      box(k.top, left, neck, k.wide, feet - neck);
      box(k.top, left - 1, waist + 2, k.wide + 2, feet - waist - 2);
    } else {
      box(k.top, left, neck, k.wide, waist - neck + 1);
      box(k.legs, left, waist + 1, 2, feet - waist - 1);
      box(k.legs, left + k.wide - 2, waist + 1, 2, feet - waist - 1);
    }
    box('#00000044', left + k.wide - 1, neck, 1, feet - neck);
    if (k.apron) box(k.apron, left + 1, neck + 3, k.wide - 3, waist - neck + 1);
    box(DARK, left, waist, k.wide, 1);
    // head
    const hx = left + Math.floor((k.wide - 4) / 2) + (f === GLANCE ? -1 : 0);
    const hy = top + low;
    box(SKIN, hx, hy + 1, 4, 4);
    if (f !== GLANCE) box(DARK, hx + 2, hy + 3);
    if (k.hair) { box(k.hair, hx, hy, 4, 2); box(k.hair, hx - (f === GLANCE ? 0 : 1), hy + 1, 1, 3); }
    if (k.hat === 'hood') { box(k.top, hx - 1, hy - 1, 6, 2); box(k.top, hx - 1, hy, 2, 5); box(k.top, hx + 1, hy - 2, 3, 1); }
    else if (k.hat === 'scarf') { box(k.scarf, hx - 1, hy, 5, 2); box(k.scarf, hx - 1, hy + 2, 1, 3); }
    else if (k.hat) { box(k.hat, hx - 2, hy + 1, 8, 1); box(k.hat, hx, hy - 1, 4, 2); }
    // arms
    const sleeve = k.top;
    if (f >= HANDS) {
      const up = f === SHOUT ? 5 : 3;
      for (const [ax, out] of [[left - 1, -1], [left + k.wide, 1]]) {
        box(sleeve, ax, neck - 1, 1, 3);
        box(sleeve, ax + out, neck - up, 1, up);
        box(SKIN, ax + out, neck - up - 1);
      }
    } else {
      for (const ax of [left - 1, left + k.wide]) { box(sleeve, ax, neck + 1, 1, 5); box(SKIN, ax, neck + 6); }
    }
    if (k.stick) box('#5d4030', left + k.wide + 1, neck + 5, 1, feet - neck - 5);
  }
  scene.textures.addSpriteSheet(key, canvas, { frameWidth: FW, frameHeight: FH });
}

/** Paints the houses and street; returns where the windows, chimneys and torches are. */
function paint(scene, w, groundY) {
  const tex = scene.textures.createCanvas('village', w, groundY + 4);
  const box = tools(tex.getContext());
  const street = groundY - 13;
  const windows = [];
  const chimneys = [];
  let seed = 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const window = (x, y, ww = 4, wh = 5, lit = true) => {
    box(DARK, x - 1, y - 1, ww + 2, wh + 2);
    box(lit ? LIGHT : '#2f2140', x, y, ww, wh);
    if (lit) windows.push({ x, y, ww, wh });
    box(DARK, x + (ww >> 1), y, 1, wh);
    box(DARK, x, y + (wh >> 1), ww, 1);
  };
  const door = (x, h = 13) => { box(DARK, x - 1, street - h - 1, 9, h + 1); box('#4a2f38', x, street - h, 7, h); box('#36222c', x + 3, street - h, 1, h); box('#b08a50', x + 5, street - (h >> 1)); };
  const chimney = (x, y, h) => { box('#33213a', x, y, 5, h); box('#463048', x - 1, y, 7, 2); chimneys.push({ x: x + 2, y }); };
  /** Straw roof seen from the side, or a gable end facing us. */
  const roof = (x, y, rw, rh, gable) => {
    for (let i = 0; i < rh; i++) {
      const inset = gable ? Math.round(i * (rw / 2) / rh) : Math.round(i * 0.45);
      const row = y - i;
      box(THATCH[1], x + inset, row, rw - inset * 2);
      box(THATCH[2], x + inset, row, 1);
      box(THATCH[0], x + rw - inset - 1, row, 1);
      if (!gable && i % 3 === 0) for (let k = inset; k < rw - inset; k += 2 + Math.floor(rnd() * 5)) box(THATCH[0], x + k, row, 1 + Math.floor(rnd() * 3));
    }
    box(THATCH[0], x, y + 1, rw);
  };
  const timbers = (x, y, ww, wh, step) => {
    box(WALL, x, y, ww, wh);
    box(DARK, x, y, ww, 1);
    for (let i = 0; i <= ww; i += step) box(DARK, x + Math.min(i, ww - 1), y, 1, wh);
  };
  const house = ({ x, y, ww, rh, gable, step = 12 }) => {
    timbers(x, y, ww, street - y, step);
    if (gable) for (let i = 0; i < rh; i++) { const s = Math.round(i * (ww / 2) / rh); box(WALL, x + s, y - i, ww - s * 2); }
    if (gable) { // the two slopes of straw over the end wall
      for (let i = 0; i <= rh + 2; i++) {
        const s = Math.round(i * ((ww / 2 + 3) / (rh + 2)));
        for (const side of [x - 3 + s, x + ww + 2 - s]) box(THATCH[side < x + ww / 2 ? 2 : 0], side - 1, y - i + 2, 3, 2);
      }
      box(DARK, x + (ww >> 1), y - rh + 4, 1, rh - 4);
    } else roof(x - 3, y, ww + 6, rh);
  };

  // Hedges and a tree between the houses, against the hills.
  const bush = (cx, cy, r, color) => { for (let y = -r; y <= 0; y++) { const h = Math.floor(Math.sqrt(r * r - y * y) * 1.3); box(color, cx - h, cy + y, h * 2 + 1, 1); } };
  for (const [x, r] of [[74, 7], [88, 5], [200, 6], [214, 8], [230, 6], [246, 8], [264, 6]]) bush(x, street, r, '#2c1c34');
  box('#24162b', 209, street - 27, 3, 27);
  for (const [dx, dy, r] of [[0, -22, 9], [-6, -19, 6], [7, -18, 7], [1, -30, 6]]) { bush(210 + dx, street + dy, r, '#2a1b33'); }

  chimney(40, 70, 16);
  house({ x: 3, y: 96, ww: 54, rh: 18 });                      // the tavern
  window(10, 103, 5, 6); window(46, 103, 5, 6); window(10, 122, 5, 6); window(44, 122, 5, 6);
  box(DARK, 3, 115, 54, 1);
  door(25);
  box(DARK, 24, 104, 9, 9); box('#5a3a34', 25, 105, 7, 7);     // its sign, a heart
  box('#c0454a', 26, 106, 2, 2); box('#c0454a', 29, 106, 2, 2); box('#c0454a', 26, 107, 5, 1); box('#c0454a', 27, 108, 3, 1); box('#c0454a', 28, 109);

  box('#33213a', 96, 92, 14, street - 92);                     // the chapel tower
  for (let i = 0; i < 18; i++) box(THATCH[0], 95 + i * 0.45, 92 - i, Math.max(1, Math.round(16 - i * 0.9)));
  box('#6b5560', 103, 68, 1, 7); box('#6b5560', 101, 70, 5, 1);
  box(DARK, 101, 97, 4, 6); box('#a8803c', 102, 99, 2, 3);     // and its bell
  house({ x: 109, y: 116, ww: 24, rh: 12, step: 30 });
  window(118, 121, 3, 6);

  chimney(172, 82, 18);
  house({ x: 143, y: 108, ww: 42, rh: 18, gable: true, step: 14 });
  window(161, 95, 5, 5); window(148, 114, 5, 6); door(160); window(174, 114, 5, 6, false);

  house({ x: 285, y: 104, ww: 40, rh: 16 });
  chimney(300, 80, 12);
  window(291, 111, 5, 6); door(303); window(314, 111, 4, 6);

  // Street, cobbles, and light spilling from the doors.
  box('#3b2838', 0, street, w, groundY + 4 - street);
  box('#4a3342', 0, street, w, 1);
  for (let i = 0; i < 150; i++) box(rnd() < 0.5 ? '#46303f' : '#322130', rnd() * w, street + 2 + rnd() * 13, 2 + Math.floor(rnd() * 2), 1);
  tex.refresh();
  return { windows, chimneys };
}

/** The rail that keeps the onlookers out of the fight. */
function paintRail(scene, w) {
  const tex = scene.textures.createCanvas('rail', w, 9);
  const box = tools(tex.getContext());
  box('#54393f', 0, 1, w, 1); box('#3a2530', 0, 2, w, 1);
  box('#4a3139', 0, 5, w, 1);
  for (let x = 8; x < w; x += 24) { box('#5d4046', x, 0, 2, 9); box('#38242e', x + 2, 0, 1, 9); }
  tex.refresh();
}

const FLAMES = [['..#..', '.##..', '.###.', '#####', '.###.'], ['...#.', '..##.', '.###.', '#####', '.###.'], ['.#...', '.##..', '####.', '#####', '.###.']];

export class Village {
  constructor(scene, w, groundY) {
    this.clock = 0;
    const { windows, chimneys } = paint(scene, w, groundY);
    paintRail(scene, w);
    scene.add.image(0, 0, 'village').setOrigin(0);
    // A lit window now and then dims, as if someone walked past it.
    this.windows = windows.map(({ x, y, ww, wh }) => ({ shade: scene.add.rectangle(x, y, ww, wh, 0x24162b, 0).setOrigin(0), until: 0, next: 200 + Math.random() * 1500 }));
    this.smoke = chimneys.map(({ x, y }, i) => ({ x, y, puffs: [0, 1, 2, 3].map((k) => ({ age: k * 55 + i * 20, img: scene.add.image(x, y, 'px').setTint(0x8d7a9c).setAlpha(0) })) }));

    for (const [name, look] of Object.entries(LOOKS)) drawFolk(scene, `folk_${name}`, look);
    this.folk = FOLK.map((f) => ({
      ...f, y: groundY - STREET, act: null, t: 0, phase: Math.random() * 90, next: 60 + Math.random() * 400,
      sprite: scene.add.sprite(f.x, groundY - STREET, `folk_${f.look}`, 0).setOrigin(0.5, 1).setTint(0xc9b6cc),
    }));

    FLAMES.forEach((rows, i) => scene.stamp(`flame_${i}`, rows));
    this.stampGlow(scene);
    this.torches = [78, 242].map((x, i) => {
      scene.add.rectangle(x, groundY - 4, 2, 27, 0x38242e).setOrigin(0.5, 1);
      scene.add.rectangle(x, groundY - 30, 6, 3, 0x5d4046).setOrigin(0.5, 0);
      return {
        x, y: groundY - 30, seed: i * 17,
        glow: scene.add.image(x, groundY - 33, 'glow').setBlendMode('ADD'),
        outer: scene.add.image(x, groundY - 30, 'flame_0').setOrigin(0.5, 1).setTint(0xf08a3c),
        inner: scene.add.rectangle(x, groundY - 30, 2, 2, 0xffe39a).setOrigin(0.5, 1),
      };
    });
  }

  /** In front of the onlookers and behind the fighters, so it is added after both. */
  addRail(scene, groundY) { scene.add.image(0, groundY - 13, 'rail').setOrigin(0); }

  stampGlow(scene) {
    const tex = scene.textures.createCanvas('glow', 72, 72);
    const c = tex.getContext();
    for (let r = 35; r > 2; r -= 3) {
      c.fillStyle = 'rgba(240,140,60,0.022)';
      for (let y = -r; y <= r; y++) { const h = Math.floor(Math.sqrt(r * r - y * y)); c.fillRect(36 - h, 36 + y, h * 2 + 1, 1); }
    }
    tex.refresh();
  }

  /** Something happened in the fight. `loud`: 0 to 1. */
  cheer(loud) {
    for (const p of this.folk) {
      if (p.act || Math.random() > loud * (0.35 + p.zeal)) continue;
      p.act = Math.random() < loud * p.zeal ? SHOUT : HANDS;
      p.t = -Math.floor(4 + Math.random() * 22);
    }
  }

  draw(ticks, at) {
    this.clock += ticks;
    const { clock } = this;
    for (const p of this.folk) {
      p.sprite.setFlipX(at < p.x);
      if (p.act) {
        p.t += ticks;
        if (p.t > 50 + p.zeal * 40) { p.act = null; p.next = clock + 80 + Math.random() * 500; }
        else if (p.t >= 0) {
          p.sprite.setFrame(p.act === GLANCE ? GLANCE : p.act === SHOUT && Math.floor(p.t / 7) % 2 ? SHOUT : HANDS);
          continue;
        }
      } else if (clock > p.next) { p.act = GLANCE; p.t = 0; }
      p.sprite.setFrame((clock + p.phase) % 92 < 46 ? REST : BREATHE);
    }
    for (const t of this.torches) {
      const k = Math.floor((clock + t.seed) / 6);
      t.outer.setTexture(`flame_${(k * 7) % 3}`).setFlipX(k % 4 > 1);
      t.inner.setSize(2, 2 + (k % 2));
      t.glow.setAlpha(0.85 + 0.15 * Math.sin(k * 1.9));
    }
    for (const { x, y, puffs } of this.smoke) for (const p of puffs) {
      p.age = (p.age + ticks) % 220;
      const a = p.age / 220;
      p.img.setPosition(Math.round(x + a * a * 14 + Math.sin(p.age / 18) * 1.5), Math.round(y - 1 - a * 24)).setScale(1 + Math.floor(a * 3)).setAlpha(0.32 * (1 - a));
    }
    for (const v of this.windows) {
      if (clock > v.next) { v.until = clock + 25 + Math.random() * 50; v.next = clock + 500 + Math.random() * 2200; }
      v.shade.setFillStyle(0x24162b, clock < v.until ? 0.55 : 0);
    }
  }
}
