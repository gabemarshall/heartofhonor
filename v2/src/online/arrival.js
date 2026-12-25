// A challenger has come. Before the fight, everyone sees the same short scene: whoever was waiting goes to their mark, and the other
// walks in. Nothing of the fight itself has begun, so it takes the same time on both machines and neither gets a head start.
import { Duel } from '../combat.js';

export const ARRIVE = 130;    // ticks in all
const WALK = 100;             // ...of which this many are for walking
const OUTSIDE = 125;          // from their mark, a newcomer starts this much further out: past the edge of the picture

export class Arrival {
  /** `side`: which fighter this player is. `from`: where they stand, if they were here first; null if it is they who have just come. */
  constructor(side, from = null) {
    this.duel = new Duel({ wounds: true });
    this.duel.phase = 'arrive'; // only something to look at
    this.t = 0;
    this.side = side;
    this.here = from !== null;
    this.marks = this.duel.fighters.map((f) => f.x);
    const newcomer = this.here ? 1 - side : side;
    this.starts = this.duel.fighters.map((f, i) => (i === newcomer ? f.x - f.dir * OUTSIDE : from ?? f.x));
    this.place();
  }

  get done() { return this.t >= ARRIVE; }

  /** Each takes the whole walk at an even pace, but never dawdles. The picture follows whoever was here, and waits for the other. */
  place() {
    this.duel.fighters.forEach((f, i) => {
      const way = this.marks[i] - this.starts[i], far = Math.abs(way);
      const x = this.starts[i] + Math.sign(way) * Math.min(far, this.t * Math.max(0.875, far / WALK));
      f.walked += (x - f.x) * f.dir;
      f.x = x;
    });
    this.duel.eyes = this.marks.map((x, i) => (this.here && i === this.side ? this.duel.fighters[i].x : x));
  }

  step() {
    this.t++;
    this.place();
  }
}
