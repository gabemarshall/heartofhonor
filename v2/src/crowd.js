// Knights waiting their turn, standing behind the fight and following it.
import { outfit } from './livery.js';

const SPOTS = [104, 216];
const SHADE = 0x9a8fb4;       // dusk, so nobody mistakes them for a fighter
const REST = 4;               // the last victory frame: upright, spear planted
const CHEER = [1, 2, 2, 1, 2, 2, 1]; // victory frames, for a raised spear
const BEAT = 7;               // ticks per frame of a cheer

export class Crowd {
  constructor(scene, groundY) {
    const { moves, spears } = scene.cache.json.get('moves');
    const { start, ticks } = moves.victory;
    this.frame = (i) => start + ticks.length + i; // at middle height
    this.spears = spears;
    this.y = groundY - 7;
    this.clock = 0;
    this.people = SPOTS.map((x) => ({
      x,
      cheer: -1, // ticks into a cheer, below zero while waiting to start one
      cheering: false,
      shadow: scene.add.rectangle(x, this.y, 16, 2, 0x000000, 0.3).setVisible(false),
      spear: scene.add.image(0, 0, 'spear').setTint(SHADE).setVisible(false),
      body: scene.add.sprite(x, this.y, 'red_moves', 0).setOrigin(0.5, 1).setTint(SHADE).setVisible(false),
    }));
  }

  /** Who is watching, as liveries. */
  seat(liveries) {
    this.people.forEach((p, i) => {
      p.livery = liveries[i];
      p.cheering = false;
      const here = p.livery !== undefined;
      [p.shadow, p.spear, p.body].forEach((o) => o.setVisible(here));
      if (here) p.body.setTexture(outfit(p.livery, 0).moves);
    });
    this.draw(0, 160);
  }

  /** Something worth shouting about. They do not all shout at once. */
  cheer() {
    this.people.forEach((p, i) => {
      if (p.cheering) return;
      p.cheering = true;
      p.cheer = -(3 + i * 6 + Math.floor(Math.random() * 8));
    });
  }

  /** `at` is where the fight is, so they can face it. */
  draw(ticks, at) {
    for (const p of this.people) {
      if (p.livery === undefined) continue;
      if (p.cheering) p.cheer += ticks;
      const step = Math.floor(p.cheer / BEAT);
      if (step >= CHEER.length) p.cheering = false;
      const frame = this.frame(p.cheering && step >= 0 ? CHEER[step] : REST);
      if (Math.abs(at - p.x) > 10) p.dir = at > p.x ? 1 : -1; // no dithering when it is right in front
      const { dir = 1 } = p;
      const [sx, sy] = this.spears[frame];
      p.body.setFrame(frame).setFlipX(dir < 0);
      p.spear.setPosition(p.x + sx * dir, this.y + sy).setAngle(-90);
    }
  }
}
