// A friendly bout with the old master (see lesson.js, where the sticks are): everything a fight has but the throwing and the dying. Whoever is touched is only stung and knocked back a step,
// and on it goes. He is never worse than a medium knight nor better than a hard one, and between the two he goes by how the pupil does. Nobody is told.
import { ARENA, Duel, TUNE } from './combat.js';
import { atLevel, makeBot } from './bots.js';
import { Sticks } from './lesson.js';

export const SKILL = { from: 2, start: 2.5, to: 3, step: 0.1 }; // as in `skilled`: 2 is medium and 3 is hard
const APART = 90;              // how long he leaves them be once somebody has been touched
const GIVE = 1.5;              // how far whoever is touched is knocked back, a tick at first
const CALM = 0.5;              // how fast hearts slow meanwhile, a tick

export class Sparring extends Sticks {
  lesson = 'spar';

  constructor(luck) {
    super(luck);
    Object.assign(this, { skill: SKILL.start, rest: APART, touches: [0, 0] });
    this.home = (this.pupil.x + this.master.x) / 2; // where they began, and where they had better stay: a wall is no place to learn
    this.wake();
  }

  /** As good as he is now to be. */
  wake() { this.mind = makeBot(1, 1 + Math.floor(this.luck() * 1e6), 'balanced', { ...atLevel('balanced', this.skill), throws: 0, vain: 0 }); }

  think() {
    const out = this.mind(this) ?? {};
    if (this.rest === 0 || this.bind) return out;
    return { ...out, attack: 0, sprint: 0, left: false, right: false }; // he still minds his guard
  }

  watch() {
    this.quiet++;
    if (!this.opened && this.quiet > 40) { this.opened = true; this.say('beginSpar'); }
    if (this.rest > 0) {
      this.rest--;
      for (const f of this.fighters) f.bpm = Math.max(Math.min(f.bpm, TUNE.bpmRest), f.bpm - CALM);
    }
    this.fighters.forEach((f) => this.reel(f));
    const [me, them] = [0, 1].map((who) => this.events.find((e) => e.type === 'tap' && e.who === who));
    if (me || them) this.touched(me, them);
    else if (this.events.some((e) => (e.type === 'foil' || e.type === 'slip') && e.who === 0)) this.say('good', { glad: true });
  }

  /** A touch knocks them back, and further the way that leads home. */
  reel(f) {
    if (f.state !== 'hurt' || this.freeze > 0) return;
    const astray = Math.max(-1, Math.min(1, ((this.pupil.x + this.master.x) / 2 - this.home) / 150));
    f.x = Math.max(ARENA.left, Math.min(ARENA.right, f.x - f.dir * GIVE * (1 + astray * f.dir) * (1 - f.t / f.len)));
  }

  /** `me` and `them`: what landed on the pupil, and on him. */
  touched(me, them) {
    const again = this.rest > 0; // before he was ready: it stings, but it does not count
    this.rest = APART;
    if (again) return;
    if (me) this.touches[1]++;
    if (them) this.touches[0]++;
    if (!me !== !them) {
      this.skill = Math.max(SKILL.from, Math.min(SKILL.to, this.skill + (them ? SKILL.step : -SKILL.step)));
      this.wake();
    }
    this.run = them && !me ? this.run + 1 : 0;
    if (me && them) this.say('both');
    else if (them) this.say(this.run >= 3 ? 'run' : 'touched', { glad: true });
    else this.say(this.touches[1] % 2 ? `was${me.height}` : 'mine');
  }

  // ---- as in a real fight ----

  shouldBind() { return Duel.prototype.shouldBind.call(this); }
  beatDown(f) { Duel.prototype.beatDown.call(this, f); }
  strain(f, amount) { Duel.prototype.strain.call(this, f, amount); }
}
