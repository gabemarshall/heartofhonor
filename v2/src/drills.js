// Blocking and parrying, as the old master teaches them (see lesson.js, where the sticks are). He does the thrusting, and calls each one before it comes. The better it goes
// the less he says, until there is only his stick to watch: a fight has nobody calling in it, and whoever learns to listen has learnt the wrong thing.
import { TUNE } from './combat.js';
import { Lesson, Sticks } from './lesson.js';
import { Sparring } from './sparring.js';

const POSE = 10;               // he has his stick where it will come from for this long before it does
const NOW = 25;                // ticks before it lands that he says when: long enough to hear it and move, and still be late enough for a parry
const REST = [55, 95];         // between one and the next...
const LISTEN = 130;            // ...and after he has explained something
const UP = 4, DOWN = 3;        // this many running and he says less, this many missed and he says more again
const LEARNT = 6;              // this many running at the last of it, and there is something else to learn

/** The master thrusts, and the pupil has to do something about it. Whoever extends it says how it is called (`stages`), and what is `landed` worth. */
class Called extends Sticks {
  constructor(luck) {
    super(luck);
    Object.assign(this, { plan: null, rest: LISTEN, told: false, since: 999, aloud: null }); // `aloud`: what he has to say once this tick has happened
  }

  /** How many ticks until what he has begun gets there. */
  get left() {
    const { plan, master: me } = this;
    if (!plan) return Infinity;
    return plan.gone ? (me.state === 'windup' ? me.len - me.t + 1 : 0) : plan.wait + TUNE.woundWindup[plan.height] + 1;
  }

  think() {
    const { master: me, pupil, plan } = this, out = {}, how = this.stages[this.stage];
    if (this.freeze > 0) return out;
    this.since++;
    if (plan && how.now && !plan.now && this.left <= NOW) { plan.now = true; this.aloud = 'now'; }
    if (me.state !== 'guard') return out;
    if (['windup', 'strike', 'leap'].includes(pupil.state)) { // that was not asked for, but he is not going to stand there
      this.plan = null;
      this.toward(pupil.guard, me, out);
      return out;
    }
    if (plan?.gone) return out; // it is over: see watch
    this.close(out);
    if (!plan) {
      if (this.rest > 0) { this.rest--; return out; }
      if (pupil.state !== 'guard' || pupil.sinceMove < TUNE.parryRest || out.left || out.right) return out;
      const far = how.near ? 1 : 2, at = [0, 1, 2].filter((h) => h !== pupil.guard && Math.abs(h - pupil.guard) <= far); // never where they are already
      this.plan = { height: at[Math.floor(this.luck() * at.length)], wait: Math.max(how.lead, POSE), gone: false };
      this.since = 0;
      if (how.lead) this.aloud = `call${this.plan.height}`;
      return out;
    }
    if (plan.wait > 0) plan.wait--;
    if (plan.wait <= POSE) this.toward(plan.height, me, out);
    if (plan.wait === 0 && me.guard === plan.height) {
      out.attack = 1;
      plan.gone = true;
      if (how.swing) this.aloud = `call${plan.height}`;
    }
    return out;
  }

  watch() {
    this.quiet++;
    if (!this.opened && this.quiet > 40) { this.opened = true; this.say(this.words.begin); }
    if (this.aloud) { this.say(this.aloud); this.aloud = null; }
    const { plan, master: me } = this;
    for (const e of [...this.events]) {
      if (e.type === 'tap' && e.who === 1) this.struck();
      else if (e.type === 'clash' || (e.type === 'block' && e.who === 1)) this.unasked();
      else if (e.who === 0 && ['block', 'parry', 'tap'].includes(e.type) && plan) { this.finish(); this.landed(e.type, plan.height); }
    }
    if (this.plan?.gone && me.state === 'recover') { this.finish(); this.say('dodged'); } // it met nothing
  }

  /** That one is over. */
  finish() {
    this.plan = null;
    this.rest = REST[0] + Math.floor(this.luck() * (REST[1] - REST[0]));
  }

  /** They thrust when they should have been watching. */
  unasked() { this.finish(); this.rest = LISTEN; this.say('wait'); }
  struck() { this.unasked(); }

  /** As it should be. */
  good() {
    this.run++;
    this.missed = 0;
    this.best = Math.max(this.best, this.run);
    const last = this.stage === this.stages.length - 1;
    if (!last && this.run >= UP) this.turn(1);
    else if (last && this.run >= LEARNT && !this.told) { this.told = true; this.rest = LISTEN; this.say('ready', { glad: true }); }
    else if (this.run < 3 || this.run % 3 === 0) this.say(this.run >= 6 ? 'run' : 'good', { glad: true });
  }

  bad(why) {
    this.run = 0;
    this.missed++;
    if (this.missed >= DOWN && this.stage > 0) this.turn(-1);
    else this.say(why);
  }

  /** On to the next stage, or back one, and he says what is different. */
  turn(by) {
    this.stage += by;
    this.run = this.missed = 0;
    this.rest = LISTEN;
    this.say(by > 0 ? `${this.words.on}${this.stage}` : 'slower', { glad: by > 0 });
  }

  /** Whether they have moved at all since it began. */
  get moved() { return this.pupil.sinceMove <= this.since; }

  /** His stick is only ever in the way, or not: he has no wish to knock theirs aside here. */
  outcome(atk, def) {
    const out = super.outcome(atk, def);
    return out === 'parry' && def === this.master ? 'block' : out;
  }
}

/** To be where it is coming. */
export class Blocking extends Called {
  lesson = 'blocking';
  words = { begin: 'beginBlock', on: 'block' };
  stages = [{ lead: 30 }, { lead: 0, swing: true }, { lead: 0 }];

  landed(how, height) {
    if (how === 'tap') this.bad(this.moved ? `was${height}` : 'still');
    else this.good(); // late enough to be a parry does no harm
  }
}

/** To get there late, and to make something of it. */
export class Parrying extends Called {
  lesson = 'parry';
  words = { begin: 'beginParry', on: 'parry' };
  stages = [{ lead: 48, near: true, now: true }, { lead: 30 }, { lead: 0, swing: true }, { lead: 0 }];
  open = false;                // he is off balance, and it is their turn

  landed(how, height) {
    const { pupil } = this;
    if (how === 'parry') {
      this.open = true;
      if (this.run < 3) this.say('strike', { glad: true });
    } else if (how === 'tap') this.bad(this.moved ? `was${height}` : 'slow');
    else this.bad(pupil.sinceMove <= TUNE.parryWindow ? 'fidget' : 'early'); // only moving from rest makes a parry
  }

  think() {
    if (!this.open) return super.think();
    if (this.master.state === 'guard' && this.freeze === 0 && !['windup', 'strike'].includes(this.pupil.state)) { this.open = false; this.finish(); this.aloud = 'unused'; }
    return {};
  }

  struck() {
    if (!this.open) { this.unasked(); return; }
    this.open = false;
    this.finish();
    this.good();
  }

  unasked() { this.open = false; super.unasked(); }
}

/** What he teaches: the bout first, since it has all of it, and then one thing at a time in the order it is best learnt. The names give nothing away. */
export const LESSONS = [
  { key: 'spar', name: 'Sparring', begin: () => new Sparring().introduce() },
  { key: 'blocking', name: 'Blocking', begin: () => new Blocking().introduce() },
  { key: 'parry', name: 'The Parry', begin: () => new Parrying().introduce() },
  { key: 'answer', name: 'The Counter', begin: () => new Lesson().introduce() },
];
