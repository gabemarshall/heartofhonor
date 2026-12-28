// The marshal of the lists. When a fight cannot go on he runs in, calls a halt and stands between them; when it can, he sends
// them back to it and gets out of the way. Real tournaments had one, and he was as likely to stop a bout over a loose strap.
// Only for show: the fight itself has already stopped, or not yet started again.

const DYE = { H: '#3a2a4a', h: '#4d3a60', f: '#f7c28c', e: '#2a1a20', b: '#e6e2ea', p: '#e9e2c8', q: '#c4b892', g: '#d9a02e', r: '#a8322a', k: '#2a1c22', s: '#6b4a34' };
const BODY = [
  '...HHH.....', '..HHHHH....', '.hhhhhhh...', '...ffe.....', '...ffff....', '...bbb.....', '....bb.....',
  '..prrrp....', '.pprgrpp...', '.pprgrpp...', '.pprrrpp...', '.ppprppp...', '..pprpp....', '..kkgkk....',
  '..pprpp....', '..pprpp....', '..pprpp....', '..qprpq....', '..qqrqq....', '..qqrqq....', '...qqq.....',
];
const LEGS = [
  ['...k..k....', '...k..k....', '...k..k....', '...ss.ss...'],
  ['...k..k....', '..k....k...', '.k......k..', '.ss.....ss.'],
  ['....kk.....', '....kk.....', '...k.k.....', '...s.ss....'],
];
// Each pose: legs, where the hands are, and the two ends of the staff, all from his left shoulder.
const POSES = {
  stand: { legs: 0, left: [-2, 8], right: [10, 3], staff: [[10, -12], [10, 16]] },
  run0: { legs: 1, left: [-4, 5], right: [10, 2], staff: [[8, -13], [12, 13]] },
  run1: { legs: 2, left: [1, 7], right: [9, 3], staff: [[7, -12], [11, 14]] },
  shout: { legs: 0, left: [-4, 6], right: [10, -7], staff: [[4, -18], [15, 3]] },
  part: { legs: 0, left: [-9, 0], right: [15, 0], staff: [[15, -14], [15, 13]] },
  look: { legs: 0, left: [3, -5], right: [10, 3], staff: [[10, -12], [10, 16]] },
  // announcing somebody: a hand out towards them, and the other cupped to his mouth
  call0: { legs: 0, left: [-9, -1], right: [6, -5], staff: [[-2, -14], [-2, 14]] },
  call1: { legs: 0, left: [-9, -3], right: [6, -5], staff: [[-2, -14], [-2, 14]] },
  onward: { legs: 1, left: [-3, 6], right: [12, 5], staff: [[4, 3], [24, 9]] },
};
const FRAMES = Object.keys(POSES);
const W = 44, H = 46, OX = 14, OY = 20;   // frame size, and where the body starts in it
const RUN = 2.6, LEAVE = 2;               // pixels a tick

const line = ([x0, y0], [x1, y1]) => {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  return Array.from({ length: n + 1 }, (_, i) => [Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n)]);
};

function paint(scene) {
  const tex = scene.textures.createCanvas('marshal', W * FRAMES.length, H);
  const c = tex.getContext();
  FRAMES.forEach((name, k) => {
    const { legs, left, right, staff } = POSES[name];
    const dot = (x, y, dye) => { c.fillStyle = DYE[dye]; c.fillRect(k * W + OX + x, OY + y, 1, 1); };
    const arm = (from, to) => { line(from, to).forEach(([x, y]) => { dot(x, y, 'q'); dot(x, y + 1, 'q'); }); dot(...to, 'f'); };
    const from = 8; // the shoulders' row
    arm([1, from], [left[0], left[1] + from]);
    [...BODY, ...LEGS[legs]].forEach((row, y) => [...row].forEach((ch, x) => ch !== '.' && dot(x, y, ch)));
    const shaft = line(...staff.map(([x, y]) => [x, y + from]));
    shaft.forEach(([x, y], i) => dot(x, y, i < 3 ? 'g' : 's'));
    arm([7, from], [right[0], right[1] + from]);
    if (name === 'look') dot(left[0], left[1] + from, 'f');
    tex.add(k, 0, k * W, 0, W, H);
  });
  tex.refresh();
}

export class Marshal {
  constructor(scene, groundY) {
    this.scene = scene;
    this.y = groundY - 3;
    paint(scene);
    this.shadow = scene.add.rectangle(0, this.y, 14, 2, 0x000000, 0.35).setVisible(false);
    this.sprite = scene.add.sprite(0, this.y, 'marshal', 0).setOrigin((OX + 5) / W, 1).setVisible(false);
    this.dismiss();
  }

  get here() { return this.act !== null; }

  /** On his way to stop them, or doing it. */
  get stopping() { return this.act === 'come' || this.act === 'stand'; }

  /** Run in and stop them. */
  halt() {
    if (this.act === 'come' || this.act === 'stand') return;
    if (!this.here) this.fresh = true; // comes in from whichever edge of the picture is nearer
    this.act = 'come';
    this.t = 0;
  }

  /** Send them back to it. */
  resume() {
    if (!this.here) return;
    this.act = 'send';
    this.t = 0;
  }

  /** Already standing between them, to say who they are. */
  call() { Object.assign(this, { act: 'call', t: 0, side: null, placed: false, fresh: false }); }

  /** By the side of the field, at `x`, with something to say to whoever is alone there. */
  attend(x) { Object.assign(this, { act: 'call', t: 0, side: null, placed: true, fresh: false, x: Math.round(x) }); }

  /** A word about one of them: 0 on the left, 1 on the right. */
  name(side) { if (this.act === 'call') Object.assign(this, { side, t: 0 }); }

  /** That is all, and he gets out of the way. */
  leave() {
    if (this.act !== 'call') return;
    this.from = Math.random() < 0.5 ? -1 : 1;
    Object.assign(this, { act: 'send', t: 34 });
  }

  dismiss() {
    this.act = null;
    this.t = this.x = 0;
    this.sprite.setVisible(false);
    this.shadow.setVisible(false);
  }

  /** `mid` is halfway between the fighters; `left` and `right` the edges of the picture. */
  draw(ticks, mid, left, right) {
    if (!this.here) return;
    if (this.fresh) {
      this.fresh = false;
      this.from = mid - left < right - mid ? -1 : 1;
      this.x = this.from < 0 ? left - 14 : right + 14;
    }
    this.t += ticks;
    const { t } = this;
    const running = Math.floor(t / 5) % 2 ? 'run0' : 'run1';
    let pose = 'stand', facing = 1;
    if (this.act === 'call') {
      if (!this.placed) { this.placed = true; this.x = mid; }
      if (this.side !== null) { pose = t < 110 && Math.floor(t / 9) % 2 ? 'call1' : 'call0'; facing = this.side === 0 ? 1 : -1; }
    } else if (this.act === 'come') {
      const off = mid - this.x;
      facing = Math.sign(off) || 1;
      this.x += facing * Math.min(Math.abs(off), RUN * ticks);
      pose = running;
      if (this.x === mid) { this.act = 'stand'; this.t = 0; }
    } else if (this.act === 'stand') {
      pose = t < 26 ? 'shout' : t < 170 ? 'part' : (t % 260) < 90 ? 'look' : (t % 260) < 180 ? 'stand' : 'part';
      facing = t > 170 && Math.floor(t / 90) % 2 ? -1 : 1;
    } else if (t < 34) pose = t < 14 ? 'shout' : 'onward';
    else {
      facing = this.from;
      this.x += facing * LEAVE * ticks;
      pose = running;
      if (this.x < left - 20 || this.x > right + 20) { this.dismiss(); return; }
    }
    const x = Math.round(this.x);
    this.shadow.setPosition(x, this.y).setVisible(true);
    this.sprite.setPosition(x, this.y).setFrame(FRAMES.indexOf(pose)).setFlipX(facing < 0).setVisible(true);
  }
}
