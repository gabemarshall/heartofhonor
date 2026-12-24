// Keyboard + gamepads, read once per combat tick.
// Held: left/right, and throw (thrust and dodge together, or a pad's right shoulder). Pressed (true for one tick): up/down/dodge.
// Double-tapping left or right is a sprint that way.
// Attack is a count, so fast tapping survives a low frame rate.

const KEYS = [
  { KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', KeyC: 'attack', KeyV: 'dodge', KeyE: 'dodge' },
  { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyM: 'attack', KeyN: 'dodge' },
];
const SYSTEM = { Enter: 'start', Space: 'start', Escape: 'pause', KeyP: 'pause', Digit0: 'mute', Digit1: 'demo', Digit2: 'record', Digit3: 'reel', Digit4: 'online', ArrowLeft: 'left', ArrowRight: 'right', KeyA: 'left', KeyD: 'right' };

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
    this.held = [new Set(), new Set()];
    this.pressed = [new Set(), new Set()];
    this.attacks = [0, 0];
    this.taps = [doubleTap(), doubleTap()];
    this.sprint = [0, 0];
    this.system = new Set();
    this.padState = [{}, {}];

    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const known = this.route(e.code, (i, action) => {
        if (!e.repeat) this.press(i, action);
      });
      if (known) e.preventDefault();
      if (!e.repeat && SYSTEM[e.code]) this.system.add(SYSTEM[e.code]);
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

  route(code, fn) {
    let known = code in SYSTEM;
    KEYS.forEach((map, i) => {
      if (map[code]) { fn(i, map[code]); known = true; }
    });
    return known;
  }

  /** First pad is player 1, second is player 2. A/X attack, B/Y dodge, RB/RT throw, Start pauses. */
  pollPads() {
    const pads = [...(navigator.getGamepads?.() ?? [])].filter(Boolean).slice(0, 2);
    pads.forEach((pad, i) => {
      const down = (n) => !!pad.buttons[n]?.pressed;
      const [ax = 0, ay = 0] = pad.axes;
      const now = {
        left: down(14) || ax < -0.4, right: down(15) || ax > 0.4,
        up: down(12) || ay < -0.6, down: down(13) || ay > 0.6,
        attack: down(0) || down(2), dodge: down(1) || down(3), throw: down(5) || down(7), pause: down(9),
      };
      for (const k of ['up', 'down', 'left', 'right', 'attack', 'dodge']) {
        if (now[k] && !this.padState[i][k]) this.press(i, k);
      }
      for (const k of ['pause', 'left', 'right']) if (now[k] && !this.padState[i][k]) this.system.add(k);
      this.padState[i] = now;
    });
    for (let i = pads.length; i < 2; i++) this.padState[i] = {};
  }

  /** The input for one tick; clears the presses it returns. */
  take(i) {
    const holding = (action) => [...this.held[i]].some((code) => KEYS[i][code] === action) || !!this.padState[i][action];
    const p = this.pressed[i];
    const input = {
      left: holding('left'), right: holding('right'),
      up: p.has('up'), down: p.has('down'), attack: this.attacks[i], dodge: p.has('dodge'), sprint: this.sprint[i],
      throw: !!this.padState[i].throw || (holding('attack') && holding('dodge')),
    };
    p.clear();
    this.attacks[i] = 0;
    this.sprint[i] = 0;
    return input;
  }

  takeSystem() {
    const s = new Set(this.system);
    this.system.clear();
    return s;
  }
}
