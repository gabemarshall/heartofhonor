// How a thumb on the glass becomes a knight's movements. No screen in here, so it can be tested: see test/stick.test.js.
//
// The middle of the stick is wherever the thumb comes down. Left and right walk for as long as they are held. Up and down are
// single steps of the spear, one for each push, as with a key; holding up goes on counting as held, which is how a throw is aimed.
// A flick, out and back or out and off, is a sprint.

export const STICK = {
  reach: 44,      // CSS pixels from the middle to the rim. A thumb that goes further drags the middle after it, so turning back is instant
  walk: 12,       // this far sideways to start walking...
  stop: 7,        // ...and back to this to stop
  step: 24,       // this far up or down to move the spear...
  rearm: 13,      // ...and back to this before it can move again
  steep: 0.75,    // a push only counts as up or down if it is at least this steep, as thumbs move in arcs
  flat: 0.35,     // and pushing nearly straight up or down is not walking
  flick: 32,      // a flick goes at least this far...
  out: 110,       // ...getting there within this many ms...
  flicked: 210,   // ...and is over within this many
};

export class Stick {
  constructor() { this.up(0); }

  /** What is held: { x: -1, 0 or 1, y: -1 (up), 0 or 1 }, and `flick`: -1 or 1 on the call that ends one. */
  get idle() { return { x: 0, y: 0, flick: 0 }; }

  down(x, y, t) {
    Object.assign(this, { on: true, cx: x, cy: y, x, y, hx: 0, hy: 0 });
    this.left(t);
    return { x: 0, y: 0, flick: 0 };
  }

  /** The thumb is at rest in the middle: whatever comes next is a new push. */
  left(t) { this.from = t; this.far = 0; this.quick = false; this.resting = true; }

  move(x, y, t) {
    if (!this.on) return this.idle;
    const s = STICK;
    let dx = x - this.cx, dy = y - this.cy;
    const far = Math.hypot(dx, dy);
    if (far > s.reach) {
      this.cx += dx * (1 - s.reach / far);
      this.cy += dy * (1 - s.reach / far);
      dx = x - this.cx;
      dy = y - this.cy;
    }
    Object.assign(this, { x, y });
    const wide = Math.abs(dx), tall = Math.abs(dy), way = Math.sign(dx);

    if (wide < (this.hx === way ? s.stop : s.walk) || wide < tall * s.flat) this.hx = 0;
    else this.hx = way;

    if (this.hy && (tall < s.rearm || Math.sign(dy) !== this.hy)) this.hy = 0;
    if (!this.hy && tall >= s.step && tall >= wide * s.steep) this.hy = Math.sign(dy);

    // A flick is judged when it is over, by how fast and how far it went.
    let flick = 0;
    if (wide >= s.walk && this.resting) { // a still thumb sends no word, so the last we heard may be long ago
      this.resting = false;
      this.from = Math.max(this.from, t - 34);
    }
    if (wide >= s.flick && !this.far && wide > tall) {
      this.far = way;
      this.quick = t - this.from <= s.out;
    }
    if (wide < s.walk) {
      flick = this.ended(t);
      this.left(t);
    }
    return { x: this.hx, y: this.hy, flick };
  }

  ended(t) { return this.far && this.quick && t - this.from <= STICK.flicked ? this.far : 0; }

  up(t) {
    const flick = this.on ? this.ended(t) : 0;
    Object.assign(this, { on: false, hx: 0, hy: 0, far: 0, quick: false });
    return { x: 0, y: 0, flick };
  }
}
