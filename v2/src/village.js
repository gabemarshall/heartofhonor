// The village square behind the fight: houses, torches, smoke, and villagers who
// came to watch. Kept darker and duller than the knights, who must stand out.

import { Candle, drift, wind } from './light.js';
import { span } from './view.js';
import { wears } from './following.js';
import { ARMS, BLOWS, BROAD, FRAMES, LUFF, TALL, WIDE, paintBanner, paintHanging } from './arms.js';
import { Brush } from './realms/brush.js';
import { paper } from './paper.js';

export const STREET = 9;             // how far above the fight's ground line the onlookers stand
const WALL = '#3a2640';
const DARK = '#24162b';
export const THATCH = ['#2f1d35', '#3b2539', '#4b3040'];
const LIGHT = '#eaa850';
const PACE = 0.62;                   // how fast whoever comes along on the road walks
const BEHIND = 3;                    // and how much further up the second row is

// x, feet offset, look, and how excitable (0 to 1).
const FOLK = [
  { x: 14, look: 'smith', zeal: 0.5 }, { x: 31, look: 'child', zeal: 1 },
  { x: 132, look: 'maid', zeal: 0.7 }, { x: 147, look: 'hood', zeal: 0.3 },
  { x: 176, look: 'elder', zeal: 0.15 }, { x: 190, look: 'child2', zeal: 0.9 },
  { x: 288, look: 'maid2', zeal: 0.8 }, { x: 304, look: 'farmer', zeal: 0.6 },
  // down the street to the left
  { x: -196, look: 'farmer', zeal: 0.7 }, { x: -181, look: 'child2', zeal: 1 }, { x: -140, look: 'hood', zeal: 0.4 },
  { x: -126, look: 'maid2', zeal: 0.6 }, { x: -92, look: 'elder', zeal: 0.2 }, { x: -44, look: 'maid', zeal: 0.8 }, { x: -29, look: 'child', zeal: 0.9 },
  // and to the right
  { x: 346, look: 'elder', zeal: 0.2 }, { x: 361, look: 'maid', zeal: 0.7 }, { x: 386, look: 'child', zeal: 1 },
  { x: 424, look: 'smith', zeal: 0.6 }, { x: 440, look: 'maid2', zeal: 0.7 }, { x: 488, look: 'hood', zeal: 0.3 }, { x: 503, look: 'farmer', zeal: 0.8 }, { x: 518, look: 'child2', zeal: 0.9 },
  // the row behind, which only fills up when somebody has brought a crowd
  ...[24, 47, 119, 139, 161, 183, 207, 281, 297, -56, 354].map((x, i) => ({ x, look: 'maid', zeal: 0.4 + (i * 0.37) % 0.6, behind: true })),
];
// Built like the knights, who are slight and have small heads, or these would look like giants beside them.
export const LOOKS = {
  smith: { tall: 19, wide: 6, top: '#6b4a3c', apron: '#3d2a2a', legs: '#2a1c28', hat: null, hair: '#2b1a1c' },
  farmer: { tall: 18, wide: 5, top: '#56603f', legs: '#352433', hat: '#8a6b42' },
  hood: { tall: 18, wide: 4, top: '#4d3a5e', robe: true, hat: 'hood' },
  elder: { tall: 16, wide: 4, top: '#5a4a48', robe: true, hair: '#a89aa0', stick: true },
  maid: { tall: 17, wide: 4, top: '#7a3f48', robe: true, apron: '#a08a88', hat: 'scarf', scarf: '#9a8a94' },
  maid2: { tall: 17, wide: 4, top: '#3f5a68', robe: true, apron: '#8c7f86', hair: '#6b3b26' },
  child: { tall: 12, wide: 4, top: '#7d5a34', legs: '#352433', hair: '#7a5a30' },
  child2: { tall: 11, wide: 4, top: '#4b6350', legs: '#352433', hair: '#3a221e' },
};
export const SKIN = '#b98a72';
const TORCHES = [-68, 78, 242, 400];
const POSTS = [-106, 264, 456];       // where a realm hangs its own banner
const gale = (blow) => (blow < 0.15 ? 0 : blow < 0.9 ? 1 : blow < 1.45 ? 2 : BLOWS.length - 1);
const FW = 18;                       // villager frame size
const FH = 32;
const [REST, BREATHE, GLANCE, HANDS, SHOUT] = [0, 1, 2, 3, 4];

const tools = (c) => (color, x, y, w = 1, h = 1) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), w, h); };

/** A head, facing right or, if `away`, looking aside. Its left edge and its top. */
export function drawHead(box, k, x, y, away = false) {
  box(SKIN, x, y + 1, 3, 3);
  if (!away) box(DARK, x + 2, y + 2);
  if (k.hair) { box(k.hair, x, y, 3, 1); box(k.hair, x - (away ? 0 : 1), y + 1, 1, 2); }
  if (k.hat === 'hood') { box(k.top, x - 1, y - 1, 4, 2); box(k.top, x - 1, y + 1, 1, 3); }
  else if (k.hat === 'scarf') { box(k.scarf, x - 1, y, 4, 1); box(k.scarf, x - 1, y + 1, 1, 3); }
  else if (k.hat) { box(k.hat, x - 2, y, 7, 1); box(k.hat, x, y - 1, 3, 1); }
}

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
    const neck = top + 4 + low;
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
    if (k.apron) box(k.apron, left + 1, neck + 2, k.wide - 2, waist - neck + 1);
    box(DARK, left, waist, k.wide, 1);
    // head
    const hx = left + Math.floor((k.wide - 3) / 2) + (f === GLANCE ? -1 : 0);
    const hy = top + low;
    drawHead(box, k, hx, hy, f === GLANCE);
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
function paint(scene, groundY) {
  const [start, w] = span('town');
  const tex = paper(scene, 'village', w, groundY + 4);
  tex.getContext().translate(-start, 0);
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
  for (const [x, r] of [[-214, 9], [-138, 8], [-126, 6], [-76, 7], [-64, 5], [-8, 6], [338, 7], [398, 6], [404, 8], [466, 7], [474, 5], [536, 8], [74, 7], [88, 5], [200, 6], [214, 8], [230, 6], [246, 8], [264, 6]]) bush(x, street, r, '#2c1c34');
  for (const tree of [210, -134, 470]) {
    box('#24162b', tree - 1, street - 27, 3, 27);
    for (const [dx, dy, r] of [[0, -22, 9], [-6, -19, 6], [7, -18, 7], [1, -30, 6]]) bush(tree + dx, street + dy, r, '#2a1b33');
  }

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

  // Down the street to the left: a barn, a cottage, a tall house.
  house({ x: -206, y: 100, ww: 60, rh: 24, step: 15 });
  box(DARK, -188, street - 23, 24, 23); box('#4a2f38', -187, street - 22, 11, 22); box('#4a2f38', -175, street - 22, 11, 22);
  for (let i = 0; i < 11; i++) { box('#36222c', -187 + i, street - 22 + i * 2, 1, 2); box('#36222c', -165 - i, street - 22 + i * 2, 1, 2); }
  window(-202, 108, 5, 5); window(-158, 108, 5, 5);
  chimney(-98, 84, 20);
  house({ x: -120, y: 111, ww: 38, rh: 20, gable: true, step: 13 });
  window(-104, 100, 5, 5); window(-114, 117, 5, 6); door(-98);
  chimney(-24, 64, 16);
  house({ x: -58, y: 90, ww: 44, rh: 18, step: 11 });
  box(DARK, -58, 112, 44, 1);
  window(-52, 97, 5, 6); window(-41, 97, 5, 6); window(-26, 97, 5, 6, false); window(-52, 119, 5, 6); door(-38); window(-24, 119, 5, 6);

  // And to the right: a bakery, a hall, a cottage.
  chimney(380, 80, 22);
  house({ x: 350, y: 108, ww: 42, rh: 20, gable: true, step: 14 });
  window(368, 96, 5, 5); window(355, 115, 5, 6); door(367); window(381, 115, 5, 6);
  chimney(446, 66, 14);
  house({ x: 410, y: 92, ww: 50, rh: 18, step: 10 });
  box(DARK, 410, 113, 50, 1);
  window(416, 99, 5, 6); window(431, 99, 5, 6, false); window(446, 99, 5, 6); window(414, 120, 5, 6); door(431); window(449, 120, 5, 6);
  house({ x: 482, y: 106, ww: 46, rh: 16, step: 12 });
  window(488, 113, 5, 6); door(502); window(517, 113, 5, 6);

  // Street, cobbles, and light spilling from the doors.
  box('#3b2838', start, street, w, groundY + 4 - street);
  box('#4a3342', start, street, w, 1);
  for (let i = 0; i < 360; i++) box(rnd() < 0.5 ? '#46303f' : '#322130', start + rnd() * w, street + 2 + rnd() * 13, 2 + Math.floor(rnd() * 2), 1);
  tex.refresh();
  // Which pixels are houses, so a light behind one does not shine through it.
  const { data } = tex.getContext().getImageData(0, 0, w, groundY + 4);
  const solid = (x, y) => (data[((Math.round(y) * w + Math.round(x) - start) << 2) + 3] ?? 0) > 200;
  return { windows, chimneys, solid };
}

/** The rail that keeps the onlookers out of the fight. */
/** Somebody's realm in place of the village. */
function paintRealm(scene, realm, groundY) {
  const b = new Brush(scene, 'village', 'town', groundY + 4);
  realm.town(b);
  b.tex.refresh();
  const { data } = b.c.getImageData(0, 0, b.width, b.h);
  const solid = (x, y) => (data[((Math.round(y) * b.width + Math.round(x) - b.left) << 2) + 3] ?? 0) > 200;
  return { windows: b.windows, chimneys: b.chimneys, solid };
}

function paintRail(scene, w, [bar, shade, post] = ['#54393f', '#3a2530', '#5d4046']) {
  const tex = paper(scene, 'rail', w, 9);
  const box = tools(tex.getContext());
  box(bar, 0, 1, w, 1); box(shade, 0, 2, w, 1);
  box(bar === '#54393f' ? '#4a3139' : bar, 0, 5, w, 1);
  for (let x = 8; x < w; x += 24) { box(post, x, 0, 2, 9); box(bar === '#54393f' ? '#38242e' : shade, x + 2, 0, 1, 9); }
  tex.refresh();
}

const FLAMES = [['..#..', '.##..', '.###.', '#####', '.###.'], ['...#.', '..##.', '.###.', '#####', '.###.'], ['.#...', '.##..', '####.', '#####', '.###.']];

export class Village {
  constructor(scene, groundY) {
    this.clock = 0;
    const [start, w] = span('town');
    const { realm } = scene;
    const { windows, chimneys, solid } = realm ? paintRealm(scene, realm, groundY) : paint(scene, groundY);
    this.solid = solid;
    paintRail(scene, w, realm?.rail);
    scene.add.image(start, 0, 'village').setOrigin(0);
    this.windows = windows.map((at, i) => Object.assign(new Candle(i * 1.7), at, { shade: scene.add.rectangle(at.x, at.y, at.ww, at.wh, 0x24162b, 0).setOrigin(0) }));
    this.smoke = chimneys.map(({ x, y }, i) => ({ x, y, puffs: [0, 1, 2, 3].map((k) => ({ age: k * 55 + i * 20, img: scene.add.image(x, y, 'px').setTint(0x8d7a9c).setAlpha(0) })) }));

    for (const [name, look] of Object.entries(LOOKS)) drawFolk(scene, `folk_${name}`, look);
    this.hangings = Object.hasOwn(ARMS, scene.arena) ? this.hang(scene, groundY) : [];
    const stand = (f) => ({
      ...f, home: f.x, far: 0, behindBy: 0, y: groundY - STREET - (f.behind ? BEHIND : 0), act: null, t: 0, phase: Math.random() * 90, next: 60 + Math.random() * 400,
      sprite: scene.add.sprite(f.x, groundY - STREET - (f.behind ? BEHIND : 0), `folk_${f.look}`, 0).setOrigin(0.5, 1).setTint(f.behind ? 0xa896b4 : 0xc9b6cc).setVisible(!f.behind), was: f.look, person: null, here: !f.behind,
    });
    // The little flag they hold for whoever they have come to see. See `cast`.
    const equip = (p) => {
      const cloth = (w, h) => scene.add.rectangle(p.x, p.y, w, h, 0xffffff).setOrigin(0).setVisible(false);
      return Object.assign(p, { flag: [cloth(1, 13).setFillStyle(0x5d4030), cloth(6, 4), cloth(4, 1)] });
    };
    const back = FOLK.filter((f) => f.behind).map((f) => equip(stand(f))); // drawn first, flags and all
    this.folk = [...FOLK.filter((f) => !f.behind).map(stand).map(equip), ...back];
    this.scene = scene;
    this.banner = [scene.add.rectangle(0, 0, 1, 25, 0x5d4030), scene.add.image(0, 0, 'px')];
    this.banner.forEach((o) => o.setOrigin(0).setVisible(false));
    const speck = (color) => scene.add.rectangle(0, 0, 1, 1, color).setOrigin(0).setVisible(false);
    this.cap = Array.from({ length: WIDE }, () => Object.assign(speck(0xf2f5ff), { deep: 0 })); // snow along the top of it
    this.shed = Array.from({ length: 10 }, () => Object.assign(speck(0xf2f5ff), { t: 0 }));      // ...and what blows off, or drips
    this.sky = 'none';  // the weather, told every frame
    this.blow = this.wet = 0;

    FLAMES.forEach((rows, i) => scene.stamp(`flame_${i}`, rows));
    this.torches = [];
    if (!realm?.day) TORCHES.forEach((x) => {
      scene.add.rectangle(x, groundY - 4, 2, 27, 0x38242e).setOrigin(0.5, 1);
      this.addTorch(scene, x, groundY - 30);
    });
  }

  /** The banner of whoever holds this realm, large, at a few places along the street and behind whoever has come to watch. */
  hang(scene, groundY) {
    paintHanging(scene, 'hanging', scene.arena);
    return POSTS.map((mid, i) => {
      const x = mid - (BROAD >> 1), y = groundY - 57, pole = (px) => scene.add.rectangle(px, y - 2, 1, groundY - STREET - y + 2, 0x4a342c).setOrigin(0);
      pole(x - 1); pole(x + BROAD);
      const cloth = scene.add.sprite(x, y, 'hanging', 0).setOrigin(0), snow = Array.from({ length: BROAD }, (_, k) => Object.assign(scene.add.rectangle(x + k, y, 1, 1, 0xf2f5ff).setOrigin(0).setVisible(false), { deep: 0 }));
      return { x: mid, y, cloth, snow, blow: 0, flap: i * 1.7 };
    });
  }

  /** ...and what the weather does to it. */
  stir(ticks) {
    const { clock, sky } = this, storm = sky === 'thunderstorm';
    for (const h of this.hangings) {
      const want = wind(clock, h.x) + (storm ? 0.7 : sky === 'fog' ? -0.8 : 0.1) - this.wet * 0.5;
      h.blow += (want - h.blow) * (1 - 0.95 ** ticks);
      for (let i = 0; i < ticks; i++) {
        const k = Math.floor(Math.random() * BROAD), s = h.snow[k], beside = Math.max(h.snow[k - 1]?.deep ?? 0, h.snow[k + 1]?.deep ?? 0);
        if (sky === 'snow' && h.blow < 0.9 && s.deep < 2 && s.deep <= beside && Math.random() < 0.05) s.deep++;
        else if (s.deep && Math.random() < (sky !== 'snow' ? 0.02 : h.blow > 1.3 ? 0.3 : 0)) s.deep--;
      }
      h.snow.forEach((s) => s.setVisible(s.deep > 0).setSize(1, Math.max(1, s.deep)).setY(h.y - s.deep));
      const strength = gale(h.blow);
      h.flap += ticks / [16, 10, 7, 4.5][strength];
      h.cloth.setFrame(strength * FRAMES + Math.floor(h.flap) % FRAMES).setTint(this.wet > 0.66 ? 0x948ca4 : this.wet > 0.33 ? 0xb0a8ba : 0xccc2d0); // further off than anyone's own
    }
  }

  /** A flame in its bracket. It joins whatever plane is being built. */
  addTorch(scene, x, y) {
    scene.add.rectangle(x, y, 6, 3, 0x5d4046).setOrigin(0.5, 0);
    const torch = {
      x, y, seed: this.torches.length * 17, level: 1,
      outer: scene.add.image(x, y, 'flame_0').setOrigin(0.5, 1).setTint(scene.realm?.flame?.[0] ?? 0xf08a3c),
      inner: scene.add.rectangle(x, y, 2, 2, scene.realm?.flame?.[1] ?? 0xffe39a).setOrigin(0.5, 1),
    };
    this.torches.push(torch);
    return torch;
  }

  /** In front of the onlookers and behind the fighters, so it is added after both. */
  addRail(scene, groundY) { scene.add.image(span('town')[0], groundY - 13, 'rail').setOrigin(0); }

  /** Somebody throws something: arms up. */
  hurl(p) {
    p.act = HANDS;
    p.t = 10;
  }

  /** Who has come, place by place: people as in following.js, or as kept with a saved fight, with null where there is nobody. Null for the usual
   *  onlookers. `theirs` and `lords`: the colours of the two in the fight. `land`: whose arms the banner has, if it comes to that: a key in ARMS. */
  cast(people, { theirs, lords, land = null } = {}) {
    if (this.scene.realm?.lonely) people = []; // nobody comes here
    this.dyes = { theirs, lords };
    this.land = Object.hasOwn(ARMS, land ?? '') ? land : null;
    this.held = this.lead = this.led = null;
    this.wet = 0;
    this.cap.forEach((c) => { c.deep = 0; });
    this.folk.forEach((p, i) => {
      const who = people?.[i] ?? null, look = who?.look ?? p.was;
      Object.assign(p, { person: who, here: people ? !!who : !p.behind, look, wore: undefined, act: null, x: p.home, far: 0, behindBy: 0 });
      p.sprite.setPosition(p.x, p.y);
      p.sprite.setTexture(`folk_${look}`, REST).setVisible(p.here);
      this.dress(p);
    });
    this.hoist();
  }

  /** Only those who walk with the knight, strung out along the road behind them. They gather a little way back whenever the knight stops, the keenest nearest. `lead` is where the knight is,
   *  and is told every frame for as long as they are to follow. */
  trail(people, colors) {
    const row = this.folk.filter((p) => !p.behind), back = this.folk.filter((p) => p.behind), all = Array(this.folk.length).fill(null), spots = [];
    people.slice(0, this.folk.length).forEach((who, i) => {
      const p = (i % 3 === 2 && back.shift()) || row.shift() || back.shift();
      all[this.folk.indexOf(p)] = who;
      spots.push(p);
    });
    this.cast(all, colors);
    spots.forEach((p, i) => { p.behindBy = 24 + i * 9 + (i * 5) % 4; p.far = 14 + i * 6 + (i * 11) % 9; });
  }

  /** They are with the knight already, wherever that is by now. */
  gather() {
    this.folk.forEach((p) => { p.far = 0; });
    this.gathering = true;
    this.led = null;
  }

  walk(ticks) {
    const { lead, led } = this, going = lead !== null && led !== null && Math.abs(lead - led) > 0.05 * ticks;
    this.led = lead;
    this.gathering = false;
    if (lead === null) return;
    for (const p of this.folk) {
      if (!p.behindBy) continue;
      if (!going) p.far = Math.max(0, p.far - PACE * ticks);
      p.x = Math.round(lead - p.behindBy - p.far);
      p.sprite.setPosition(p.x, p.y - ((going || p.far) && Math.floor((this.clock + p.phase) / 9) % 2));
    }
  }

  /** Takes up, or puts down, somebody's flag. */
  dress(p) {
    const now = p.person ? p.person.wear !== undefined ? p.person.wear : wears(p.person) : null;
    if (now === p.wore) return;
    const first = p.wore === undefined, dye = this.dyes?.[now] ?? null;
    p.wore = now;
    if (!first) { p.act = HANDS; p.t = 0; }
    p.flag.slice(1).forEach((o) => { if (dye) o.setFillStyle(dye); });
    p.dyed = !!dye;
    if (!first) this.hoist();
  }

  /** With enough of them about, whoever is keenest has brought the banner of the knight's own realm. */
  hoist() {
    const fans = this.folk.slice(0, 8).filter((p) => p.wore === 'theirs' && p.dyed && p.look !== 'elder'), all = this.folk.filter((p) => p.wore === 'theirs').length;
    const keenest = (a, b) => (b === this.held || b.person.regard > a.person.regard + (a === this.held ? 9 : 0) ? b : a); // and does not hand it round
    this.held = this.land && all >= 6 && fans.length ? fans.reduce(keenest) : null;
    this.banner.forEach((o) => o.setVisible(!!this.held));
    if (!this.held) return;
    const name = `banner_${this.land}`;
    if (!this.scene.textures.exists(name)) paintBanner(this.scene, name, this.land);
    this.banner[1].setTexture(name, 0);
  }

  /** Something happened in the fight. `loud`: 0 to 1. `side`: who has done well by it, for those who have come for one of them. */
  cheer(loud, side = null) {
    for (const p of this.folk) {
      if (!p.here || p.act) continue;
      const fond = p.person && side !== null ? (side === 0 ? 1 : -1) * p.person.regard * (p.dyed ? 1.6 : 1) : 0;
      if (fond < -0.45 && Math.random() < loud * 0.7) { p.act = GLANCE; p.t = 0; continue; } // they cannot look
      if (Math.random() > loud * (0.35 + p.zeal) * Math.max(0.05, 1 + fond * 1.3)) continue;
      p.act = Math.random() < loud * p.zeal ? SHOUT : HANDS;
      p.t = -Math.floor(4 + Math.random() * 22);
    }
  }

  /** The banner, in the wind and the weather. */
  fly(ticks) {
    const { clock, sky, held: p, banner: [pole, cloth], cap, shed } = this, seen = !!p && p.sprite.visible;
    const { tall, wide } = LOOKS[p?.look ?? 'maid'], waved = !!p && (p.act === HANDS || p.act === SHOUT), up = waved ? 4 + Math.round(1.5 * Math.sin(clock / 5)) : 0;
    const x = !p ? 0 : p.sprite.x + (p.sprite.flipX ? -1 : 1) * ((wide >> 1) + 2) - (WIDE >> 1), y = !p ? 0 : p.sprite.y - tall - TALL - up;
    const storm = sky === 'thunderstorm', raining = storm || sky === 'rain';
    for (let i = 0; i < ticks; i++) {
      const want = wind(clock, p?.x ?? 0) + (storm ? 0.7 : { rain: 0.1, fog: -0.8 }[sky] ?? 0.1) - this.wet * 0.5 + (waved ? 0.6 : 0);
      this.blow += (want - this.blow) * 0.05;
      this.wet = Math.max(0, Math.min(1, this.wet + (raining ? 0.0016 : -0.001)));
      if (!seen) continue;
      // Snow settles on the bar while it is quiet, and a gust, or a good wave, has it off again.
      const quiet = this.blow < 0.9 && !waved, c = cap[Math.floor(Math.random() * WIDE)], beside = Math.max(...[-1, 1].map((d) => cap[cap.indexOf(c) + d]?.deep ?? 0));
      if (sky === 'snow' && quiet && c.deep < 3 && c.deep <= beside && Math.random() < 0.035) c.deep++;
      const off = c.deep > 0 && Math.random() < (sky !== 'snow' ? 0.01 : waved ? 0.3 : this.blow > 1.2 ? 0.2 : 0);
      if (off) c.deep--;
      const drop = !off && this.wet > 0.4 && Math.random() < 0.05 * this.wet, s = (off || drop) && shed.find((q) => q.t <= 0);
      if (!s) continue;
      Object.assign(s, { t: drop ? 40 : 70, vx: drop ? 0 : 0.25 + Math.max(0, this.blow) * 0.35, vy: drop ? 0.2 : -0.1, pull: drop ? 0.05 : 0.008, x: off ? x + cap.indexOf(c) : x + (Math.random() < 0.5 ? 1 : WIDE - 2), y: off ? y - 1 : y + TALL - 1 });
      s.setFillStyle(drop ? 0x9fb4d8 : 0xf2f5ff);
    }
    for (const s of shed) {
      if (s.t > 0) { s.t -= ticks; s.vy += s.pull * ticks; s.x += s.vx * ticks; s.y += s.vy * ticks; }
      s.setVisible(seen && s.t > 0 && s.y < p.sprite.y).setPosition(Math.round(s.x), Math.round(s.y));
    }
    [pole, cloth].forEach((o) => o.setVisible(seen));
    cap.forEach((c, i) => c.setVisible(seen && c.deep > 0).setSize(1, Math.max(1, c.deep)).setPosition(x + i, y - c.deep));
    if (!seen) return;
    const strength = gale(this.blow);
    pole.setPosition(x + (WIDE >> 1), y - 1);
    this.flap = (this.flap ?? 0) + ticks / [16, 10, 7, 4.5][strength];
    cloth.setPosition(x - LUFF, y).setFrame(strength * FRAMES + Math.floor(this.flap) % FRAMES).setTint(this.wet > 0.66 ? 0xa8a0b8 : this.wet > 0.33 ? 0xc8c0d0 : 0xe6dce8);
  }

  /** Flags and the banner, wherever whoever has them is just now. */
  colours(ticks) {
    const { clock } = this;
    for (const p of this.folk) {
      const shown = p.here && p.dyed && p.sprite.visible && p !== this.held;
      p.flag.forEach((o) => o.setVisible(shown));
      if (!shown) continue;
      const f = Number(p.sprite.frame.name), { tall, wide } = LOOKS[p.look], neck = p.sprite.y - tall + 4 + (f === BREATHE ? 1 : 0) - (f === SHOUT ? 1 : 0);
      const back = p.sprite.flipX !== (p.look === 'elder'); // whose other hand is for the stick
      const up = f >= HANDS ? 7 : 0, x = back ? p.sprite.x - (wide >> 1) - 2 : p.sprite.x + (wide >> 1) + 2, y = neck - 9 - up, wave = Math.sin(clock / (this.blow > 0.9 ? 3.5 : 7) + p.phase) > 0 ? 1 : 0;
      p.flag[0].setPosition(x, y);
      p.flag[1].setPosition(back ? x - 6 : x + 1, y);
      p.flag[2].setPosition(back ? x - 6 + wave : x + 2 + wave, y + 4);
    }
    this.fly(ticks);
  }

  draw(ticks, at) {
    this.clock += ticks;
    const { clock } = this;
    this.walk(ticks);
    for (const p of this.folk) {
      if (!p.here) continue;
      if (p.person) this.dress(p);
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
    this.colours(ticks);
    this.stir(ticks);
    for (const t of this.torches) {
      const k = Math.floor((clock + t.seed) / 6);
      t.outer.setTexture(`flame_${(k * 7) % 3}`).setFlipX(k % 4 > 1);
      t.inner.setSize(2, 2 + (k % 2));
      // A gust flattens the flame, and the light with it.
      const gust = Math.max(0, wind(clock, t.x) - 0.9);
      t.level = 0.92 + 0.12 * drift(clock, t.seed) - 0.25 * gust;
    }
    for (const { x, y, puffs } of this.smoke) for (const p of puffs) {
      p.age = (p.age + ticks) % 220;
      const a = p.age / 220;
      p.img.setPosition(Math.round(x + a * a * 14 + Math.sin(p.age / 18) * 1.5), Math.round(y - 1 - a * 24)).setScale(1 + Math.floor(a * 3)).setAlpha(0.32 * (1 - a));
    }
    for (const v of this.windows) {
      v.draw(ticks, clock);
      v.shade.setFillStyle(0x24162b, 0.85 * (1 - Math.min(1, v.held)));
    }
  }
}
