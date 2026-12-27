// The people along the King's road. They watch the tax cart being smashed (src/wagon.js), and when it is over they are across the fence after
// what was theirs. How they take it is up to how much of it there is. `looks` are those of the onlookers in village.js; these are the frames
// for when they are busy, drawn only when they are wanted.
import { LOOKS, SKIN, STREET } from './village.js';
import { pick } from './banter.js';

const DARK = '#24162b', FW = 26, FH = 34;
const [RUN, , , , STOOP, REACH, HOLD, JUMP, SULK, CARRY] = Array(14).keys(); // RUN and CARRY are four frames each
const TINT = 0xe4d8e4;
const PACE = { child: 1.75, child2: 1.8, elder: 0.8 };
const MOST = 13;

// By how much there was: nothing, a little, enough, a lot, all of it. It was theirs to begin with, and they are more thankful than pleased with themselves.
const SAID = [
  ['Nothing...', 'Not a penny.', 'Oh well.', 'You tried.', 'Thank you anyway.'],
  ['A penny!', 'Every bit helps.', 'Better than none.', 'Look under there!', 'I found one!'],
  ['Bread tonight!', 'This was ours!', 'Bless you!', 'That will help.', 'Bread for a week!', 'Over here!'],
  ['We can eat again!', "That's my rent!", 'This was ours!', 'Seed corn for spring!', 'Bless you, knight!', 'You did this for us?'],
  ["That's our winter!", 'My rent, all of it!', 'We can keep the farm!', 'You did this for us?', 'We will not forget!', 'Bless you, knight!'],
];
export const PEASANTS = SAID;
const RUNNING = ['The guards!', 'Run!', 'Leg it!', 'Horses!'];

function paint(scene, key, k) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: FW * 13, height: FH });
  const c = canvas.getContext('2d');
  const box = (color, x, y, w = 1, h = 1) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), w, h); };
  for (let f = 0; f < 13; f++) {
    const running = f < 4 || f >= CARRY, step = running ? (f < 4 ? f : f - CARRY) : 0, up = running && step % 2 ? 1 : f === JUMP ? 3 : 0;
    const foot = FH - up, left = f * FW + Math.floor((FW - k.wide) / 2), waist = foot - Math.round(k.tall * 0.38), neck = foot - k.tall + 5;
    const stride = running ? [4, 1, -4, -1][step] : 0;
    // legs, or a skirt that swings
    if (k.robe) {
      for (let y = waist; y < foot - 1; y++) { const q = (y - waist) / (foot - waist), swing = Math.round(stride * 0.5 * q); box(k.top, left - 1 + Math.min(0, swing), y, k.wide + 2 + Math.abs(swing), 1); }
      box(DARK, left + 1 + stride * 0.7, foot - 1, 2); box(DARK, left + k.wide - 3 - stride * 0.7, foot - 1, 2);
    } else for (const [at, way] of [[left, -1], [left + k.wide - 2, 1]]) for (let y = waist + 1; y < foot; y++) { const q = (y - waist) / (foot - waist); box(k.legs, at + stride * way * 0.6 * q + (running ? -way * (k.wide / 2 - 1) * (1 - q) * 0.6 : 0), y, 2, 1); }
    const head = (hx, hy) => {
      box(SKIN, hx, hy + 1, 4, 4); box(DARK, hx + 2, hy + 3);
      if (k.hair) { box(k.hair, hx, hy, 4, 2); box(k.hair, hx - 1, hy + 1, 1, 3); }
      if (k.hat === 'hood') { box(k.top, hx - 1, hy - 1, 6, 2); box(k.top, hx - 1, hy, 2, 5); }
      else if (k.hat === 'scarf') { box(k.scarf, hx - 1, hy, 5, 2); box(k.scarf, hx - 1, hy + 2, 1, 3); }
      else if (k.hat) { box(k.hat, hx - 2, hy + 1, 8, 1); box(k.hat, hx, hy - 1, 4, 2); }
    };
    const long = waist - neck;
    if (f === STOOP || f === REACH) { // bent double over it
      const low = f === REACH ? 2 : 0;
      for (let i = 0; i < long + 1; i++) box(i % 5 === 4 && k.apron ? k.apron : k.top, left + 1 + i, waist - 4 + Math.round(i * 0.35) + low, 1, 5);
      box('#00000044', left + 1, waist + low, long, 1);
      head(left + long + 1, waist - 3 + low);
      const hand = f === REACH ? foot - 2 : foot - 5;
      box(k.top, left + long - 1, waist + low, 1, Math.max(1, hand - waist - low)); box(SKIN, left + long - 1, hand, 2, 1);
      box(k.top, left + long - 3, waist + low, 1, Math.max(1, hand - waist - low - 1)); box(SKIN, left + long - 3, hand - 1, 1, 1);
      continue;
    }
    const lean = running ? 1 : 0;
    box(k.top, left + lean, neck, k.wide, long + 1);
    box('#00000044', left + lean + k.wide - 1, neck, 1, long);
    if (k.apron) box(k.apron, left + lean + 1, neck + 3, k.wide - 3, waist - neck);
    box(DARK, left + (lean >> 1), waist, k.wide, 1);
    head(left + Math.floor((k.wide - 4) / 2) + lean * 2, foot - k.tall + (f === SULK ? 1 : 0));
    const arm = (x, y, dx, dy, n) => { for (let i = 0; i < n; i++) box(k.top, x + dx * i, y + dy * i, 1, dy ? 1 : 2); box(SKIN, x + dx * n, y + dy * n, 1, 1); };
    if (f >= CARRY || f === JUMP) { arm(left - 1, neck, -0.3, -1, 5); arm(left + k.wide + lean, neck, 0.3, -1, 5); }
    else if (f === HOLD) { arm(left - 1, neck + 1, 0, 1, 5); arm(left + k.wide, neck, 0.4, -1, 5); box('#f0c850', left + k.wide + 2, neck - 7, 2, 2); box('#fff0a8', left + k.wide + 2, neck - 7); }
    else if (f === SULK) { arm(left - 1, neck + 1, 0, 1, 6); arm(left + k.wide, neck + 1, 0, 1, 6); }
    else { const s = stride > 0 ? 1 : -1; arm(left + 1, neck + 2, -0.7 * s, 0.7, 4); arm(left + k.wide, neck + 2, 0.7 * s, 0.7, 4); }
  }
  scene.textures.addSpriteSheet(key, canvas, { frameWidth: FW, frameHeight: FH });
}

export class Peasants {
  /** `box`: the container they go in. `wagon`: for the gold that is lying about. */
  constructor(scene, wagon, box, groundY) {
    Object.assign(this, { scene, wagon, box, y: groundY, people: [], t: 0 });
    for (const [name, look] of Object.entries(LOOKS)) if (!scene.textures.exists(`busy_${name}`)) paint(scene, `busy_${name}`, look);
  }

  destroy() {
    this.people.forEach((p) => { if (p.was?.sprite.active) p.was.sprite.setVisible(true); });
    Object.keys(LOOKS).forEach((name) => { if (this.scene.textures.exists(`busy_${name}`)) this.scene.textures.remove(`busy_${name}`); });
  }

  /** Over the fence with them all. `plenty`: 0 to 4, how much there is. `hurry`: the guards are coming, so nobody stops to dance. */
  rush(plenty, hurry) {
    const { scene } = this, off = scene.view.planes.town.x, { scroll } = scene.view;
    Object.assign(this, { plenty, hurry });
    for (const f of scene.village.folk) {
      const x = f.x + off;
      if (!f.here || x < scroll - 30 || x > scroll + 350) continue;
      f.sprite.setVisible(false);
      this.add(f.look, x, STREET, 6 + Math.random() * 50 * (1.4 - f.zeal), f);
    }
    // Word has got round, and the more there is the further it goes.
    const more = Math.min(MOST - this.people.length, 1 + plenty * 2), looks = Object.keys(LOOKS);
    for (let i = 0; i < more; i++) this.add(looks[(i * 3 + 1) % looks.length], i % 2 ? scroll + 336 + i * 7 : scroll - 16 - i * 7, 0, 40 + i * 16);
  }

  add(look, x, up, wait, was = null) {
    const sprite = this.scene.add.sprite(x, this.y - up, `busy_${look}`, SULK).setOrigin(0.5, 1).setTint(TINT);
    this.box.add(sprite);
    const lie = Math.random() * 3 - 1;
    this.people.push({ sprite, look, was, x, up, lie, wait, t: 0, does: up ? 'climb' : 'seek', gone: Math.random() * 20, pace: (PACE[look] ?? 1.3) * (0.9 + Math.random() * 0.25), purse: 0, looked: 0, dir: 1 });
  }

  /** The nearest gold that nobody else is after. */
  spy(p) {
    let best = null, near = 1e9;
    for (const b of this.wagon.bits) {
      if (!b.gold || b.after || !b.still) continue;
      const d = Math.abs(b.x - p.x) + Math.random() * 14;
      if (d < near) { near = d; best = b; }
    }
    return best;
  }

  /** Somewhere to stand: spread along the road, and out of the way of the words in the middle. */
  room(p) {
    const { scroll } = this.scene.view, spots = [18, 288, 44, 262, 70, 238, 96, 304, 212, 31, 275, 57, 250].map((x) => scroll + x);
    const free = spots.filter((x) => !this.people.some((q) => q !== p && q.stand === x));
    return free.reduce((a, b) => (Math.abs(a - p.x) <= Math.abs(b - p.x) ? a : b), free[0] ?? p.x);
  }

  say(p, lines) {
    const { scene } = this, off = scene.view.planes.town.x;
    if (scene.speech.filter((s) => s.by).length > 1 || scene.speech.some((s) => s.by && Math.abs(s.by.x - p.x + off) < 80)) return;
    scene.say(pick(lines, Math.random()), { by: { x: p.x - off, y: this.y - (this.hurry ? 28 : 0) }, lasts: 85 });
  }

  /** The guards are in sight. Some go down the road, and some back over the fence, but nobody goes past them. */
  scatter() {
    this.fled = true;
    this.people.forEach((p, i) => {
      const { scroll } = this.scene.view;
      if (p.x < scroll - 8 || p.x > scroll + 328) { p.does = 'watch'; return; }  // nor had they, and there they stay
      if (p.up === STREET) { p.does = 'watch'; return; } // they had not come over yet, and now they will not
      Object.assign(p, { does: 'fright', t: 0, wait: Math.floor(Math.random() * 26), over: i % 3 !== 0 || p.x > this.wagon.middle, up: 0 });
    });
    const loud = this.people.find((p) => p.does === 'fright');
    if (loud) this.say(loud, RUNNING);
  }

  step(p) {
    if (p.wait > 0) { p.wait--; return; }
    p.t++;
    const go = (x, fast = 1) => {
      const d = x - p.x;
      if (Math.abs(d) < 2) return true;
      p.dir = Math.sign(d);
      p.x += p.dir * Math.min(Math.abs(d), p.pace * fast);
      p.gone += fast;
      return false;
    };
    const to = (does) => { p.does = does; p.t = 0; };
    const { scene } = this, middle = this.wagon.middle;
    switch (p.does) {
      case 'climb': { // a hand on the rail, and over
        const k = Math.min(1, p.t / 24);
        p.up = STREET * (1 - k) + Math.sin(k * Math.PI) * 12;
        p.x += Math.sign(middle - p.x) * 0.5;
        p.dir = Math.sign(middle - p.x) || 1;
        if (k < 1) return;
        p.up = 0;
        scene.dust.explode(3, p.x, this.y - 1);
        to('seek');
        break;
      }
      case 'seek': {
        if (!p.want || p.want.taken) {
          p.want = this.spy(p);
          if (p.want) p.want.after = p;
          else if (p.looked < 2 && !p.purse) { p.want = { x: middle + (Math.random() - 0.5) * 100, none: true }; p.looked++; }
          else { p.stand = this.room(p); to('settle'); break; }
        }
        // An arm's length short of it, from whichever side they are on.
        if (Math.abs(p.want.x - p.x) <= 7 || go(p.want.x)) { p.dir = Math.sign(p.want.x - p.x) || p.dir; to('stoop'); }
        break;
      }
      case 'stoop':
        if (p.t === 13 && !p.want.none) {
          const got = this.wagon.take(p.want);
          if (got) { p.purse += got; this.wagon.jingle(1 + got); }
        }
        if (p.t < (this.hurry ? 20 : 26)) return;
        if (p.purse && p.t < 48 && !p.shown) return; // look at that!
        if (Math.random() < 0.35) this.say(p, SAID[this.plenty]);
        p.shown = true;
        p.want = null;
        to('seek');
        break;
      case 'settle': // whatever is left is wood, and wood is worth having
        if (!p.load && !p.tried) {
          p.tried = true;
          const plank = Math.random() < 0.45 && this.wagon.lift(p.x);
          if (plank) p.load = plank;
        }
        if (go(p.stand)) { p.dir = Math.sign(scene.duel.fighters[0].x - p.x) || 1; to('done'); if (Math.random() < 0.5) this.say(p, SAID[this.plenty]); }
        break;
      case 'done':
        if (p.t % 25 === 0 && (p.want = this.spy(p))) { p.want.after = p; p.stand = null; p.up = 0; to('seek'); break; } // there is one more
        if (p.t % 210 === 209 && Math.random() < 0.4) this.say(p, SAID[this.plenty]);
        p.up = this.glad(p) ? Math.max(0, Math.sin((p.t + p.gone) / 5)) * (2 + this.plenty) : 0;
        break;
      case 'fright': // a look down the road, and then they are off
        p.dir = 1;
        if (p.t > 14) to(p.over ? 'vault' : 'flee');
        break;
      case 'vault': {
        const k = Math.min(1, p.t / 22);
        p.dir = -1;
        p.x -= 0.6;
        p.up = STREET * k + Math.sin(k * Math.PI) * 12;
        if (k === 1) { p.up = STREET; to('flee'); }
        break;
      }
      case 'flee': go(scene.view.scroll - 60, 1.35); break;
      case 'watch': p.dir = 1; break;
      default:
    }
  }

  /** Jumping for joy, just now: the richer the more often. */
  glad(p) { return p.purse > 0 && this.plenty > 1 && Math.floor((p.t + p.gone * 9) / 60) % 6 < this.plenty; }

  frame(p) {
    const beat = (n) => Math.floor(p.gone / n) % 4;
    if (p.does === 'stoop') return p.t < 6 ? STOOP : p.t < 17 ? REACH : p.t < 24 || !p.purse || p.shown ? STOOP : HOLD;
    if (p.does === 'fright' || p.does === 'watch') return SULK;
    if (p.does === 'vault') return JUMP;
    if (p.does === 'climb') return p.wait > 0 ? SULK : JUMP;
    if (p.does === 'done') {
      if (p.load) return CARRY + 1;
      if (this.glad(p)) return JUMP;
      return p.purse && Math.floor((p.t + p.gone * 9) / 70) % 3 === 0 ? HOLD : SULK;
    }
    if (p.wait > 0) return SULK;
    return (p.load ? CARRY : RUN) + beat(5);
  }

  draw(ticks) {
    for (let i = 0; i < ticks; i++) { this.t++; this.people.forEach((p) => this.step(p)); }
    for (const p of this.people) {
      const x = Math.round(p.x), y = Math.round(this.y - p.up + (p.up ? 0 : p.lie));
      p.sprite.setPosition(x, y).setFlipX(p.dir < 0).setFrame(this.frame(p));
      // Disappointment is a slow shake of the head.
      if (p.does === 'done' && this.plenty < 2 && !p.purse) p.sprite.setFlipX(Math.floor((p.t + p.gone * 7) / 34) % 4 === 1 ? p.dir > 0 : p.dir < 0);
      p.load?.img.setPosition(x, y - LOOKS[p.look].tall - 4).setAngle(p.dir * 4);
    }
  }
}
