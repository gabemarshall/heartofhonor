// Draws the King's tax cart as it is smashed (its rules are cart.js), and everything that comes off it. Its pictures are fetched only when
// somebody is about to meet it, and put away afterwards: see fetchCart in scene.js. They are drawn by scripts/draw_cart.py.
import { BAY, CartRound, NEAR } from './cart.js';
import { pick } from './banter.js';
import { Peasants } from './peasants.js';
import { Guards } from './guards.js';

const PAD = 6;                  // see draw_cart.py
const DROP = 8;                 // how far a corner falls when its wheel goes
const AXLES = [15, 87];
const MOST = 170;               // bits lying about, before the oldest are tidied away
const ALE = ['#c8862c', '#a0641c', '#e8b050'], FLOUR = ['#f2ead8', '#dccfb4'];
const CHIPS = [0xdcb67c, 0xc4935a, 0xa06e42, 0x7d5236];
const SPOT = [9, 17, 27];       // how high a blow lands
const MARCH = 150;              // ticks after the horn before the guards are in sight
const JOLT = { wheel: 1.2, gate: 0.7, side: 0.8, cover: 0.4, load: 0.8 };

const TAXED = ['That is my barley in there!', 'There go my taxes!', 'Mind the ale!', 'Hit it for me!', 'One for the miller!', 'Down with the tax!', 'He took my best goose!', 'Put your back into it!', 'The other wheel!', 'Save me a plank!'];
const JOY = ['Firewood for everyone!', 'No taxes this winter!', 'I saw nothing!', 'What cart?'];
const between = (a, b) => a + Math.random() * (b - a);
const any = (list) => list[Math.floor(Math.random() * list.length)];

export class Wagon {
  /** `realm`: the name of the last the knight has won. */
  constructor(scene, round, groundY, realm) {
    Object.assign(this, { scene, round, y: groundY, t: 0, bits: [], sway: 0, push: 0, gust: 0, fell: [0, 0], fall: [0, 0], down: [0, 0], said: 0, leaks: 0 });
    const { add, children } = scene;
    // Behind the knight: the cart, then what lies about. In front of them: what lies nearer, and what flies.
    this.shadow = add.rectangle(NEAR + 52, groundY, 104, 3, 0x000000, 0.35);
    this.back = add.container(0, 0);
    this.rig = add.container(NEAR, groundY);
    this.spokes = add.container(NEAR, groundY);
    this.folk = add.container(0, 0);
    this.near = add.container(0, 0);
    for (const o of [this.shadow, this.back, this.rig, this.spokes, this.folk]) children.moveBelow(o, scene.knights[0].shadow);
    children.moveBelow(this.near, scene.ground.img);

    this.art = {};
    const put = (name, frame, bay) => { const img = add.image(bay * BAY - PAD, 0, 'cart', frame).setOrigin(0, 1); this.rig.add(img); this.art[name] = img; };
    this.art.shaft = add.image(101, 0, 'cart', 'shaft').setOrigin(0, 1);
    this.rig.add(this.art.shaft);
    const bays = [0, 1, 2];
    bays.forEach((b) => put(`frame${b}`, `frame${b}`, b));
    bays.forEach((b) => put(`load${b}`, `load${b}_0`, b));
    bays.forEach((b) => put(`bed${b}`, `bed${b}`, b));
    bays.forEach((b) => put(`side${b}`, `side${b}_0`, b));
    put('gate', 'gate_0', 0);
    bays.forEach((b) => put(`cover${b}`, `cover${b}_0_0`, b));
    AXLES.forEach((x, i) => { this.art[`wheel${i}`] = add.image(x + 0.5, -12.5, 'cart', 'wheel_0'); this.spokes.add(this.art[`wheel${i}`]); });

    const spray = (tint, more) => { const p = add.particles(0, 0, 'px', { tint, emitting: false, ...more }); this.near.add(p); return p; };
    this.chips = spray(CHIPS, { speed: { min: 30, max: 150 }, angle: { min: 190, max: 350 }, gravityY: 300, lifespan: { min: 350, max: 800 }, scaleX: { min: 1, max: 3 }, rotate: { min: 0, max: 360 } });
    this.flour = spray([0xf6f0e0, 0xe2d8c4], { speed: { min: 6, max: 60 }, angle: { min: 170, max: 370 }, gravityY: -6, lifespan: { min: 700, max: 1900 }, scale: { start: 2, end: 6 }, alpha: { start: 0.65, end: 0 } });
    this.ale = spray([0xe8b050, 0xc8862c, 0xfff0c8], { speed: { min: 30, max: 140 }, angle: { min: 200, max: 340 }, gravityY: 320, lifespan: 800, scale: { start: 2, end: 1 } });
    this.feathers = spray([0xf6f0e0, 0xe8dcc8], { speedX: { min: -30, max: 30 }, speedY: { min: -45, max: -5 }, gravityY: 26, lifespan: { min: 900, max: 1800 }, scaleX: 2, rotate: { start: 0, end: 260 } });
    this.smoke = spray([0xb79a7a, 0x8a6a50, 0x6e5444], { speed: { min: 10, max: 75 }, angle: { min: 180, max: 360 }, lifespan: { min: 500, max: 1300 }, scale: { start: 3, end: 5 }, alpha: { start: 0.6, end: 0 } });

    this.time = scene.text(160, 6, '', { size: 16 });
    this.bar = add.graphics().setScrollFactor(0);
    [this.time, this.bar].forEach((o) => children.moveBelow(o, scene.sheet)); // which covers them when it is paused
    this.peasants = new Peasants(scene, this, this.folk, groundY);
    this.guards = new Guards(scene, this.folk, groundY, realm);
    this.made = [this.shadow, this.back, this.rig, this.spokes, this.folk, this.near, this.time, this.bar];
  }

  destroy() { this.peasants.destroy(); this.guards.destroy(); this.made.forEach((o) => o.destroy(true)); this.bits = []; }

  // ---- what it sounds like ----

  crack(force) {
    const { sfx } = this.scene;
    sfx.noise(1300, 0.06, 0.5 * force);
    sfx.noise(380, 0.13, 0.6 * force);
    sfx.tone('triangle', between(190, 250), 90, 0.09, 0.2 * force);
  }

  splinter() { const { sfx } = this.scene; sfx.noise(2100, 0.05, 0.5); sfx.noise(900, 0.22, 0.6); sfx.noise(240, 0.28, 0.8); sfx.tone('sawtooth', 300, 70, 0.14, 0.07); }
  rip() { const { sfx } = this.scene; sfx.noise(3600, 0.24, 0.3); sfx.noise(1900, 0.16, 0.25); }
  creak() { this.scene.sfx.tone('sawtooth', 95, 150, 0.32, 0.035); }
  cluck(n = 3) { for (let i = 0; i < n; i++) this.scene.sfx.tone('square', between(620, 760), i === n - 1 ? 1150 : 520, i === n - 1 ? 0.2 : 0.06, 0.035, i * 0.11); }
  jingle(n) { for (let i = 0; i < n; i++) this.scene.sfx.tone('square', between(1500, 2700), 1400, 0.09, 0.022, i * 0.045 + Math.random() * 0.03); }

  // ---- bits ----

  /** Something comes off, at x in the world and `up` from the grass. `way` is what sort of thing it is: drop, float or roll. */
  toss(frame, x, up, { vx = between(-1.3, 1.5), vy = between(1.2, 3.4), spin = between(-14, 14), way = 'drop', front = Math.random() < 0.35, texture = 'cart', gold = false } = {}) {
    const img = this.scene.add.image(x, this.y - up, texture, frame ?? undefined).setAngle(way === 'roll' ? 0 : between(-40, 40));
    (front ? this.near : this.back).add(img);
    if (front) this.near.sendToBack(img); // never over the dust
    this.bits.push({ img, frame, gold, x, up, vx, vy, spin, way, front, lie: front ? between(-3, 0) : between(0, 2), wide: Math.max(2, img.height / 2 - 1), phase: Math.random() * 6 });
    if (this.bits.length > MOST) { const i = this.bits.findIndex((b) => b.still && !b.gold); if (i >= 0) this.bits.splice(i, 1)[0].img.destroy(); }
  }

  scatter(frames, n, x, up, wide = 14, how) { for (let i = 0; i < n; i++) this.toss(any(frames), x + between(-wide, wide), up + between(-4, 6), how?.() ?? {}); }

  /** Somebody picks up a coin, and any others within reach. Says how many. */
  take(coin) {
    const got = this.bits.filter((b) => b === coin || (b.gold && b.still && !b.after && Math.abs(b.x - coin.x) < 9)).slice(0, 3);
    if (!got.includes(coin)) return 0;
    got.forEach((b) => { b.taken = true; b.img.destroy(); });
    this.bits = this.bits.filter((b) => !b.taken);
    return got.length;
  }

  /** ...or a good piece of wood from near `x`, to go home with. */
  lift(x) {
    const b = this.bits.find((q) => q.still && /^(plank|rib)/.test(q.frame ?? '') && Math.abs(q.x - x) < 50);
    if (!b) return null;
    this.bits.splice(this.bits.indexOf(b), 1);
    this.folk.add(b.img);
    return b;
  }

  /** The middle of where it stood. */
  get middle() { return NEAR + 40; }

  stepBit(b) {
    if (b.still) return;
    const floor = b.lie + (b.way === 'roll' ? b.wide : 1);
    if (b.way === 'float') {
      b.vy = Math.max(-0.42, b.vy - 0.07);
      b.vx *= 0.96;
      b.phase += 0.09;
      b.x += b.vx + Math.sin(b.phase) * 0.45;
      b.img.setAngle(Math.sin(b.phase) * 28).setFrame(b.frame.replace(/\d$/, Math.floor(b.phase * 2) % 2));
    } else {
      b.vy -= 0.17;
      b.x += b.vx;
      if (b.way !== 'roll' || b.up > floor) b.img.angle += b.spin;
    }
    b.up += b.vy;
    if (b.frame?.startsWith('gold') && this.t % 4 === 0) b.img.setFrame(`gold${Math.floor(this.t / 4 + b.phase) % 2}`);
    if (b.up > floor) return;
    b.up = floor;
    if (b.way === 'roll') {
      // It runs on along the grass, slows, wobbles and falls over.
      if (b.vy < -1.4) { b.vy *= -0.4; this.scene.dust.explode(2, b.x, this.y - 1); this.scene.sfx.thud(0.25); } else b.vy = 0;
      b.vx *= 0.988;
      b.img.angle += b.vx / b.wide * 57;
      if (Math.abs(b.vx) > 0.22) return;
      b.tip = (b.tip ?? 0) + 0.05;
      b.img.scaleY = Math.max(0.2, Math.cos(Math.min(1.4, b.tip)));
      b.img.angle *= 0.8;
      b.up = b.lie + b.wide * b.img.scaleY;
      b.still = b.tip >= 1.4;
      if (b.still) this.scene.sfx.thud(0.3);
      return;
    }
    if (b.vy < -1.1) {
      if (b.vy < -2 && b.img.width > 10 && this.t - (this.clacked ?? 0) > 5) { this.clacked = this.t; this.scene.sfx.noise(between(500, 1100), 0.05, 0.22); }
      b.vy *= -0.32;
      b.vx *= 0.6;
      b.spin *= 0.5;
      return;
    }
    b.still = true;
    const long = b.img.height > b.img.width ? 90 : 0; // it lies down flat
    b.img.setAngle(Math.round((b.img.angle - long) / 180) * 180 + long + between(-9, 9));
    if (b.frame?.startsWith('gold')) b.img.setFrame('gold0');
  }

  // ---- what happens to it ----

  react(e) {
    const { scene } = this, cam = scene.cameras.main;
    switch (e.type) {
      case 'chop': this.chop(e); break;
      case 'lurch':
        this.down[e.end] = DROP;
        this.creak();
        this.gust = 60;
        cam.shake(180, 0.008);
        scene.slow = Math.max(scene.slow, 180);
        break;
      case 'clear': this.clear(e.bay); break;
      case 'gold': // it was all over the cart
        this.jingle(Math.min(10, e.n + 1));
        for (let i = 0; i < e.n; i++) this.toss('gold0', e.at + between(-9, 9), 20 + between(-4, 8), { gold: true, vx: between(-1.3, 1.3), vy: between(1.8, 4.4) });
        break;
      case 'go':
        scene.big.setText('Smash it!');
        scene.sub.setText('');
        scene.sfx.start();
        scene.time.delayedCall(600, () => scene.wagon === this && !this.round.done && scene.big.setText(''));
        break;
      case 'smashed': this.collapse(e.rest); break;
      case 'timeup':
        scene.sfx.hold();
        scene.big.setText('The guards!').setTint(0xffb050);
        scene.sub.setText('');
        break;
      default:
    }
  }

  chop({ name, at, stage, blow, x = at, height = 1, thrown, surge }) {
    const { scene } = this, kind = name.replace(/\d/, ''), bay = Number(name.at(-1)) || 0, img = this.art[name], gone = stage === 3;
    const force = surge ? 1.8 : thrown ? 1.4 : 1, up = SPOT[blow ? height : { wheel: 0, cover: 2 }[kind] ?? 1];
    if (!img.visible) return;
    if (gone) img.setVisible(false);
    else img.setFrame(kind === 'cover' ? this.sail(bay, stage) : `${name.replace(/(wheel)\d/, '$1')}_${stage}`);

    if (blow) {
      this.chips.explode(Math.round((gone ? 16 : 8) * force), x, this.y - up);
      this.scatter(['splinter0', 'splinter1', 'splinter2'], Math.round(2 * force), x, up, 3);
      this.push += JOLT[kind] * force;
      this.gust = Math.max(this.gust, 26);
      this.crack(Math.min(1, 0.6 * force));
      scene.light.flash(x, this.y - up, 0.3);
      scene.cameras.main.shake(50 + 40 * force, 0.0025 * force);
      if (surge) scene.marvel(0);
    }
    this.burst(kind, bay, stage, at, x, up);
    if (!gone) return;
    this.splinter();
    scene.village.cheer(0.35);
    if (++this.said % 3 === 1) scene.heckle(() => pick(TAXED, Math.random()));
  }

  /** What comes out of each part of it, as it is hurt and when it goes. */
  burst(kind, bay, stage, at, x, up) {
    const { scene } = this, gone = stage === 3, boards = ['plank0', 'plank1', 'plank2', 'plank3', 'plank4', 'plank5'];
    if (kind === 'wheel') {
      this.scatter(['spoke'], gone ? 5 : 1, at, 11, 8);
      if (!gone) return;
      this.scatter(['rim0', 'rim2'], 2, at, 12, 8);
      this.toss('wheel_2', at, 13, { way: 'roll', vx: bay ? 1.9 : -1.7, vy: 1.6, front: !bay });
      this.smoke.explode(10, at, this.y - 3);
    } else if (kind === 'side') this.scatter(boards, gone ? 5 : 1, gone ? at : x, 19, gone ? 14 : 3);
    else if (kind === 'gate') { if (gone) this.scatter(['plank2', 'plank4', 'plank5'], 3, at, 20, 3, () => ({ vx: between(-1.8, 0.2) })); }
    else if (kind === 'cover') {
      this.rip();
      const rag = () => ({ way: 'float', vx: between(-1.6, 1.6), vy: between(0.6, 2.4), front: Math.random() < 0.5 });
      this.scatter(['rag1_0', 'rag3_0'], gone ? 2 : 1, gone ? at : x + 4, 34, gone ? 14 : 3, rag);
      if (gone) this.scatter(['rag0_0', 'rag2_0'], 3, at, 42, 14, rag);
    } else if (bay === 0) {
      if (stage < 3) { this.leaks = stage; this.ale.explode(8 + stage * 6, at, this.y - 22); }
      if (stage > 1) this.scatter(['stave0', 'stave1'], gone ? 9 : 4, at, 24, 10);
      if (stage > 1) this.toss('hoop', at, 26, { way: 'roll', vx: between(-2, -0.9), vy: 2.4 });
      if (!gone) return;
      this.leaks = 0;
      this.toss('hoop', at + 6, 24, { way: 'roll', vx: 1.4, vy: 2 });
      this.ale.explode(46, at, this.y - 20);
      scene.sfx.splat(1);
      scene.ground.splash(at, 60, 30, ALE);
    } else if (bay === 1) {
      this.flour.explode([0, 8, 14, 34][stage], at - 6, this.y - 24);
      scene.ground.splash(at, [0, 5, 10, 36][stage], 26, FLOUR);
      if (stage > 1) this.free(at + 6);
      if (!gone) return;
      scene.sfx.noise(260, 0.3, 0.7);
      this.scatter(['husk'], 2, at, 16, 10);
      this.scatter(['splinter0', 'splinter2', 'plank4'], 6, at + 8, 30, 6);
    } else {
      this.jingle(3 + stage * 2);
      if (stage > 1) for (let i = 0; i < 4; i++) this.toss(null, at - 8, 24, { texture: any(['veg_1', 'veg_1', 'veg_0', 'veg_5', 'veg_4']), way: 'roll', vx: between(-1.6, 1.4) });
      if (!gone) return;
      this.toss('lid', at + 8, 28, { vy: 4.2 });
      this.scatter(['plank2', 'plank4'], 3, at, 18, 8);
    }
  }

  /** The hen is out. */
  free(x) {
    if (this.hen) return;
    const img = this.scene.add.image(x, this.y - 30, 'cart', 'hen3').setOrigin(0.5, 1);
    this.near.add(img);
    this.hen = { img, x, up: 24, vy: 2.6, t: 0 };
    this.feathers.explode(14, x, this.y - 28);
    this.cluck(5);
  }

  stepHen() {
    const { hen: h } = this;
    if (!h?.img) return;
    h.t++;
    h.vy = Math.max(-0.7, h.vy - 0.11);
    h.up = Math.max(0, h.up + h.vy);
    const air = h.up > 0;
    h.x += air ? 0.5 : 1.35;
    if (!air && Math.random() < 0.02) h.vy = 1.7;       // she does not think much of running
    if (h.t % 50 === 0) this.cluck(2);
    if (air && h.t % 9 === 0) this.feathers.explode(1, h.x, this.y - h.up - 5);
    h.img.setPosition(Math.round(h.x), Math.round(this.y - h.up)).setFrame(air ? `hen${3 + Math.floor(h.t / 4) % 2}` : `hen${1 + Math.floor(h.t / 5) % 2}`);
    if (h.x < this.scene.view.scroll + 335) return;
    h.img.destroy();
    h.img = null;
  }

  /** Nothing is left in a bay, so its floor and its hoops go too, and they can step in further. */
  clear(bay) {
    if (!this.art[`bed${bay}`].visible) return;
    const x = NEAR + bay * BAY + BAY / 2;
    [`bed${bay}`, `frame${bay}`].forEach((k) => this.art[k].setVisible(false));
    if (bay === 2) { this.art.shaft.setVisible(false); this.toss('plank0', NEAR + 116, 8, { vx: 0.8 }); this.toss('rib', NEAR + 112, 8, { vx: 0.5, vy: 1 }); }
    this.scatter(['plank0', 'plank3', 'plank5'], 4, x, 13, 14);
    this.scatter(['rib'], 2, x, 34, 12, () => ({ vy: between(0.4, 1.6), spin: between(-6, 6) }));
    this.smoke.explode(14, x, this.y - 4);
    this.splinter();
    this.scene.cameras.main.shake(130, 0.007);
  }

  /** That was the last of it. */
  collapse(rest) {
    const { scene } = this, bays = [0, 1, 2].filter((b) => this.art[`bed${b}`].visible), mid = NEAR + (bays.length ? (bays.reduce((a, b) => a + b, 0) / bays.length + 0.5) * BAY : 60);
    for (const name of rest) {
      if (!this.art[name].visible) continue;
      this.art[name].setVisible(false);
      const p = this.round.piece(name), at = NEAR + (p.from + p.to) / 2;
      this.burst(name.replace(/\d/, ''), p.bay, 3, at, at, 18);
    }
    this.scatter(['plank0', 'plank1', 'plank3', 'plank5', 'spoke'], 16, mid, 24, 24, () => ({ vx: between(-2.4, 2.4), vy: between(2.4, 5.2) }));
    this.smoke.explode(60, mid, this.y - 12);
    this.chips.explode(50, mid, this.y - 18);
    scene.light.flash(mid, this.y - 20, 1);
    scene.cameras.main.shake(420, 0.016);
    scene.cameras.main.flash(90, 255, 240, 210);
    scene.slow = 900;
    scene.play('hit', 1);
    scene.sfx.smash();
    scene.sfx.thud(1);
    scene.sfx.cheer();
    scene.village.cheer(1);
    scene.big.setText('Firewood!').setTint(0xffd84a);
    scene.time.delayedCall(700, () => scene.wagon === this && scene.heckle(() => pick(JOY, Math.random())));
  }

  /** The cover, in the wind. */
  sail(bay, stage) { return `cover${bay}_${stage}_${Math.floor((this.wind ?? 0) + bay * 0.8) % 4}`; }

  // ---- every frame ----

  draw(ticks) {
    const { round, rig, scene } = this;
    for (let i = 0; i < ticks; i++) {
      this.t++;
      this.wind = (this.wind ?? 0) + (this.gust > 0 ? 0.2 : 0.055);
      if (this.gust > 0) this.gust--;
      this.push = (this.push - this.sway * 0.16) * 0.84;
      this.sway += this.push;
      this.down.forEach((want, k) => { // each corner falls, and bounces once or twice
        if (this.fell[k] >= want && this.fall[k] === 0) return;
        this.fall[k] += 0.3;
        this.fell[k] += this.fall[k];
        if (this.fell[k] < want) return;
        this.fell[k] = want;
        if (this.fall[k] > 1) { this.smoke.explode(12, NEAR + AXLES[k], this.y - 2); scene.sfx.thud(0.9); }
        this.fall[k] = this.fall[k] > 0.8 ? this.fall[k] * -0.38 : 0;
      });
      if (this.leaks && this.t % (this.leaks > 1 ? 2 : 5) === 0) {
        this.ale.explode(1, NEAR + 9, this.y - 17);
        scene.ground.drop(NEAR + 8, 5 + Math.min(16, this.t / 60), ALE);
      }
      this.bits.forEach((b) => this.stepBit(b));
      this.stepHen();
    }
    const [a, b] = this.fell, tilt = Math.atan2(b - a, AXLES[1] - AXLES[0]) + this.sway * 0.006;
    rig.setRotation(tilt).setPosition(NEAR + Math.round(this.sway), Math.round(this.y + a - AXLES[0] * Math.sin(tilt)));
    this.spokes.x = NEAR + Math.round(this.sway * 0.6);
    for (let k = 0; k < 3; k++) { const p = round.piece(`cover${k}`); if (p.hp > 0) this.art[`cover${k}`].setFrame(this.sail(k, CartRound.stage(p))); }
    const left = [0, 1, 2].filter((k) => this.art[`bed${k}`].visible);
    this.shadow.setVisible(left.length > 0);
    if (left.length) this.shadow.setPosition(NEAR + (left[0] + left.at(-1) + 1) * BAY / 2, this.y).setSize((left.at(-1) - left[0] + 1) * BAY + 2, 3).setOrigin(0.5);
    for (const { img, x, up } of this.bits) img.setPosition(x, this.y - up);
    if (round.done && !this.rushed && round.after > (round.done.smashed ? 50 : 24)) { this.rushed = true; this.peasants.rush(round.done.plenty, !round.done.smashed); }
    if (round.done && !round.done.smashed && !this.guards.here && round.after > MARCH) {
      this.guards.march();
      this.peasants.scatter();
      if (scene.mode === 'play') scene.big.setText(''); // so that what they say can be read
    }
    this.peasants.draw(ticks);
    this.guards.draw(ticks);
    if (round.done?.smashed && round.after > 45) scene.knights[0].celebrate();
    this.drawClock();
  }

  drawClock() {
    const { round, bar, time, scene } = this, s = Math.ceil(round.clock / 60), hurry = s <= 5 && !round.done && !round.wait;
    const shown = scene.mode !== 'match';
    if (hurry && this.sec !== s) scene.sfx.tone('square', 880, 870, 0.06, 0.05);
    this.sec = s;
    time.setVisible(shown).setText(round.done ? (round.done.t / 60).toFixed(1) : String(s)).setTint(hurry && round.clock % 60 > 30 ? 0xff5a4a : 0xffe9a0);
    bar.clear();
    if (!shown) return;
    const full = 72, left = Math.round(full * (1 - round.ruin));
    bar.fillStyle(0x000000, 0.7).fillRect(160 - full / 2 - 1, 25, full + 2, 5);
    bar.fillStyle(0xa06e42).fillRect(160 - full / 2, 26, left, 3);
    bar.fillStyle(0xdcb67c).fillRect(160 - full / 2, 26, left, 1);
  }
}

