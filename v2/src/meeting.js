// How the old master is met in the story: an old man in the road, with a stick, looking for his goat. They come marching down the road, a good way of it, before he is even in sight. He has heard of them. They mean
// to fight the King, and he bets that they cannot beat him first. Nothing they do gets through to him, or hardly ever, and he has a joke for each. After a few raps they are on one knee, and then he is somebody
// else: he wants the King gone, and he offers to teach them. Until the fight, and after it, it is a scene to be watched. A thrust, or a tap anywhere, skips to the end of it, which nobody is told. It costs nothing, and goes the same way if they do touch him.
// No Phaser in here. When and where: `outing` in story.js. The sticks are in lesson.js, and the lessons in drills.js.
import { TUNE } from './combat.js';
import { Sticks } from './lesson.js';

const RAPS = 5, TIRED = 660;   // this many and they are down, or one fewer after so long...
const ENOUGH = 3;              // ...or this many the other way, which hardly anybody will manage...
const LONG = 960;              // ...or this long, whatever has happened
const COMES = 285;             // how far off they are when it begins
const MARCH = 0.68;            // and how fast they come, next to somebody in a fight
const STRIDE = 11;             // how far from one footfall to the next
const LOOK = 50;               // how far ahead of them there is to see
const BREATH = 42;             // between one rap and the next, for the joke
const BORED = [30, 65];        // how long he waits for them to try something
const LATE = 5;                // ticks before a thrust lands that he moves his stick: late enough for a parry
const FARTHEST = 64;           // he can reach them from here
const GONE = 130;              // so far off, he thinks they are running away
const DOWN = 110;              // how long they stay down
const DEAF = { before: 40, after: 150 }; // for so long nothing skips it: they may only be thrusting still, or have just come from the map
const READY = 57;              // how far apart they are when it comes to sticks

/** What happens before it, in order, and for how long: what is said, by the knight if it begins with `k_`, and `turn`, when he sees them. */
const BEFORE = {
  road: [['goat0', 150], ['turn', 60], ['hail', 135], ['k_huh', 80], ['talk', 135], ['k_king', 135], ['first', 140], ['k_fair', 135], ['trust', 130], ['k_well', 95]],
  loss: [['goat0', 150], ['turn', 60], ['lost', 135], ['k_huh', 80], ['still', 135], ['k_king', 135], ['first', 140], ['k_fair', 135], ['trust', 130], ['k_well', 95]],
};
const STANDS = 50;             // a moment, once they have stopped
/** And after it. */
const AFTER = [['up', 140], ['k_who', 90], ['king', 145], ['beaten', 145], ['k_teach', 105], ['come', 140], ['goat', 140]];

export class Meeting extends Sticks {
  lesson = 'meeting';

  /** `why`: 'loss' if they have just lost a match, or 'road'. */
  constructor(why = 'road', luck = Math.random) {
    super(luck);
    Object.assign(this, { script: [...BEFORE[why]], pause: STANDS, halt: this.pupil.x, act2: false, over: false, clock: 0, raps: 0, touches: 0, breath: 20, bored: this.wait(), plan: null, floored: 0, teased: false, near: false, age: 0, hasty: false });
    this.pupil.x -= COMES;
    this.fighters.forEach((f) => { f.easy = true; }); // the spear and the stick are only carried: see src/knight.js
    this.master.turned = true; // only for show: see src/knight.js
  }

  wait() { return BORED[0] + Math.floor(this.luck() * (BORED[1] - BORED[0])); }

  /** Whether it has not come to sticks yet. */
  get opening() { return !!this.script && !this.act2; }

  /** Whether they are at it, and not talking. */
  get fighting() { return !this.script && !this.over; }

  step(input) {
    if (this.fighting) return super.step(input);
    const hasty = (this.hasty || input.attack || input.dodge || input.cry) && this.watched && this.age >= DEAF[this.act2 ? 'after' : 'before'];
    this.hasty = false;
    this.age++;
    if (hasty || !this.comes) {
      const out = super.step();
      if (hasty) this.leap(); else this.tellOn();
      return out;
    }
    const { pupil } = this, { x, walked } = pupil, out = super.step({ right: true });
    Object.assign(pupil, { x: x + (pupil.x - x) * MARCH, walked: walked + (pupil.walked - walked) * MARCH });
    if (Math.floor(pupil.walked / STRIDE) !== Math.floor(walked / STRIDE)) this.emit('tread');
    return out;
  }

  /** Whether there is nothing to do but watch. */
  get watched() { return this.opening || (this.act2 && !this.over); }

  /** Somebody would rather not. While they are fighting it means nothing. */
  skip() { this.hasty = this.watched; }

  /** To the end of what they are watching. */
  leap() {
    const { pupil, master } = this;
    this.emit('skipped');
    if (this.act2) {
      this.floored = Math.min(this.floored, 1);
    } else {
      pupil.x = this.halt;
      master.x = this.halt + READY;
      pupil.easy = master.easy = master.turned = false;
    }
    this.script = [];
    this.pause = 0;
    this.tellOn();
  }

  /** Whether they are still on their way. */
  get comes() { return this.opening && this.pupil.x < this.halt; }

  /** What there is to look at: the road ahead of them, until he is in the picture as well. */
  get eyes() {
    if (!this.opening) return undefined;
    const middle = Math.min(this.pupil.x + LOOK, (this.halt + this.master.x) / 2);
    return [middle, middle];
  }

  /** The next thing there is to say. */
  tellOn() {
    if (this.over) return;
    const { pupil } = this;
    if (this.floored > 0 && --this.floored === 0) pupil.floored = undefined;
    else if (pupil.floored !== undefined) pupil.floored++;
    if (this.pause-- > 0) return;
    const [what, lasts] = this.script.shift() ?? [];
    if (what) {
      this.pause = lasts;
      if (what === 'turn') { this.master.turned = false; this.emit('noticed'); return; }
      if (what === 'up' || what === 'touched') this.floored = Math.min(this.floored, 1);
      if (what === 'first') this.near = true;
      if (what === 'k_well') this.pupil.easy = this.master.easy = false;
      if (what.startsWith('k_')) this.emit('pupil', { what: `meet_${what}`, lasts: lasts - 8 }); else this.say(`meet_${what}`, { lasts: lasts - 8 });
    } else if (this.act2) {
      this.over = true;
      this.emit('met', { touched: this.touches > 0 });
    } else { this.script = null; this.emit('begun'); }
  }

  // ---- the fight ----

  think() {
    const { master: me, pupil } = this, out = {};
    if (!this.fighting) { if (this.near && !this.act2) this.close(out); return out; }
    if (me.state === 'windup' && me.t < me.len - TUNE.windupLock && pupil.guard === me.guard && pupil.state === 'guard') out[me.guard === 0 ? 'up' : 'down'] = true; // not where they are waiting for it
    if (me.state !== 'guard' || this.freeze > 0) return out;
    if (['windup', 'leap'].includes(pupil.state)) {
      if (pupil.len - pupil.t <= LATE) this.toward(pupil.guard, me, out);
      return out;
    }
    if (pupil.state === 'strike' && !pupil.spent) { this.toward(pupil.guard, me, out); return out; }
    if (this.breath > 0) { this.breath--; this.rest(out); return out; }
    if (pupil.state === 'stagger') { out.attack = 1; return out; }
    this.close(out);
    if (this.gap <= FARTHEST && --this.bored <= 0 && ['guard', 'recover', 'recoil'].includes(pupil.state)) {
      if (me.guard === pupil.guard) out[me.guard === 0 ? 'up' : 'down'] = true;
      else { out.attack = 1; this.bored = this.wait(); }
    } else this.rest(out);
    return out;
  }

  /** He holds it anywhere but where their next thrust will come, so that there is somewhere to come from. */
  rest(out) {
    const { master: me, pupil } = this;
    if (me.sinceMove > TUNE.parryRest && me.guard === pupil.guard && pupil.state === 'guard') out[me.guard === 0 ? 'up' : 'down'] = true;
  }

  watch() {
    this.quiet++;
    if (!this.fighting) return;
    this.clock++;
    const raps = this.events.filter((e) => e.type === 'tap');
    for (const { who } of raps) {
      this.breath = BREATH;
      this.bored = this.wait();
      if (who === 1) { this.touches++; if (raps.length === 1) this.say(`meet_ow${Math.min(this.touches, 2)}`); } else this.raps++;
    }
    const down = raps.some((e) => e.who === 0) && this.raps >= RAPS - (this.clock > TIRED ? 1 : 0);
    if (down || this.touches >= ENOUGH || this.clock >= LONG) this.finish(down);
    else if (raps.some((e) => e.who === 0)) this.say(`meet_rap${this.raps}`);
    else if (this.gap > GONE && !this.teased) { this.teased = true; this.say('meet_run'); }
  }

  /** He has seen what he wanted to. */
  finish(down) {
    this.act2 = true;
    this.age = 0;
    this.script = [...(this.touches ? [['touched', 140]] : []), ...AFTER.slice(down && !this.touches ? 0 : 1)];
    this.pause = down ? DOWN : 70;
    if (down) { this.pupil.floored = 0; this.floored = 9999; this.say('meet_down', { lasts: DOWN - 20 }); }
    this.emit('hushed'); // the music stops, and so does the joke
  }

  /** Nobody locks sticks with a madman. */
  shouldBind() { return false; }
}
