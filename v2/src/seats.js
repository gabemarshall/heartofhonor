// Who holds what, when people share one machine. There are four things to play with: the two halves of the keyboard and two gamepads.
// Alone, all of them are yours, until somebody else picks one up and asks to join in.

export const LEFT = 0, RIGHT = 1, PAD = 2; // the halves of the keyboard, and the first gamepad; the second is PAD + 1
const IDLE = 4000;                         // ms without a press before somebody alone may be thought to have changed to something else

const board = (src) => src < PAD;

export class Seats {
  constructor() { this.reset(); }

  /** As it is when nobody has asked for anything else: the left half and the first pad are Red, the others Blue. */
  reset() {
    this.of = [0, 1, 0, 1]; // whose each of the four is
    this.alone = false;     // whether one person is playing the computer
    this.hand = null;       // ...and what they were last seen using
    this.last = 0;
  }

  /** Somebody is about to fight the computer. */
  solo(now) { const { seen = null } = this; this.reset(); Object.assign(this, { alone: true, hand: seen, last: now }); }

  mine(src) { return this.hand === null || this.hand === src || (board(src) && board(this.hand)); }

  /** Something was pressed on `src`. Says whether it counts: while somebody alone is busy with one thing, whoever is trying out another is not them. */
  used(src, now) {
    if (!this.alone) { this.seen = src; return true; }
    if (!this.mine(src) && now - this.last < IDLE) return false;
    this.hand = this.seen = src;
    this.last = now;
    return true;
  }

  /** Whether what is held down on `src` counts. */
  heeds(src) { return !this.alone || this.mine(src); }

  /** Somebody joins in, with `src`, and has the right-hand side. Whoever was there keeps what they had in their hands. */
  join(src) {
    const { hand } = this, me = hand ?? LEFT;
    this.alone = false;
    if (!board(src)) this.of = [0, 1, 2, 3].map((s) => (s === src ? 1 : 0));
    else if (board(me)) this.of = [Number(me !== LEFT), Number(me !== RIGHT), 0, 1];
    else this.of = [0, 1, 2, 3].map((s) => Number(s !== me));
  }

  /** What `side` has to play with, the likeliest first. */
  has(side) {
    const theirs = [LEFT, RIGHT, PAD, PAD + 1].filter((s) => this.of[s] === side);
    return side === 0 && theirs.includes(this.hand) ? this.hand : theirs[0];
  }
}
