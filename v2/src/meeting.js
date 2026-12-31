// How the old master is met in the story: a mad old man in the road, with a stick, who will not let them by. Nothing they do gets through to him, or hardly ever, and he is rude about it. After a few raps they are
// on one knee, and then he is somebody else: he knows what the King is, and he offers to teach them. It opens slowly: they come walking up, he has his back to them and is after his goat, and only then
// does he see them. Nobody has their hands on anything until he wants to see how they hold a spear. It is over in less than a minute, costs nothing, and goes the same way if they do touch him.
// No Phaser in here. When and where: `outing` in story.js. The sticks are in lesson.js, and the lessons in drills.js.
import { TUNE } from './combat.js';
import { Sticks } from './lesson.js';

const RAPS = 5, TIRED = 660;   // this many and they are down, or one fewer after so long...
const ENOUGH = 3;              // ...or this many the other way, which hardly anybody will manage...
const LONG = 960;              // ...or this long, whatever has happened
const GRAVE = 130;             // how long each thing he says is left up after the fight
const COMES = 72;              // how far off they are when it begins
const BREATH = 42;             // between one rap and the next, for the joke
const BORED = [30, 65];        // how long he waits for them to try something
const LATE = 5;                // ticks before a thrust lands that he moves his stick: late enough for a parry
const FARTHEST = 64;           // he can reach them from here
const GONE = 130;              // so far off, he thinks they are running away
const DOWN = 110;              // how long they stay down

/** What happens before it, in order, and for how long: what he says, and `turn`, when he sees them. */
const BEFORE = (greets) => [['goat0', 150], ['turn', 55], [greets, 150], ['grip', 135]];
const STANDS = 45;             // a moment, once they have stopped
/** What he says after it. */
const AFTER = ['up', 'king', 'beaten', 'ready', 'come', 'goat'];

export class Meeting extends Sticks {
  lesson = 'meeting';

  /** `why`: 'loss' if they have just lost a match, or 'road'. */
  constructor(why = 'road', luck = Math.random) {
    super(luck);
    Object.assign(this, { script: BEFORE(why === 'loss' ? 'lost' : 'hail'), pause: STANDS, line: 0, halt: this.pupil.x, said: 0, act2: false, over: false, clock: 0, raps: 0, touches: 0, breath: 20, bored: this.wait(), plan: null, floored: 0, teased: false });
    this.pupil.x -= COMES;
    this.master.turned = true; // only for show: see src/knight.js
  }

  wait() { return BORED[0] + Math.floor(this.luck() * (BORED[1] - BORED[0])); }

  /** Whether it has not come to sticks yet. */
  get opening() { return !!this.script && !this.act2; }

  /** Whether they are at it, and not talking. */
  get fighting() { return !this.script && !this.over; }

  step(input) {
    if (this.fighting) return super.step(input);
    const comes = this.opening && this.pupil.x < this.halt;
    const out = super.step(comes ? { right: true } : {});
    if (!comes) this.tellOn(input);
    return out;
  }

  /** The next thing he has to say. A thrust hurries him. */
  tellOn({ attack }) {
    if (this.over) return;
    const { pupil } = this;
    if (this.floored > 0 && --this.floored === 0) pupil.floored = null;
    else if (pupil.floored !== null && pupil.floored !== undefined) pupil.floored++;
    if (attack && this.said > 0 && this.pause < this.line - 25) this.pause = 0;
    if (this.pause-- > 0) return;
    const next = this.script.shift(), [what, lasts] = Array.isArray(next) ? next : [next, GRAVE];
    if (what) {
      this.said++;
      this.pause = this.line = lasts;
      if (what === 'turn') { this.master.turned = false; this.emit('noticed'); return; }
      if (what === 'up' || what === 'touched') this.floored = Math.min(this.floored, 1);
      this.say(`meet_${what}`, { lasts: this.pause - 5 });
    } else if (this.act2) {
      this.over = true;
      this.emit('met', { touched: this.touches > 0 });
    } else { this.script = null; this.emit('begun'); }
  }

  // ---- the fight ----

  think() {
    const { master: me, pupil } = this, out = {};
    if (!this.fighting) { if (!this.act2 && !me.turned) this.close(out); return out; }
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
    this.said = 0;
    this.script = [...(this.touches ? ['touched'] : []), ...AFTER.slice(down && !this.touches ? 0 : 1)];
    this.pause = down ? DOWN : 70;
    if (down) { this.pupil.floored = 0; this.floored = 9999; this.say('meet_down', { lasts: DOWN - 20 }); }
    this.emit('hushed'); // the music stops, and so does the joke
  }

  /** Nobody locks sticks with a madman. */
  shouldBind() { return false; }
}
