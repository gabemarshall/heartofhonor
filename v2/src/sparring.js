// A friendly bout with the old master (see lesson.js, where the sticks are): everything a fight has but the throwing and the dying. Whoever is touched is only stung and knocked back a step,
// and on it goes. He goes by how the pupil does, from an easy knight to a little better than a hard one, and never says so. As they fight he teaches: a word when they do something well,
// and now and then, once somebody has been touched and there is time to listen, a thing they have not tried or a habit they have got into.
import { ARENA, Duel, TUNE } from './combat.js';
import { atLevel, makeBot } from './bots.js';
import { Sticks } from './lesson.js';

// As in `skilled`: 1 is easy, 2 medium, 3 hard. Past 3.5 nobody has such reflexes. He finds their level in the first few touches (`soon`), and then follows it slowly.
export const SKILL = { from: 1, start: 2, to: 3.5, soon: 6, quick: 0.2, step: 0.1 };
const APART = 90;              // how long he leaves them be once somebody has been touched...
const LISTEN = 150;            // ...and if he has something to teach
const SELDOM = 900;            // at least this long between one such thing and the next...
const TWICE = 3600;            // ...or the same one, which he never says a third time
const GIVE = 1.5;              // how far whoever is touched is knocked back, a tick at first
const CALM = 0.5;              // how fast hearts slow meanwhile, a tick
const HABIT = { thrusts: 6, touches: 3 }; // this many running at one height

const all = (list, n) => list.length >= n && list.slice(-n).every((h) => h === list.at(-1));

export class Sparring extends Sticks {
  lesson = 'spar';

  constructor(luck) {
    super(luck);
    Object.assign(this, { skill: SKILL.start, rest: APART, touches: [0, 0], now: 0 });
    // `done`: moves they have made. `told`: when he last said a thing, and how often. `owed`: what he will explain when he can. `parried`: ticks since they did, and nothing came of it yet.
    Object.assign(this, { done: new Set(), told: {}, owed: null, taught: 0, parried: null, thrusts: [], stung: [] });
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
    this.now++;
    this.quiet++;
    if (!this.opened && this.quiet > 40) { this.opened = true; this.say('beginSpar'); }
    if (this.rest > 0) {
      this.rest--;
      for (const f of this.fighters) f.bpm = Math.max(Math.min(f.bpm, TUNE.bpmRest), f.bpm - CALM);
    }
    this.fighters.forEach((f) => this.reel(f));
    for (const e of [...this.events]) this.saw(e);
    if (this.parried !== null && ++this.parried > TUNE.stagger + 10) { this.parried = null; if (this.may('unused')) this.say('unused'); }
    const [me, them] = [0, 1].map((who) => this.events.find((e) => e.type === 'tap' && e.who === who));
    if (me || them) this.touched(me, them);
  }

  // ---- what he says ----

  /** Whether he should say this: not a third time, nor too soon after the first. Asking counts as saying it. */
  may(what, times = 2) {
    const was = this.told[what] ?? { n: 0, at: -TWICE };
    if (was.n >= times || this.now - was.at < TWICE) return false;
    this.told[what] = { n: was.n + 1, at: this.now };
    return true;
  }

  /** The first time they make a move he has a word for it: then, most often, none. */
  first(move, what, more) {
    const news = !this.done.has(move);
    this.done.add(move);
    if (news) this.say(what, more);
    return news;
  }

  saw({ type, who }) {
    const { pupil } = this, glad = { glad: true };
    if (type === 'bind') this.first('lock', 'locked');
    if (type === 'shove' && who === 1 && !this.done.has('slip')) this.owed ??= 'why_slip';
    if (who !== 0) return;
    if (type === 'parry') {
      this.parried = 0;
      if (this.first('parry', 'parried', glad)) this.owed = 'why_parry';
    } else if (type === 'block' && !this.done.has('parry')) this.first('block', 'blocked');
    else if (type === 'slip') { if (!this.first('slip', 'slipped', glad)) this.say('good', glad); }
    else if (type === 'shove') { if (!this.done.has('lunge') && this.may('shoved')) this.say('shoved', glad); }
    else if (type === 'leap') this.first('lunge', 'leapt', glad);
    else if (type === 'dodge') this.done.add('dodge');
    else if (type === 'windup') {
      this.parried = null;
      if (pupil.surge) this.first('charge', 'charged', glad);
    } else if (type === 'strike') this.thrusts.push(pupil.guard);
    else if (type === 'winded') { if (this.may('spent', 3)) this.say('spent'); }
    else if (type === 'foil') this.say('good', glad); // and not a word of what it was: that has a lesson of its own
  }

  /** Something to teach them, if there is anything and it is time, or null. */
  tip() {
    const { owed, thrusts, stung } = this;
    if (owed) { this.owed = null; if (this.may(owed, 1)) return owed; }
    if (this.touches[0] + this.touches[1] < 3 || this.now - this.taught < SELDOM) return null;
    if (all(stung, HABIT.touches) && this.may(`open${stung.at(-1)}`)) return `open${stung.splice(0).at(-1)}`;
    if (all(thrusts, HABIT.thrusts) && this.may(`only${thrusts.at(-1)}`)) return `only${thrusts.splice(0).at(-1)}`;
    const next = ['parry', 'charge', 'lock', 'dodge', 'lunge'].filter((m) => !this.done.has(m) && (m !== 'lunge' || this.done.has('lock')))
      .sort((a, b) => (this.told[`try_${a}`]?.n ?? 0) - (this.told[`try_${b}`]?.n ?? 0)).find((m) => this.may(`try_${m}`));
    return next ? `try_${next}` : null;
  }

  // ---- touches ----

  /** A touch knocks them back, and further the way that leads home. */
  reel(f) {
    if (f.state !== 'hurt' || this.freeze > 0) return;
    const astray = Math.max(-1, Math.min(1, ((this.pupil.x + this.master.x) / 2 - this.home) / 90));
    f.x = Math.max(ARENA.left, Math.min(ARENA.right, f.x - f.dir * GIVE * Math.max(0, 1 + 1.6 * astray * f.dir) * (1 - f.t / f.len)));
  }

  /** `me` and `them`: what landed on the pupil, and on him. */
  touched(me, them) {
    this.parried = null;
    if (this.rest > 0) { this.rest = Math.max(this.rest, APART); return; } // before he was ready: it stings, but it does not count
    this.rest = APART;
    if (me) { this.touches[1]++; this.stung.push(me.height); }
    if (them) this.touches[0]++;
    this.run = them && !me ? this.run + 1 : 0;
    if (!me !== !them) {
      const was = this.skill, by = this.touches[0] + this.touches[1] <= SKILL.soon ? SKILL.quick : SKILL.step;
      this.skill = Math.max(SKILL.from, Math.min(SKILL.to, was + (them ? by : -by)));
      this.wake();
      if (was < 3 && this.skill >= 3 && this.may('harder', 1)) { this.say('harder', { glad: true }); return; }
    }
    const tip = this.tip();
    if (tip) {
      this.taught = this.now;
      this.rest = LISTEN;
      this.say(tip, { lasts: LISTEN });
    } else if (me && them) this.say('both');
    else if (this.touches[0] + this.touches[1] > 4 && this.luck() < 0.4) return; // the sticks can speak for themselves
    else if (them) this.say(this.run >= 3 ? 'run' : 'touched', { glad: true });
    else this.say(this.luck() < 0.6 ? `was${me.height}` : 'mine');
  }

  // ---- as in a real fight ----

  shouldBind() { return Duel.prototype.shouldBind.call(this); }
  beatDown(f) { Duel.prototype.beatDown.call(this, f); }
  strain(f, amount) { Duel.prototype.strain.call(this, f, amount); }
}
