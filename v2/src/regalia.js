// What makes a king of a knight: a crown where the plume would be, a cloak, and a gleam that runs over the gold.
// All of it is worked out from where the plume is in each of the red knight's drawings, so no frame has to be drawn again.
const W = 64, H = 44, PAD = 4;
const PLUME = [0xe84e48, 0xea6b67];
const CROWN = ['w.ww.w', 'gwggwg', 'grggbg', 'gggggg', 'dddddd'];
const DYE = { w: '#fffbe0', g: '#ffd23c', d: '#a86a14', r: '#e8304c', b: '#3c7cf0' };

export class Regalia {
  constructor(scene, knight, side) {
    Object.assign(this, { scene, knight, clock: 0, known: new Map(), sway: 0, last: null });
    this.scratch = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    Object.assign(this.scratch.canvas, { width: W, height: H });
    const layer = (name) => { const tex = scene.textures.createCanvas(`${name}_${side}`, W, H + PAD); return { tex, c: tex.getContext(), img: scene.add.image(0, 0, `${name}_${side}`).setOrigin(0.5, 1).setVisible(false) }; };
    this.cloak = layer('cloak');
    this.crown = layer('crown');
    scene.children.moveBelow(this.cloak.img, knight.body);
    scene.children.moveAbove(this.crown.img, knight.stains[1].sprite);
    if (!scene.textures.exists('crown_loose')) {
      const tex = scene.textures.createCanvas('crown_loose', 6, 5), g = tex.getContext();
      CROWN.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = DYE[ch]; g.fillRect(x, y, 1, 1); } }));
      tex.refresh();
    }
    this.loose = scene.add.image(0, 0, 'crown_loose').setVisible(false);
    this.fall = null;      // the crown's own way down, once he is
    this.star = scene.add.image(0, 0, 'gleam_1').setVisible(false).setBlendMode('ADD');
  }

  /** The foot of the plume, and which pixels are the knight, for the drawing he is showing now. */
  look() {
    const { texture, frame } = this.knight.body, walking = !texture.key.includes('moves'), name = `${walking}/${frame.name}`;
    if (this.known.has(name)) return this.known.get(name);
    const f = this.scene.textures.getFrame(walking ? 'red' : 'red_moves', frame.name), { c = this.scratch } = {};
    c.clearRect(0, 0, W, H);
    c.drawImage(f.source.image, f.cutX, f.cutY, f.cutWidth, f.cutHeight, ((W - f.realWidth) >> 1) + f.x, H - f.realHeight + f.y, f.cutWidth, f.cutHeight);
    const { data } = c.getImageData(0, 0, W, H), solid = [];
    let foot = null;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) << 2;
      if (data[i + 3] < 128) continue;
      if (PLUME.includes((data[i] << 16) | (data[i + 1] << 8) | data[i + 2])) { if (!foot || y > foot[1] || (y === foot[1] && x > foot[0])) foot = [x, y]; } else solid.push([x, y]);
    }
    const out = { foot, solid };
    this.known.set(name, out);
    return out;
  }

  /** He has lost it: up it goes, down it comes, and it rolls a little way. */
  tumble(on, f, ticks) {
    const gone = on && (f.state === 'dead' || f.bare) && this.top;
    this.loose.setVisible(!!gone);
    if (!gone) { this.fall = null; return; }
    this.fall ??= { ...this.top, vx: -1.1 * this.knight.dir, vy: -2.4, turn: 0 };
    const c = this.fall, floor = this.knight.groundY - 2;
    for (let i = 0; i < ticks && c.vx; i++) {
      c.x += c.vx; c.y += c.vy; c.vy += 0.14; c.turn += c.vx * 0.2;
      if (c.y < floor) continue;
      c.y = floor;
      this.scene.sfx.clink(Math.min(1, c.vy / 2.5));
      if (c.vy < 0.7) { c.vx = 0; c.turn = 0; } else { c.vy *= -0.5; c.vx *= 0.65; }
    }
    this.loose.setPosition(Math.round(c.x), Math.round(c.y)).setRotation(Math.round(c.turn / (Math.PI / 2)) * (Math.PI / 2));
  }

  draw(on, f, ticks) {
    const { knight: { body, dir }, cloak, crown } = this;
    this.clock += ticks;
    const { foot, solid } = on ? this.look() : {};
    const up = on && foot && foot[1] < 27 && f.state !== 'dead' && !f.bare;
    [cloak, crown].forEach(({ img }) => img.setVisible(!!up).setPosition(body.x, body.y).setFlipX(dir < 0));
    if (!up) {
      this.star.setVisible(false);
      this.tumble(on, f, ticks);
      return;
    }
    this.fall = null;
    this.loose.setVisible(false);
    this.top = { x: body.x + (foot[0] - 32) * dir, y: body.y - H + foot[1] - 2 };
    const went = this.last === null ? 0 : (f.x - this.last) * dir;
    this.last = f.x;
    this.sway += ((went > 0.1 ? 5 : went < -0.1 ? -1 : 0.6 + Math.sin(this.clock / 34) * 0.7) - this.sway) * 0.12;
    const [bx, by] = foot, b = cloak.c, c = crown.c;
    b.clearRect(0, 0, W, H + PAD);
    const neck = by + 6, long = Math.min(18, H - 2 - neck);
    for (let j = 0; j < long; j++) {
      const k = j / long, x = bx - 4 - this.sway * k * k - k * 3 + Math.sin(this.clock / 13 + j / 3) * k * 0.8, w = 4 + k * 4;
      b.fillStyle = '#a81830'; b.fillRect(Math.round(x), neck + j + PAD, Math.round(w), 1);
      b.fillStyle = '#d83048'; b.fillRect(Math.round(x + w * 0.3), neck + j + PAD, 1, 1);
      if (j > long - 3) { b.fillStyle = j > long - 2 ? '#f4ecdc' : '#ffd23c'; b.fillRect(Math.round(x), neck + j + PAD, Math.round(w), 1); }
    }
    c.clearRect(0, 0, W, H + PAD);
    c.fillStyle = '#f4ecdc'; c.fillRect(bx - 4, neck - 1 + PAD, 3, 2); // ermine at the collar
    CROWN.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') { c.fillStyle = DYE[ch]; c.fillRect(bx - 3 + i, by - 4 + j + PAD, 1, 1); } }));
    const at = (this.clock * 0.55) % 74;
    for (const [x, y] of solid) { const d = Math.abs(x - 14 + (H - y) * 0.6 - at); if (d < 2.2 && y < H - 3) { c.fillStyle = d < 1 ? 'rgba(255,255,236,.95)' : 'rgba(255,244,190,.55)'; c.fillRect(x, y + PAD, 1, 1); } }
    cloak.tex.refresh(); crown.tex.refresh();
    const beat = this.clock % 130; // now and then a jewel catches the light
    this.star.setVisible(beat < 12).setPosition(body.x + (bx - 32 + (Math.floor(this.clock / 130) % 2 ? 2 : -1)) * dir, body.y - H + by - 3).setAlpha(1 - beat / 14).setTint(0xfff4c0);
  }
}
