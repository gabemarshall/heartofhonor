// The practice yard: one knight, and a straw dummy where the other would stand. The same rules as a real duel, so that what is learnt
// here is true there, but nobody is ever hurt and it never ends. It runs on one machine only.
import { ARENA, Duel, NO_INPUT, TUNE } from './combat.js';

const FETCH = 40;   // ticks a spear lies out of reach before somebody throws it back
const BONK = 40;    // seeing stars, from a spear that came straight down again

export class Practice extends Duel {
  practice = true;

  constructor(side = 0) {
    super({ wounds: true });
    this.me = side;
    this.dummy.armed = false;
    this.setPhase('fight');
  }

  get dummy() { return this.fighters[1 - this.me]; }

  /** Only one of them has any buttons. */
  drill(input) { return this.step(...(this.me ? [NO_INPUT, input] : [input, NO_INPUT])); }

  strawed(x, height, extra) { this.emit('straw', { who: 1 - this.me, x, height, ...extra }); }

  resolveSpears() {
    const me = this.fighters[this.me];
    if (me.state !== 'strike' || me.spent || !this.outcome(me, this.dummy)) return;
    me.spent = true;
    this.freeze = me.surge ? 8 : 4;
    this.strawed(this.dummy.x + this.dummy.dir * 6, me.guard, { surge: me.surge });
    me.rush = false;
  }

  meet(s, def, high) {
    this.drop(s, def.x - s.dir * TUNE.wrench);
    this.freeze = 5;
    this.strawed(def.x, high > 20 ? 2 : high > 11 ? 1 : 0, { thrown: true });
  }

  helmetMeets(h, def) {
    Object.assign(h, { passed: true, vx: h.vx * -0.25, vy: 1.5 });
    this.freeze = 4;
    this.strawed(def.x, h.y > 20 ? 2 : h.y > 11 ? 1 : 0, { thrown: true });
  }

  /** Somebody hands it back. */
  stepHelmets() {
    super.stepHelmets();
    const me = this.fighters[this.me], [h] = this.helmets;
    if (h?.state !== 'still' || h.t < 200) return;
    this.helmets = [];
    me.bare = me.flung = false;
    this.emit('return', { x: h.x });
  }

  /** Only their own spear, on their own head, could do this here. */
  endRound([f]) {
    const s = this.spears.find((x) => x.state === 'lodged');
    if (s) this.drop(s, f.x + f.dir * 12);
    this.enter(f, 'stagger', BONK);
    this.emit('bonk', { who: f.side, x: f.x });
  }

  /** The spear tumbles down to `at`. */
  drop(s, at) {
    Object.assign(s, { state: 'fall', t: 0, from: s.x, top: s.y, passed: true, at: Math.max(ARENA.left + 4, Math.min(ARENA.right - 4, at)) });
  }

  stepThrown() {
    super.stepThrown();
    const { dummy } = this;
    for (const s of this.spears) {
      if (s.state !== 'stuck' && s.state !== 'flat') { s.lain = 0; continue; }
      // Past the dummy, where they cannot go.
      const short = (s.at - dummy.x) * dummy.dir;
      if (short >= TUNE.bareGap - TUNE.pickupReach + 1 || ++s.lain < FETCH) continue;
      this.drop(s, dummy.x + dummy.dir * TUNE.wrench);
      this.emit('return', { x: s.x });
    }
  }

  takeUp(f) { return f.side === this.me && super.takeUp(f); }

  // An idle crowd at practice: it cheers any battle cry, and throws nothing.
  judge() {}
  pelting() {}
  heard(f) {
    f.favor = f.cries = 0;
    super.heard(f);
  }
}
