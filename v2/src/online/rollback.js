// Rollback session. Knows nothing about sockets, Phaser or the screen.
//
// Every tick we save the duel, guess the other player's buttons and step. When
// their real buttons arrive and the guess was wrong, we go back to that tick
// and replay up to now.

export const LEFT = 1, RIGHT = 2, UP = 4, DOWN = 8, DODGE = 16, UP_HELD = 32, ATTACK = 64, RUN_RIGHT = 256, RUN_LEFT = 512, CRY = 1024, HOLD = 2048;
export const MAX_INPUT = 4095; // ATTACK is a count and takes two bits. The server checks this too.
const HELD = LEFT | RIGHT | UP_HELD;

export const encode = (b) =>
  (b.left ? LEFT : 0) | (b.right ? RIGHT : 0) | (b.up ? UP : 0) | (b.down ? DOWN : 0) |
  (b.dodge ? DODGE : 0) | (b.cry ? CRY : 0) | (b.hold ? HOLD : 0) | (b.upHeld ? UP_HELD : 0) | (b.sprint > 0 ? RUN_RIGHT : b.sprint < 0 ? RUN_LEFT : 0) |
  (Math.min(3, Number(b.attack ?? 0)) * ATTACK);

export const decode = (n) => ({
  left: !!(n & LEFT), right: !!(n & RIGHT), up: !!(n & UP), down: !!(n & DOWN),
  dodge: !!(n & DODGE), cry: !!(n & CRY), hold: !!(n & HOLD), upHeld: !!(n & UP_HELD), attack: (n >> 6) & 3,
  sprint: n & RUN_RIGHT ? 1 : n & RUN_LEFT ? -1 : 0,
});

export const save = (duel) => structuredClone({ ...duel });
export const restore = (duel, state) => Object.assign(duel, structuredClone(state));

export function hashState(state) {
  const { events, ...rest } = state;
  const text = JSON.stringify(rest);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

// Things that must never be shown on a guess and then taken back.
const FINAL = new Set(['hit', 'bled', 'wound', 'glance', 'clonk', 'over', 'match', 'ready', 'fight', 'splat', 'hold', 'onward']);

/** How far the fight may run ahead of the other side's buttons, in ticks: three tenths of a second. Phones let their Wi-Fi doze for about that long now and
 *  then, and stopping for it stops everybody. A wrong guess that old may show as a small jump, which is less to notice than the whole fight standing still. */
export const LIMIT = 18;
/** The longest a machine can have been busy, in ms, and still make up all of the time it lost. Its rival has gone on without it, and would have to wait. */
export const LATE = 300;
/** How fast to run, for whoever is `ahead` by so many ticks (or behind, if it is less than nothing) so that both wait on the wire equally. Never far enough
 *  from full speed for anyone to see. */
export const pace = (ahead) => (Math.abs(ahead) > 0.5 ? 1 - Math.max(-0.05, Math.min(0.05, ahead * 0.02)) : 1);

export class Rollback {
  constructor(duel, side, { delay = 2, limit = LIMIT, hashEvery = 60 } = {}) {
    Object.assign(this, { duel, side, delay, limit, hashEvery });
    this.tick = 0;                          // next tick to simulate
    this.local = new Array(delay).fill(0);  // our buttons, by tick
    this.remote = new Array(delay).fill(0); // theirs, contiguous from tick 0
    this.used = [];                         // what we assumed they pressed
    this.states = new Map();                // state before each recent tick
    this.events = new Map();
    this.shown = new Map();
    this.settled = 0;                       // ticks below this are final
    this.dirty = Infinity;
    this.hashes = new Map();
    this.stats = { rollbacks: 0, resimulated: 0, longest: 0, stalls: 0 };
  }

  get canAdvance() { return this.tick - this.remote.length < this.limit; }

  get behind() { return this.local.length - this.delay > this.tick; }

  // Our own earlier buttons, handed back after the page was reloaded.
  recall(start, inputs) {
    if (start > this.local.length) return;
    this.local.push(...inputs.slice(this.local.length - start));
  }

  // Buttons from the other side. Repeats are harmless; gaps are refused.
  receive(start, inputs) {
    if (start > this.remote.length) return false;
    for (let i = this.remote.length - start; i < inputs.length; i++) {
      const t = this.remote.length;
      this.remote.push(inputs[i]);
      if (t < this.tick && this.used[t] !== inputs[i]) this.dirty = Math.min(this.dirty, t);
    }
    return true;
  }

  guess(t) {
    return t < this.remote.length ? this.remote[t] : this.remote[this.remote.length - 1] & HELD;
  }

  simulate(t) {
    this.states.set(t, save(this.duel));
    const theirs = this.used[t] = this.guess(t);
    const pair = this.side === 0 ? [this.local[t], theirs] : [theirs, this.local[t]];
    this.events.set(t, this.duel.step(decode(pair[0]), decode(pair[1])));
  }

  // Replay wrong guesses. Returns events that are now ready to be shown.
  settle() {
    if (this.dirty < this.tick) {
      const from = this.dirty;
      restore(this.duel, this.states.get(from));
      for (let t = from; t < this.tick; t++) this.simulate(t);
      this.stats.rollbacks++;
      this.stats.resimulated += this.tick - from;
      this.stats.longest = Math.max(this.stats.longest, this.tick - from);
    }
    this.dirty = Infinity;
    const out = [];
    const final = Math.min(this.tick, this.remote.length);
    for (let t = this.settled; t < this.tick; t++) {
      const shown = this.shown.get(t) ?? this.shown.set(t, new Set()).get(t);
      this.events.get(t).forEach((e) => {
        const key = `${e.type}:${e.who ?? ''}`;
        if (shown.has(key) || (FINAL.has(e.type) && t >= final)) return;
        shown.add(key);
        out.push(e);
      });
    }
    for (let t = this.settled; t < final; t++) {
      if (t % this.hashEvery === 0) this.hashes.set(t, hashState(this.states.get(t)));
      this.states.delete(t); this.events.delete(t); this.shown.delete(t);
    }
    this.settled = Math.max(this.settled, final);
    return out;
  }

  // One tick with our current buttons. Returns the encoded input to send.
  advance(buttons) {
    if (this.behind) return this.simulate(this.tick++); // replaying our own past
    const input = encode(buttons);
    this.local.push(input);
    this.simulate(this.tick++);
    return input;
  }

  takeHashes() {
    const out = [...this.hashes];
    this.hashes.clear();
    return out;
  }
}
