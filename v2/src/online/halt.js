// When an online fight cannot go on: somebody has dropped out, or nothing has been heard from them for a while. The duel itself is
// frozen on every machine by then; this decides when to say so, sends for the marshal, and gives everyone a moment before it resumes.
import { ABSENT, SLOW } from '../banter.js';

export const KEPT = 15000;  // how long an open room keeps the place of a fighter who drops out (the server goes by this)
const NOTICE = 400;         // ms before anybody reacts, so that a blip passes unremarked
const QUICK = 250;          // ms of standing still before the marshal steps in, which is half a second and more after the last word from them...
const REST = 15000;         // ...but not again for this long: on a bad connection he would never be off the field
const SILENCE = 2500;       // ms without a word from someone still connected
const BREATH = { back: 1900, slow: 700 }; // ms between "Fight on!" and the fight
export const FAREWELL = 2400; // ms from a fighter leaving for good to the room coming up

export class Halt {
  constructor(online) {
    this.online = online;
    this.reset();
  }

  reset() {
    this.on = false;
    this.still = this.lasted = this.wait = this.gone = 0;
    this.lines = [];
    this.times = 0;
    this.asked = 0;      // ms left for the hold that has been asked for to begin
    this.last = -REST;   // when he last had to step in
  }

  /** While this is true nobody moves, whoever's buttons have come in. */
  get pausing() { return this.on || this.wait > 0 || this.gone > 0; }

  shout(words) { this.online.scene.say(words, { on: this.online.scene.marshal, lasts: 110 }); }

  /** Call every frame of a fight. Returns true if the world should go on turning while the duel stands still. */
  update(dt) {
    const { online } = this, { scene } = online;
    if (online.over || online.kind === 'bot' || online.kind === 'yard') return false; // a stand-in is on this machine, and never keeps anyone waiting
    if (this.gone > 0) { this.gone -= dt; return true; }
    const missing = online.missing(), away = missing || online.lostAt != null;
    this.still = online.starved && !away ? this.still + dt : 0; // counted afresh once they are back
    const quick = online.canHold && performance.now() - this.last > REST, stuck = this.on && this.cause === 'slow' && online.starved;
    const cause = away ? 'back' : stuck || this.still > (quick ? QUICK : SILENCE) ? 'slow' : null;
    if (cause) {
      this.lasted += dt;
      if (!this.on && this.lasted > (cause === 'slow' && quick ? 0 : NOTICE)) this.begin(cause, missing);
      if (this.on) this.speak();
      return this.on;
    }
    this.lasted = 0;
    if (this.on && online.canHold) { // it goes on at the same instant for everybody: see `waits` in combat.js
      this.on = false;
      online.wantHold = true;
      this.asked = 900;
    }
    if (this.asked > 0 && (this.asked -= dt) <= 0) scene.marshal.resume(); // there was one only just now, so there will not be another
    if (this.on) {
      this.on = false;
      this.wait = BREATH[this.cause];
      scene.marshal.resume();
      scene.sfx.start();
      this.shout('Fight on!');
    }
    this.wait = Math.max(0, this.wait - dt);
    return this.wait > 0;
  }

  begin(cause, missing) {
    const { scene } = this.online;
    this.on = true;
    this.cause = cause;
    this.last = performance.now();
    this.asked = 0;
    this.since = performance.now() - NOTICE;
    scene.marshal.halt();
    scene.sfx.hold();
    this.shout('Hold!');
    const name = missing?.name ?? (cause === 'back' ? this.online.myName : null);
    // Everyone in the room hears the same story, so it goes by the count and not by chance.
    const list = name ? ABSENT : SLOW, first = (this.online.match ?? 0) * 3 + this.times++ * 5;
    const gossip = (k) => () => scene.heckle(() => list[(first + k) % list.length].replace('@', name));
    this.lines = [[2600, gossip(0)], [6000, () => this.shout(name ? `Where is ${name}?` : 'What is keeping them?')], [8600, gossip(1)], [11500, () => this.shout(name ? `Last call, ${name}!` : 'Patience!')]];
  }

  speak() {
    while (this.lines.length && this.lasted > this.lines[0][0]) this.lines.shift()[1]();
  }

  /** A fighter has left for good. `next` is who will take their place, if anyone is in line. */
  farewell(next = null) {
    const { scene } = this.online;
    if (!this.on) {
      scene.marshal.halt();
      scene.sfx.hold();
    }
    this.on = false;
    this.lines = [];
    this.gone = next ? 6000 : FAREWELL; // whoever is next is on before that
    this.shout(next ? `${next}, you are up!` : 'Who is next?');
  }
}
