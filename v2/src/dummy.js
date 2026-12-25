// The straw dummy: a sack of straw on a post, in somebody's old helmet. It rocks when struck, and sheds.
const DYE = { h: '#8a93a0', H: '#c0c8d2', d: '#4a505c', s: '#c9a24a', S: '#ecd07a', b: '#8f6c2e', r: '#a8322a', w: '#e8dcc0', p: '#6b4a34', q: '#4a3020', o: '#5a4420' };
const BODY = [
  '..................',
  '......SsSSs.......',
  '.....SsSssSs......',
  '.....ssSsSsb......',
  '.....osSssob......',
  '......sssbb.......',
  '.......oooo.......',
  '.S...SsSsSsb...s..',
  'SsSsppSsSsSsppSsSs',
  'sSsoppswwwwspposSb',
  'S.s..SwrrrrwS..s.s',
  '.....swrwwrwsb....',
  '.....SwrwwrwSb....',
  '.....swrrrrwsb....',
  '.....SswwwwsSb....',
  '.....sSsSsSsSb....',
  '......oooooooo....',
  '......SsSsSsb.....',
  '.....SsSsSsSsb....',
  '.....sS.Ss.sSb....',
  '.....S..pq..s.....',
  '........pq........',
  '........pq........',
  '........pq........',
  '........pq........',
  '........pq........',
  '........pq........',
  '......pppqqq......',
];
const HELM = ['...HHhh...', '..HHhhhd..', '..Hhhhhd..', '..dddddd..', '..hhdhhd..', '..hhdhdd..'];
export const STRAW = ['#ecd07a', '#c9a24a', '#8f6c2e'];
const TINTS = STRAW.map((c) => parseInt(c.slice(1), 16));
const LEAVE = 44; // ticks it takes to be dragged away

function paint(scene, key, rows) {
  const tex = scene.textures.createCanvas(key, rows[0].length, rows.length);
  rows.forEach((row, y) => [...row].forEach((c, x) => {
    if (c === '.') return;
    tex.context.fillStyle = DYE[c];
    tex.context.fillRect(x, y, 1, 1);
  }));
  tex.refresh();
}

export class Dummy {
  constructor(scene, groundY) {
    this.scene = scene;
    this.y = groundY;
    paint(scene, 'dummy', BODY);
    paint(scene, 'dummy_helm', HELM);
    this.shadow = scene.add.rectangle(0, groundY, 16, 2, 0x000000, 0.35);
    this.body = scene.add.image(0, groundY, 'dummy').setOrigin(0.5, 1);
    this.helm = scene.add.image(0, groundY, 'dummy_helm').setOrigin(0.5, 1);
    this.dismiss();
  }

  /** Straw in the air. Made separately, so that it flies in front of everybody. */
  addStraw(scene) {
    const stalk = { tint: TINTS, emitting: false, rotate: { min: 0, max: 360 } };
    // Most of it bursts out and drops; a few stalks hang in the air and drift down.
    this.burst = scene.add.particles(0, 0, 'stalk', { ...stalk, speed: { min: 25, max: 105 }, gravityY: 230, lifespan: { min: 450, max: 800 } });
    this.drift = scene.add.particles(0, 0, 'stalk', {
      ...stalk, speedX: { min: -26, max: 26 }, speedY: { min: -42, max: -10 }, gravityY: 34, lifespan: { min: 1100, max: 1900 },
      rotate: { start: 0, end: 300 }, alpha: { start: 1, end: 0, ease: 'Cubic.easeIn' },
    });
  }

  get here() { return this.dir !== 0; }

  /** Stand it at x, facing `dir`. */
  stand(x, dir) {
    Object.assign(this, { x, dir, lean: 0, swing: 0, hop: 0, rise: 0, away: null });
  }

  dismiss() {
    this.dir = 0;
    this.away = null;
    [this.shadow, this.body, this.helm].forEach((o) => o.setVisible(false));
  }

  /** Somebody has a rope on it. */
  drag() { if (this.here && this.away === null) this.away = 0; }

  /** Struck: 0 low, 1 mid, 2 high. `force` is 1 for an ordinary thrust. */
  hit(height, force = 1) {
    const { x, dir } = this, y = this.y - [8, 15, 24][height];
    this.swing += [2.2, 3.2, 4][height] * force;
    if (height === 2) this.rise = 1.5 * force;
    // Out of the front where the point went in, and a puff from the back.
    this.burst.setEmitterAngle(dir > 0 ? { min: -75, max: 15 } : { min: 165, max: 255 });
    this.burst.explode(Math.round([5, 9, 7][height] * force), x + dir * 5, y);
    this.burst.setEmitterAngle(dir > 0 ? { min: 170, max: 235 } : { min: -55, max: 10 });
    this.burst.explode(Math.round(4 * force), x - dir * 5, y);
    this.drift.explode(Math.round(3 * force), x, y - 2);
    this.scene.ground.splash(x + dir * 8, Math.round(3 * force), 16, STRAW);
  }

  draw(ticks) {
    if (!this.here) return;
    for (let i = 0; i < ticks; i++) {
      // A stiff post in soft ground: it rocks back, and settles.
      this.swing = (this.swing - this.lean * 0.09) * 0.9;
      this.lean += this.swing;
      this.rise -= 0.16;
      this.hop = Math.max(0, this.hop + this.rise);
      if (this.hop === 0) this.rise = 0;
      if (this.away !== null) this.away++;
    }
    let { x } = this, tip = this.lean;
    if (this.away !== null) {
      const t = this.away;
      if (t > LEAVE) { this.dismiss(); return; }
      tip = 86 * Math.min(1, t / 14) ** 2;
      x -= this.dir * Math.max(0, t - 14) ** 2 * 0.22;
      if (ticks && t > 14) {
        this.scene.dust.explode(1, x, this.y - 1);
        if (t % 4 === 0) this.scene.ground.drop(x, 6, STRAW);
      }
    }
    const a = -this.dir * tip * Math.PI / 180, up = 22 + this.hop;
    this.shadow.setPosition(x, this.y).setVisible(true);
    this.body.setPosition(x, this.y).setFlipX(this.dir > 0).setRotation(a).setVisible(true);
    this.helm.setPosition(x + Math.sin(a) * up, this.y - Math.cos(a) * up).setFlipX(this.dir > 0).setRotation(a * 1.3).setVisible(true);
  }
}
