// What an arcade cabinet does with nobody at it: wait on the title, show the game off for a while, and wait again.

const SECOND = 1000;
const FIRST = 20 * SECOND;    // on the title before the first show
const AGAIN = 45 * SECOND;    // and between one and the next
const LEFT = 90 * SECOND;     // on a menu, before whoever it was must have walked away
const MENUS = ['main', 'more', 'options', 'credits', 'story', 'map', 'practice', 'fallen'];

export class Attract {
  constructor() {
    this.still = 0;   // how long nobody has touched anything
    this.shows = 0;   // how many have been given since somebody last did
  }

  touched() { this.still = this.shows = 0; }

  /** `page` is the screen that is open. Says what should happen now: 'show', 'title', or null. */
  tick(ms, page) {
    if (page !== this.page) { this.page = page; this.still = 0; }
    this.still += ms;
    if (page === 'title' && this.still >= (this.shows ? AGAIN : FIRST)) { this.still = 0; this.shows++; return 'show'; }
    if (MENUS.includes(page) && this.still >= LEFT) { this.still = 0; return 'title'; }
    return null;
  }
}

/** What the title says, for whatever they have in their hands. */
export const INVITES = {
  keys: { start: 'Press Any Key', help: 'H  How to Play' },
  pad: { start: 'Press Start', help: 'Select  How to Play' },
  touch: { start: 'Tap to Play', help: 'How to Play' },
};
