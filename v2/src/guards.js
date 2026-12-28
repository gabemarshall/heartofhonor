// Two of the King's guards, back too late to save the tax cart: see src/wagon.js. One would have it out with whoever did this. The other has heard who that is.
// Nobody fights. They are drawn here, and only when they are wanted.
const IRON = ['#2e323e', '#5a606c', '#8a93a0', '#c0c8d2'], RED = ['#5e1428', '#8a1e34', '#b02c42'], GOLD = '#d8a83c', SKIN = '#b98a72', DARK = '#24162b';
const FW = 32, FH = 40, TALL = 25; // built like the knights: a slight man in a big coat
const [WALK, , , , STAND, LEVEL, STAY, REFUSE, ASIDE] = Array(9).keys(); // WALK is four frames
const PACE = 1.25;
const TINT = 0xf0e6ec;

/** `old`: the one with a grey beard and the torch. He faces right, as drawn. */
function paint(scene, key, old) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: FW * 9, height: FH });
  const c = canvas.getContext('2d');
  const box = (color, x, y, w = 1, h = 1) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), w, h); };
  for (let f = 0; f < 9; f++) {
    const step = f < 4 ? f : -1, up = step === 1 || step === 3 ? 1 : 0, foot = FH - up, x = f * FW + 13, top = foot - TALL, neck = top + 7, belt = foot - 10;
    const stride = step < 0 ? 0 : [4, 1, -4, -1][step];
    // boots and mail
    for (const [at, way, shade] of [[x + 3, -1, IRON[0]], [x, 1, IRON[1]]]) for (let y = belt + 3; y < foot; y++) {
      const q = (y - belt) / 10, px = at + stride * way * 0.7 * q;
      box(y > foot - 4 ? DARK : shade, px, y, 2, 1);
      if (y === foot - 1) box(DARK, px, y, 3, 1);
    }
    // the far arm, with a torch in it if he has one
    if (old) { box(IRON[0], x - 1, neck + 1, 1, 3); box(IRON[0], x - 2, neck - 1, 1, 3); box(SKIN, x - 2, neck - 2); box('#5d4030', x - 2, neck - 8, 1, 9); box('#3b2329', x - 3, neck - 9, 3, 2); }
    // the King's coat
    box(RED[1], x, neck, 5, 9); box(RED[2], x + 2, neck, 2, 9); box(RED[0], x, neck, 1, 9);
    for (let y = belt; y < belt + 5; y++) { const sway = Math.round(stride * 0.25 * (y - belt) / 5); box(RED[1], x - 1 + sway, y, 7, 1); box(RED[2], x + 2 + sway, y, 2, 1); if (y === belt + 4) box(GOLD, x - 1 + sway, y, 7, 1); }
    box(DARK, x, belt - 1, 5, 1); box(GOLD, x + 3, belt - 1);
    box(GOLD, x + 1, neck + 2, 1, 2); box(GOLD, x + 3, neck + 2, 1, 2); box(GOLD, x + 1, neck + 4, 3, 1); // a crown
    // head: a kettle hat over mail
    const back = f === ASIDE || f === REFUSE, hx = x + 1;
    box(IRON[1], hx - 1, top + 2, 4, 5); box(IRON[0], hx - 1, top + 6, 4, 1);
    box(SKIN, back ? hx - 1 : hx, top + 3, 3, 3); box(DARK, back ? hx - 1 : hx + 2, top + 4);
    if (old) { box('#a8a0a4', back ? hx - 1 : hx, top + 5, 3, 2); box('#c8c0c4', back ? hx - 1 : hx + 2, top + 5, 1, 1); }
    box(IRON[2], hx - 1, top, 4, 2); box(IRON[3], hx, top, 2, 1); box(IRON[1], hx - 3, top + 2, 8, 1); box(IRON[3], hx - 1, top + 2, 3, 1);
    // the near arm
    const arm = (points) => points.forEach(([ax, ay], i) => { const hand = i === points.length - 1; box(hand ? SKIN : i % 2 ? IRON[1] : IRON[2], x + ax, neck + ay, hand ? 1 : 2, hand ? 1 : 2); });
    if (f === LEVEL) arm([[2, 1], [3, 2], [5, 3], [7, 3], [9, 4]]);
    else if (f === STAY || f === REFUSE) arm([[3, 1], [5, 1], [7, 1], [9, 1], [11, 1], [13, 1]]); // a hand on the other's shoulder
    else if (old) arm([[3, 1], [3, 3], [3, 5], [4 + stride * 0.3, 7]]);
    else arm([[3, 1], [4, 2], [6, 3], [8, 3]]);
  }
  scene.textures.addSpriteSheet(key, canvas, { frameWidth: FW, frameHeight: FH });
}

export const WORDS = { hail: 'You there!', stand: 'Stand still!', leave: 'Put it up.', who: (realm) => `That one took ${realm}.`, oh: 'Oh.', bye: 'Safe travels.' };

export class Guards {
  /** `box`: the container they go in. `realm`: the last the knight has won, for that is what they have heard of. */
  constructor(scene, box, groundY, realm) { Object.assign(this, { scene, box, y: groundY, realm, t: 0, here: false }); }

  /** Up the road they come, to where the knight is. */
  march() {
    const { scene, box } = this, { scroll } = scene.view;
    paint(scene, 'guard_0', false);
    paint(scene, 'guard_1', true);
    // What they say goes above the cart, where it can be read.
    const from = scroll + 338, off = scene.view.planes.town.x;
    // Within a spear's length of them, but in the picture, and with room to stand back.
    this.stand = Math.max(scroll + 140, Math.min(scroll + 258, scene.duel.fighters[0].x + 62));
    this.men = [0, 1].map((i) => {
      const body = scene.add.sprite(from + i * 24, this.y, `guard_${i}`, 0).setOrigin(0.5, 1).setFlipX(true).setTint(TINT);
      return { body, x: from + i * 24, gone: i * 2, frame: STAND, by: { x: from - off, y: this.y - 31, tint: i ? 0xe8dcd0 : 0xffb090 } };
    });
    this.spear = scene.add.image(0, 0, 'spear').setFlipX(true);
    this.flame = [scene.add.image(0, 0, 'flame_0').setOrigin(0.5, 1).setTint(0xf08a3c), scene.add.rectangle(0, 0, 2, 2, 0xffe39a).setOrigin(0.5, 1)];
    this.glow = [26, 15].map((r) => scene.add.circle(0, 0, r, 0xff9646, 0.05).setBlendMode('ADD'));
    box.add([this.men[1].body, ...this.flame, this.men[0].body, this.spear, ...this.glow]);
    this.here = true;
    this.since = -1;  // ticks since they stopped in front of the knight
    this.tip = 0;     // how far the spear has come down, 0 to 1
  }

  destroy() { ['guard_0', 'guard_1'].forEach((k) => { if (this.scene.textures.exists(k)) this.scene.textures.remove(k); }); }

  say(i, words) {
    const { scene } = this;
    scene.speech.forEach((s) => { if (s.by) s.t = Math.max(s.t, s.lasts - 8); }); // everyone else goes quiet
    scene.say(words, { by: this.men[i].by, lasts: 78 });
  }

  walk(man, x, pace = PACE) {
    const d = x - man.x;
    if (Math.abs(d) < 0.6) { man.x = x; man.frame = STAND; return true; }
    man.x += Math.sign(d) * Math.min(Math.abs(d), pace);
    man.gone += Math.sign(d) * -pace; // backwards, the legs go backwards
    man.frame = WALK + ((Math.floor(man.gone / 5) % 4) + 4) % 4;
    return false;
  }

  step() {
    const [young, old] = this.men, { stand } = this;
    this.t++;
    if (this.since < 0) {
      const there = this.walk(young, stand);
      this.walk(old, stand + 22);
      if (this.t % 15 === 0) this.scene.sfx.clank();
      if (there) this.since = 0;
      return;
    }
    const s = ++this.since, over = (from, to) => Math.max(0, Math.min(1, (s - from) / (to - from)));
    if (s === 4) this.say(0, WORDS.hail);
    if (s < 100) { if (this.walk(old, stand + 22)) old.frame = s > 14 && s < 74 ? ASIDE : STAND; } // he looks over what is left of it
    if (s === 58) { this.say(0, WORDS.stand); this.scene.sfx.lift(); }
    this.tip = over(52, 72) - over(238, 268);
    young.frame = this.tip > 0.3 ? LEVEL : STAND;
    if (s >= 100 && s < 236 && this.walk(old, stand + 14)) old.frame = s > 172 && s < 220 && Math.floor((s - 172) / 12) % 2 === 0 ? REFUSE : STAY;
    if (s === 116) this.say(1, WORDS.leave);
    if (s === 164) this.say(1, WORDS.who(this.realm));
    if (s === 254) this.say(0, WORDS.oh);
    if (s >= 236 && s < 290) old.frame = STAND;
    if (s >= 290) { // they give the knight the road
      this.walk(young, stand + 24, 0.7);
      this.walk(old, stand + 44, 0.8);
    }
    if (s === 322) this.say(1, WORDS.bye);
  }

  draw(ticks) {
    if (!this.here) return;
    for (let i = 0; i < ticks; i++) this.step();
    const off = this.scene.view.planes.town.x, [young, old] = this.men;
    this.men.forEach((m, i) => {
      const x = Math.round(m.x);
      m.body.setPosition(x, this.y + 1 + i * -1).setFrame(m.frame);
      m.by.x = m.x - off;
    });
    const ease = this.tip * this.tip * (3 - 2 * this.tip), bob = young.frame < 4 && young.frame % 2 ? 1 : 0;
    this.spear.setAngle(90 - 90 * ease).setPosition(Math.round(young.x) - 5 - Math.round(ease * 5), Math.round(this.y - 15 - bob - 6 * (1 - ease)));
    const fx = Math.round(old.x) + 6, fy = this.y - TALL - (old.frame < 4 && old.frame % 2 ? 1 : 0), k = Math.floor(this.t / 6);
    this.flame[0].setTexture(`flame_${(k * 7) % 3}`).setFlipX(k % 4 > 1).setPosition(fx, fy + 1);
    this.flame[1].setSize(2, 2 + (k % 2)).setPosition(fx, fy + 1);
    this.glow.forEach((g, i) => g.setPosition(fx, fy).setAlpha(0.8 + 0.2 * Math.sin(this.t / 7 + i)));
  }
}
