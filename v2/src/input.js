// Keyboard + gamepads, read once per combat tick.
// Held: left/right, and upHeld (which aims a throw). Pressed (true for one tick): up/down/dodge.
// Double-tapping left or right is a sprint that way.
// Attack is a count, so fast tapping survives a low frame rate.

import { PHONE } from './phone.js';
import { PAD, RIGHT, Seats } from './seats.js';

const KEYS = [
  { KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', KeyC: 'attack', KeyV: 'dodge', KeyE: 'dodge', KeyF: 'cry' },
  { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyM: 'attack', KeyN: 'dodge', Period: 'cry' },
];
const SYSTEM = { Enter: 'start', Space: 'start', Escape: 'pause', KeyP: 'pause', Digit0: 'mute', Digit1: 'one', Digit2: 'two', Digit3: 'online', KeyJ: 'join', KeyH: 'help', KeyT: 'talk', KeyK: 'keep', Digit8: 'reel', Digit9: 'record', ArrowLeft: 'left', ArrowRight: 'right', KeyA: 'left', KeyD: 'right' };

const DOUBLE = 220;   // ms between the two taps of a sprint

/** Remembers one player's direction taps: call with each press, and it says when two make a sprint. */
export function doubleTap() {
  let last = null;
  let at = -Infinity;
  return (action, now) => {
    const twice = action === last && now - at <= DOUBLE;
    last = twice ? null : action; // a third tap starts over
    at = now;
    return twice ? (action === 'right' ? 1 : -1) : 0;
  };
}

export class Controls {
  constructor() {
    this.seats = new Seats(); // whose hands are on what
    this.held = [new Set(), new Set()];
    this.pressed = [new Set(), new Set()];
    this.attacks = [0, 0];
    this.taps = [doubleTap(), doubleTap()];
    this.sprint = [0, 0];
    this.system = new Set();
    this.padState = [{}, {}];
    this.device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'; // what was used last: 'keys', 'pad' or 'touch'
    window.addEventListener('touchstart', () => { this.device = 'touch'; }, { passive: true });

    // 'any' is for a title that wants nothing in particular. Taps on what lies over the game are not for it.
    window.addEventListener('pointerdown', (e) => { if (!e.target.closest?.('#lobby,#chat,#cheer,#home,#turn,#touch')) ['any', 'tap'].forEach((k) => this.system.add(k)); });

    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.isTrusted) this.device = 'keys'; // the touch buttons press keys too
      const known = this.route(e.code, (i, action) => {
        if (!e.repeat && this.seats.used(i, performance.now())) this.press(this.seats.of[i], action);
      });
      if (known) e.preventDefault();
      if (!e.repeat && SYSTEM[e.code]) this.system.add(SYSTEM[e.code]);
      if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !/^(Meta|Control|Alt|Shift|F\d|Tab|CapsLock)/.test(e.code)) this.system.add('any');
      KEYS.forEach((map, i) => map[e.code] && this.held[i].add(e.code));
    });
    window.addEventListener('keyup', (e) => this.held.forEach((h) => h.delete(e.code)));
    window.addEventListener('blur', () => {
      this.held.forEach((h) => h.clear());
      this.system.add('blur');
    });
  }

  press(i, action) {
    if (action === 'attack') this.attacks[i]++;
    else if (action === 'left' || action === 'right') this.sprint[i] = this.taps[i](action, performance.now()) || this.sprint[i];
    else this.pressed[i].add(action);
  }

  /** Forget every key that is down, and anything pressed but not yet acted on. */
  release() {
    this.held.forEach((h) => h.clear());
    [0, 1].forEach((i) => this.take(i));
  }

  /** Sprint now, without the double tap: 1 is right, -1 left. */
  dash(i, way) {
    this.sprint[i] = way;
    this.taps[i] = doubleTap(); // so that the push that made it is not half of another
  }

  route(code, fn) {
    let known = code in SYSTEM;
    KEYS.forEach((map, i) => {
      if (map[code]) { fn(i, map[code]); known = true; }
    });
    return known;
  }

  /** First pad is player 1, second is player 2. A/X attack, B/Y dodge, Start pauses, or chooses in a menu, and Select is the help. */
  pollPads() {
    const pads = [...(navigator.getGamepads?.() ?? [])].filter(Boolean).slice(0, 2);
    pads.forEach((pad, i) => {
      const down = (n) => !!pad.buttons[n]?.pressed, src = PAD + i, { seats } = this;
      const [ax = 0, ay = 0] = pad.axes;
      const now = {
        left: down(14) || ax < -0.4, right: down(15) || ax > 0.4,
        up: down(12) || ay < -0.6, down: down(13) || ay > 0.6,
        attack: down(0) || down(2), dodge: down(1) || down(3), cry: down(4), padstart: down(9), help: down(8),
      };
      for (const k of ['up', 'down', 'left', 'right', 'attack', 'dodge', 'cry']) {
        if (now[k] && !this.padState[i][k] && seats.used(src, performance.now())) this.press(seats.of[src], k);
      }
      if (Object.keys(now).some((k) => now[k] && !this.padState[i][k])) this.device = 'pad';
      if (now.padstart && !this.padState[i].padstart && !seats.used(src, performance.now())) { // somebody else's
        this.joining = src;
        this.system.add('join');
        this.padState[i] = now;
        return;
      }
      for (const k of ['padstart', 'help', 'left', 'right']) if (now[k] && !this.padState[i][k]) this.system.add(k);
      if (Object.keys(now).some((k) => k !== 'help' && now[k] && !this.padState[i][k])) this.system.add('any');
      this.padState[i] = now;
    });
    for (let i = pads.length; i < 2; i++) this.padState[i] = {};
  }

  /** How a second player could join in: 'pad', 'keys', or null. A phone has one pair of thumbs, so there it takes a gamepad. */
  get spare() {
    const pads = [...(navigator.getGamepads?.() ?? [])].filter(Boolean).slice(0, 2).length, { hand } = this.seats;
    if (pads > (hand !== null && hand >= PAD ? 1 : 0)) return 'pad';
    return !PHONE || this.device === 'keys' ? 'keys' : null;
  }

  /** Lets in whoever asked to. */
  join() {
    this.seats.join(this.joining ?? RIGHT);
    this.joining = null;
    this.release();
  }

  /** The input for one tick; clears the presses it returns. */
  take(i) {
    const { seats } = this, theirs = [0, 1].filter((k) => seats.of[k] === i && seats.heeds(k)), pads = [0, 1].filter((k) => seats.of[PAD + k] === i && seats.heeds(PAD + k));
    const holding = (action) => theirs.some((k) => [...this.held[k]].some((code) => KEYS[k][code] === action)) || pads.some((k) => !!this.padState[k][action]);
    const p = this.pressed[i];
    const input = {
      left: holding('left'), right: holding('right'),
      up: p.has('up'), down: p.has('down'), attack: this.attacks[i], dodge: p.has('dodge'), cry: p.has('cry'), sprint: this.sprint[i],
      upHeld: holding('up'),
    };
    p.clear();
    this.attacks[i] = 0;
    this.sprint[i] = 0;
    return input;
  }

  /** Forget who had what. */
  settle() { this.seats.reset(); this.joining = null; }

  takeSystem() {
    const s = new Set(this.system);
    this.system.clear();
    return s;
  }
}
