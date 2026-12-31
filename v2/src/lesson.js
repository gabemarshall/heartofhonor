// Lessons with the old master, who has wooden sticks. What they all share is in `Sticks`; blocking and parrying are in drills.js. The one here is called The Counter:
// it is to turn a counter aside (`foil` in combat.js). They parry whatever is thrust at
// them and answer it at once, over and over, until it can be done without thinking. Each time it is, they fight as anybody would for a few seconds, so that what comes after
// it can be learnt as well: nothing is won by it but an even chance. The rules and the timing are those of a real fight, so that what is
// learnt here is true there; only nobody is hurt, nobody tires, and it never ends. It runs on one machine only, and few know of it: see secret.js.
import { Duel, NO_INPUT, TUNE } from './combat.js';
import { atLevel, makeBot } from './bots.js';

const NEAR = 54, FAR = 58;     // how far off they stand: always within a thrust
const STING = 34;              // smarting from a stick
const PATIENCE = 420;          // ticks before they ask whether anything is going to happen
const HEAR = 130;              // how long each line of an introduction is left up
const BOUT = 300;              // how long they fight like anybody else, once a counter has been turned
/** Two people with wooden sticks, one of whom is teaching. What is taught is up to whoever extends it: `think` is what the master has their hands do, and `watch` is
 *  what they make of what has just happened. */
export class Sticks extends Duel {
  me = 0;

  constructor(luck = Math.random) {
    super({ wounds: true });
    Object.assign(this, { luck, stage: 0, run: 0, best: 0, missed: 0, quiet: 0, opened: false, talk: null });
    this.fighters.forEach((f) => Object.assign(f, { bare: true, flung: true })); // nobody needs a helmet for this: the pupil's is on the fence
    this.setPhase('fight');
  }

  get pupil() { return this.fighters[0]; }
  get master() { return this.fighters[1]; }

  /** `input` is the pupil's. Nothing is thrown here. */
  drill(input) { return this.step(input); }

  /** To say first what it is they are going to learn, and what they are to do. */
  introduce() {
    this.talk = { nth: 0, wait: 30 };
    return this;
  }

  /** The introduction, a line at a time. Whoever has heard it can thrust to hurry him along, which does nothing else yet. */
  explain(input) {
    const { talk } = this, lines = WORDS[`about_${this.lesson}`];
    if (input.attack && talk.nth > 0 && talk.wait < HEAR - 12) talk.wait = 0; // not with the same press that began the lesson
    if (talk.wait-- > 0) return;
    if (talk.nth === lines.length) { this.talk = null; return; }
    this.say(`about_${this.lesson}`, { nth: talk.nth++, lasts: HEAR });
    talk.wait = HEAR;
  }

  step(input = NO_INPUT) {
    if (this.talk) {
      const him = {};
      this.close(him);
      const out = super.step({ ...input, attack: 0, sprint: 0, dodge: false, upHeld: false }, him);
      this.explain(input);
      return out;
    }
    const out = super.step({ ...input, upHeld: false }, { ...this.think(), upHeld: false });
    this.watch(input);
    return out;
  }

  /** To where a thrust can reach. */
  close(out) {
    if (this.gap > FAR) out.left = true;
    else if (this.gap < NEAR) out.right = true;
  }

  toward(height, me, out) {
    if (me.guard < height) out.up = true;
    else if (me.guard > height) out.down = true;
  }

  say(what, more) { this.quiet = 0; this.emit('master', { what, ...more }); }

  // ---- wooden sticks ----

  /** A rap with a stick, and no more than that. */
  tap(f) {
    const by = this.fighters[1 - f.side], from = f.state, { foil } = f;
    f.leap = 0;
    f.wound = by.guard === 0 ? 'low' : 'mid'; // only for how they flinch
    f.bufAttack = f.bufDodge = f.bufSprint = 0;
    by.rush = false;
    this.enter(f, 'hurt', STING);
    this.freeze = 7;
    this.emit('tap', { who: f.side, x: f.x, height: by.guard, from, foil });
  }

  applyWound(f) { this.tap(f); }
  endRound(down) { down.forEach((f) => this.tap(f)); }
  glances() { return false; }
  shouldBind() { return false; }
  beatDown(f) { if (f !== this.master) super.beatDown(f); }

  /** Effort shows, but nobody is ever out of breath, which would change the timing. */
  strain(f, amount) { f.bpm = Math.min(TUNE.winded - 20, f.bpm + amount); }

  judge() {}
  pelting() {}
  heard(f) {
    f.favor = f.cries = 0;
    super.heard(f);
  }
}

/** What is worked on, in order: the heights they answer at, and how much longer they may hold it back. */
export const STAGES = [
  { at: [0], hold: 0 },
  { at: [1], hold: 0 },
  { at: [2], hold: 0 },
  { at: [0, 1, 2], hold: 0 },
  { at: [0, 1, 2], hold: 14 },
];
const UP = 3, DOWN = 5;        // this many turned running and it gets harder, this many missed and it gets easier

export class Lesson extends Sticks {
  lesson = 'answer';

  constructor(luck = Math.random) {
    super(luck);
    Object.assign(this, { plan: null, presses: 0, steered: false, late: 0, next: null, tell: 0, bout: 0, free: false });
  }

  step(input = NO_INPUT) {
    const { pupil } = this, was = pupil.state;
    if (was === 'stagger') {
      this.presses += Number(input.attack ?? 0);
      // Up or down, as they would against any other thrust. But their stick has been knocked aside, and it does nothing.
      if ((input.up || input.down) && ['windup', 'strike'].includes(this.master.state)) this.steered = true;
    }
    return super.step(input);
  }

  // ---- what they do ----

  /** What the master has their hands do this tick. */
  think() {
    const { master: me, pupil } = this, out = {};
    const coming = ['windup', 'strike', 'leap'].includes(pupil.state);
    if (this.bout > 0) return this.spar(coming);
    // Into the way of it at the last moment, whatever height it is at, which is what makes it a parry.
    if (coming && (me.state === 'guard')) {
      const left = pupil.state === 'windup' ? pupil.len - pupil.t : 0;
      if (left <= 5) this.toward(pupil.guard, me, out);
      return out;
    }
    if (pupil.state === 'stagger') {
      if (this.plan === null) {
        const { at, hold } = STAGES[this.stage], height = at[Math.floor(this.luck() * at.length)];
        const spare = TUNE.stagger - TUNE.woundWindup[height] - 6; // it still has to get there while they are open
        this.plan = { height, wait: Math.floor(this.luck() * (Math.min(hold, spare) + 1)), gone: false };
      }
      const { plan } = this;
      if (me.state === 'guard' && !plan.gone && this.freeze === 0) {
        if (me.guard !== plan.height) this.toward(plan.height, me, out);
        else if (plan.wait-- <= 0) { out.attack = 1; plan.gone = true; }
      }
      return out;
    }
    if (me.state !== 'guard') return out;
    this.close(out);
    // Resting, they hold it anywhere but where a thrust is likeliest to come, so that there is somewhere to come from.
    if (me.sinceMove > 40 && me.guard === pupil.guard && pupil.state === 'guard') out[me.guard === 0 ? 'up' : 'down'] = true;
    return out;
  }

  /** Just another opponent, for as long as it lasts, except that they do nothing about the first thrust. */
  spar(coming) {
    const { master: me, pupil } = this, out = this.mind(this) ?? {};
    if (!this.free) return out;
    if (coming) return { ...out, up: false, down: false, dodge: false, sprint: 0 };
    // Nor are they in the way of it, if they are given a moment.
    if (me.state === 'guard' && me.guard === pupil.guard) return { ...out, up: me.guard === 0, down: me.guard > 0 };
    return out;
  }

  // ---- what they make of it ----

  /** Looks at what has just happened, for something to say about it. */
  watch(input) {
    const { pupil } = this;
    this.quiet++;
    if (!this.opened && this.quiet > 50) { this.opened = true; this.say('begin'); }
    if (this.late > 0) { // a press that came just after it had landed
      this.late--;
      if (input.attack) { this.late = 0; this.say('late'); }
      else if (this.late === 0) this.say(this.missed > 2 ? 'how' : 'again');
    }
    const tapped = [0, 1].map((who) => this.events.find((e) => e.type === 'tap' && e.who === who));
    if (this.bout > 0) { this.watchBout(tapped); return; }
    if (this.tell > 0 && --this.tell === 0) { this.say(this.next, { glad: true }); this.next = null; }
    for (const e of [...this.events]) {
      if (e.type === 'windup' && e.who === 0) this.quiet = 0;
      if (e.type === 'parry' && e.who === 1) Object.assign(this, { plan: null, presses: 0, steered: false, late: 0 });
      if (e.type === 'foil' && e.who === 0) this.turned();
      if (e.type === 'tap' && e.who === 0 && e.from === 'stagger') this.missedIt(e);
      else if (e.type === 'tap' && e.who === 0) this.say('again');
      if (e.type === 'tap' && e.who === 1) this.say('touched', { glad: true });
    }
    if (this.quiet > PATIENCE && pupil.state === 'guard') this.say('waiting');
  }

  turned() {
    this.run++;
    this.missed = 0;
    this.best = Math.max(this.best, this.run);
    const { stage } = this, more = this.run % UP === 0 && stage < STAGES.length - 1;
    if (more) this.stage++;
    // Every one of the first few is worth a shout. In the middle of a long run the sticks do most of the talking.
    if (more) this.next = `stage${this.stage}`; // to be told once they are back at it
    if (more || this.run < 4 || this.run % 3 === 0) this.say(this.run >= 6 ? 'run' : 'turned', { glad: true });
    Object.assign(this, { bout: BOUT, free: true, mind: makeBot(1, 1 + Math.floor(this.luck() * 1e6), 'balanced', { ...atLevel('balanced', 'easy'), throws: 0 }) });
  }

  /** How it went, and back to the lesson: when somebody has been touched, or it has gone on long enough. */
  watchBout([me, them]) {
    const { pupil, master } = this;
    this.quiet = 0;
    if (pupil.state === 'strike' && pupil.spent) this.free = false; // they have had it, whatever came of it
    if (pupil.state === 'recover') this.free = false;
    if (this.bout > 1) this.bout--;
    if (me || them) this.say(me && them ? 'both' : them ? 'touched' : 'caught', { glad: !!them });
    else if (this.bout > 1 || pupil.state !== 'guard' || master.state !== 'guard') return;
    else if (!this.next) this.say('resume');
    Object.assign(this, { bout: 0, free: false, plan: null, tell: this.next ? (me || them ? 80 : 1) : 0 });
  }

  missedIt({ foil }) {
    this.run = 0;
    this.missed++;
    if (this.missed >= DOWN && this.stage > 0) { this.stage--; this.missed = 0; this.next = null; this.tell = 0; this.say(`back${this.stage}`); }
    else if (this.presses > 2) this.say('mashed');
    else if (foil !== null) this.say('soon');
    else if (this.steered) this.say('steered');
    else this.late = 16;
  }

  /** They are too good to be caught flat: a stick in the way of a thrust has always just got there. */
  outcome(atk, def) {
    const out = super.outcome(atk, def);
    if (this.bout > 0) return out === 'parry' && def === this.master && this.free ? 'block' : out;
    return out === 'block' && def === this.master && !atk.surge ? 'parry' : out;
  }
}

/** What the master says. Not much. */
export const WORDS = {
  // What each lesson is, said in this order before it begins, and followed by `begin`, `beginBlock` and so on.
  about_blocking: ['Today: how to block.', 'I thrust low, middle or high.', 'Put your stick where mine is.'],
  about_parry: ['Today: how to parry.', 'A parry is a block, made late.', 'I stumble. Then you strike!'],
  about_spar: ['Today: a friendly bout.', 'Only sticks. No harm done.', 'Show me what you know.'],
  about_answer: ['Today: how to turn a counter.', 'I will parry, then strike back.', 'Thrust just before it lands.'],
  begin: ['Come. Thrust at me.', 'Whenever you are ready.'],
  waiting: ['Well?', 'I am not getting younger.', 'Come on, then.'],
  soon: ['Too soon.', 'Soon. Wait for it.', 'Too early.'],
  late: ['Late.', 'Too late.', 'A breath too late.'],
  steered: ['Not your guard. Thrust.', 'Do not guard it. Thrust.'],
  mashed: ['Once. Only once.', 'One thrust, not five.'],
  again: ['Again.', 'Once more.', 'Up. Again.'],
  how: ['Thrust into it, as it lands.', 'Meet it. The last instant.'],
  turned: ["Yes! That's it!", 'There it is!', 'Ha! Perfect!', 'Beautiful!', 'Just like that!', 'Yes! Now, your move!', 'Good! Now what?'],
  run: ['Look at you!', 'Do not stop now!', 'You have it!', 'Ha ha! Magnificent!', 'I can hardly keep up!'],
  touched: ['Ha! You got me!', 'Oh! Sharp!', 'Well struck!'],
  caught: ['And I was ready, too. Again.', 'That was even. I was quicker.', 'Never stop there. Again.'],
  both: ['Ha! Both of us!', 'We are both dead. Again!'],
  resume: ['All right. Once more.', "Let's try that again.", 'Good. From the top.'],
  // Going back a step it is the same height, but he says it kindly.
  back1: ['Back to the middle.', 'The middle again.'],
  back2: ['Only the high one, then.', 'Just high. Wait for it.'],
  back3: ['Let us slow down.', 'No tricks, this time.'],
  back0: ['Low again.', 'Back to the low one.'],
  stage1: ['Yes! Now the middle one.', 'Good! The middle. It is slower.'],
  stage2: ['Yes! Now high. Wait for it.', 'Good! High. Slowest of all.'],
  stage3: ['Splendid! Now any of them.', 'Ha! Now watch my hands.'],
  stage4: ['Ha! No more being kind!', 'Wonderful! Now, no mercy!'],
  // Blocking and parrying: drills.js.
  beginBlock: ['I will call it. Be there.', 'Hear where it comes. Be there.'],
  beginParry: ['I will tell you when to move.', 'Move when I say, and not before.'],
  call0: ['Low!'],
  call1: ['Middle!'],
  call2: ['High!'],
  now: ['Now!'],
  good: ['Good!', 'Yes!', "That's it!", 'Just so!'],
  block1: ['Good! I will call it later, now.', 'Yes! Now I call as I swing.'],
  block2: ['No more calling. Watch my stick.', 'Good! Now use your eyes.'],
  parry1: ['Yes! You choose when, now.', 'Good! I will not say when.'],
  parry2: ['Good! Now I call as I swing.', 'Yes! I will call it later, now.'],
  parry3: ['No more calling. Watch my stick.', 'Splendid! Now use your eyes.'],
  slower: ['Let us go back a little.', 'Slower, then. Listen.'],
  was0: ['That one was low.', 'Low, that time.'],
  was1: ['That was the middle.', 'In the middle, that time.'],
  was2: ['That one was high.', 'High, that time.'],
  still: ['Move your stick to meet mine.', 'Your stick, where mine is.'],
  slow: ['Late. A little sooner.', 'Too late. But nearly.'],
  early: ['Too soon. That is only a block.', 'You were waiting for me. Later.'],
  fidget: ['Be still. Then move once.', 'Quiet hands. Then one move.'],
  strike: ['There! Strike!', 'Yes! Now hit me!'],
  unused: ['You had me. Strike back!', 'I was wide open. Strike!'],
  wait: ['Not yet. Only guard.', 'Patience. Let me come to you.'],
  dodged: ['Stand your ground.', 'Do not run from it. Meet it.'],
  // The first time they meet, on the road: meeting.js. What the knight says begins with `meet_k`. An odd old man...
  meet_goat0: ['Goat? Here, goat...', 'Goat! Where are you, goat?'],
  meet_hail: ['Oh. You must be the one.', 'Oh! It is you. The one.'],
  meet_lost: ['Oh. You are the one who lost.'],
  meet_k_huh: ['Huh?', 'Who, me?'],
  meet_talk: ['The one they all talk about.', 'I hear of nobody else.'],
  meet_still: ['They still talk about you.'],
  meet_k_king: ['I am going to fight the King.', 'I am on my way to the King.'],
  meet_first: ['I bet you cannot even beat me.', 'The King? Try beating me first.'],
  meet_k_fair: ['You only have a stick. Not fair.', 'But that is only a stick.'],
  meet_trust: ['Trust me. Go on. Try.', 'Do not worry about me. Go on!'],
  meet_k_well: ['If you say so...', 'Very well, old man.'],
  meet_rap1: ['Too slow!', 'Bonk!'],
  meet_rap2: ['My goat hits harder!', 'Is that a spear or a broom?'],
  meet_rap3: ['I am ninety, you know!', 'Who taught you? A turnip?'],
  meet_rap4: ['Shall I close my eyes?', 'Ha! I had soup in this hand!'],
  meet_run: ['Come back! I have bad knees!'],
  meet_ow1: ['Oi! My good coat!'],
  meet_ow2: ['Oi! Again?'],
  meet_down: ['Down you go!', 'And stay down!'],
  // ...and then not.
  meet_touched: ['You touched me. Few ever do.'],
  meet_up: ['Hm. You get up. That is good.'],
  meet_k_who: ['Who are you?'],
  meet_king: ['One who wants the King gone.'],
  meet_beaten: ['It takes far more to beat him.'],
  meet_k_teach: ['Could you teach me?'],
  meet_come: ['I could. Come and see me.'],
  meet_goat: ['Now, where did I leave my goat?'],
  // Sparring: sparring.js. What he makes of what they have just done...
  parried: ['A parry! Now strike!', 'You parried me! Strike!'],
  blocked: ['Blocked. Later, it is a parry.'],
  slipped: ['You slipped me! Strike!'],
  locked: ['Locked! Thrust, over and over!'],
  shoved: ['You won it! Thrust twice, fast!'],
  leapt: ['Ha! What a lunge!', 'A lunge! Very good!'],
  charged: ['Ha! What a charge!'],
  spent: ['You are spent. Stay back.', 'Out of breath. Give it a moment.'],
  harder: ['You are making me work, now!', 'I shall have to try harder!'],
  // ...what was behind it, once there is time to say...
  why_parry: ['That parry? A block, made late.'],
  why_slip: ['When your end flashes, dodge.'],
  // ...habits of theirs...
  only0: ['Always low? Try higher.'],
  only1: ['Always the middle? Mix them.'],
  only2: ['Always high? Low is quicker.'],
  open0: ['Low, again. Watch your legs.'],
  open1: ['The middle, again. Watch for it.'],
  open2: ['High, again. Keep your stick up.'],
  // ...and what they have not tried yet.
  try_parry: ['Meet my stick late. Try it.', 'Do not block so soon. Wait.'],
  try_lock: ['Walk into my stick. Lock it.', 'Our sticks level, and walk in.'],
  try_dodge: ['Try a dodge. Let me miss.', 'You can dodge, you know.'],
  try_charge: ['Try running at me, then thrust.', 'Sprint, then thrust. Go on.'],
  try_lunge: ['Win a lock, then thrust twice.', 'Shove me off, then lunge.'],
  beginSpar: ['Guard up. Here I come.', 'Come, then. I am ready.'],
  mine: ['Got you. Again.', 'Mine. Once more.', 'Touched you. Again.'],
  ready: ['You are ready for more.', 'I have little to add to that.'],
};
