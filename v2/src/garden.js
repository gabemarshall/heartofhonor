// What lives in the old master's garden (realms/yard.js): sparrows on the rail, which do not care for the sound of sticks and are back before long, and a knight's
// helmet, left there for as long as the lesson lasts. Only to look at and listen to.
import { span } from './view.js';

const SPARROW = [
  ['......', '...bb.', 'tbbbek', '.bww..', '..l...'],
  ['......', '......', 'tbbb..', '.bwbb.', '..l.ek'],
  ['.bb...', '..bbb.', 'tbbbek', '..ww..', '......'],
  ['......', '...bb.', 'tbbbek', '.bbw..', '.bb...'],
];
const DYE = { b: '#7c5c44', t: '#54402f', w: '#d8c8b0', e: '#2c2420', k: '#d8a850', l: '#54402f' };
const [SIT, PECK, UP, DOWN] = [0, 1, 2, 3];
const PERCHES = [10, 58, 106, 178, 226, 298];  // along the street, on the posts nearest these
const HELMET = 82;
const POSTS = 24;                              // from one post of the rail to the next: paintRail in village.js

export class Garden {
  constructor(scene, groundY) {
    const [start] = span('town'), post = (x) => start + 9 + Math.round((x - start - 9) / POSTS) * POSTS;
    Object.assign(this, { scene, top: groundY - 13, clock: 0, song: 200 });
    const tex = scene.textures.createCanvas('sparrow', 24, 5), c = tex.getContext();
    SPARROW.forEach((rows, f) => { rows.forEach((row, y) => [...row].forEach((k, x) => { if (k !== '.') { c.fillStyle = DYE[k]; c.fillRect(f * 6 + x, y, 1, 1); } })); tex.add(f, 0, f * 6, 0, 6, 5); });
    tex.refresh();
    this.posts = PERCHES.map(post);
    this.birds = [0, 2, 3, 5].map((i, n) => ({ at: i, x: this.posts[i], y: this.top, vx: 0, vy: 0, does: 'sit', t: n * 40, next: 60 + n * 70, left: n % 2 === 0, img: scene.add.image(0, 0, 'sparrow', SIT).setOrigin(0.5, 1) }));
    const { start: from, ticks } = scene.cache.json.get('moves').moves.helmet;
    this.helmet = scene.add.sprite(post(HELMET), this.top + 1, 'red_moves', from + ticks.length).setOrigin(0.5, 34 / 44).setVisible(false);
  }

  /** A crack of wood. `loud`: 0 to 1, how likely each of them is to have had enough. */
  startle(loud) {
    for (const b of this.birds) {
      if (b.does !== 'sit' || Math.random() > loud) continue;
      const way = Math.random() < 0.5 ? -1 : 1;
      Object.assign(b, { does: 'fly', t: -Math.floor(Math.random() * 10), vx: way * (0.9 + Math.random() * 0.8), vy: -0.7 - Math.random() * 0.5, left: way < 0 });
    }
  }

  step(b) {
    b.t++;
    if (b.does === 'sit') {
      if (b.t < b.next) return;
      Object.assign(b, { t: 0, next: 50 + Math.random() * 260 });
      if (Math.random() < 0.5) b.left = !b.left; else b.pecks = 14;
      return;
    }
    if (b.does === 'fly') {
      if (b.t < 0) return;
      b.x += b.vx; b.y += b.vy;
      b.vy = Math.max(-1.6, b.vy - 0.012);
      if (b.y < -12) Object.assign(b, { does: 'gone', t: 0, next: 420 + Math.random() * 900 });
      return;
    }
    if (b.does === 'gone') { // back to a post that nobody else has
      if (b.t < b.next) return;
      const free = this.posts.map((_, i) => i).filter((i) => !this.birds.some((o) => o !== b && o.at === i && o.does !== 'gone'));
      b.at = free[Math.floor(Math.random() * free.length)] ?? b.at;
      const way = Math.random() < 0.5 ? -1 : 1;
      Object.assign(b, { does: 'land', x: this.posts[b.at] + way * 90, y: this.top - 90, left: way > 0 });
      return;
    }
    const dx = this.posts[b.at] - b.x, dy = this.top - b.y, d = Math.hypot(dx, dy), pace = Math.min(1.3, 0.35 + d / 40);
    if (d < 1.5) { Object.assign(b, { does: 'sit', x: this.posts[b.at], y: this.top, t: 0, next: 80 }); return; }
    b.x += dx / d * pace; b.y += dy / d * pace;
  }

  /** `lesson`: whether there is one on. */
  draw(ticks, lesson) {
    this.clock += ticks;
    this.helmet.setVisible(lesson);
    for (const b of this.birds) {
      for (let i = 0; i < ticks; i++) this.step(b);
      if (b.pecks > 0) b.pecks -= ticks;
      const flying = b.does === 'fly' ? b.t >= 0 : b.does === 'land';
      b.img.setVisible(b.does !== 'gone').setPosition(Math.round(b.x), Math.round(b.y)).setFlipX(b.left).setFrame(flying ? (Math.floor(this.clock / 4) % 2 ? UP : DOWN) : b.pecks > 0 ? PECK : SIT);
    }
    // They only sing when it is quiet enough to stay.
    if ((this.song -= ticks) > 0) return;
    this.song = 160 + Math.random() * 420;
    if (this.birds.some((b) => b.does === 'sit')) this.scene.sfx.chirp();
  }
}
