// The rules of the duel. No Phaser in here: step() advances the fight by exactly
// one 60Hz tick, and reports what happened in `events` for the scene to draw.
//
// Speeds are multiples of 1/8 so both sides get exactly the same arithmetic.
// Online, both players' machines run this and must agree to the last bit, so:
// no Math.random, no clocks, and trig only from trig.js.

import { atan2, cos, sin } from './trig.js';

// Three screens wide. The middle one is x 0 to 320, so the ends lie equally far to either side.
export const ARENA = { left: -306, right: 626, startGap: 110 };
export const HEIGHTS = ['low', 'mid', 'high'];

// ---- Tuning (ticks are 1/60s, distances are pixels) ----
export const TUNE = {
  walkForward: 0.875,
  walkBack: 0.75,
  minGap: 46,          // a levelled spear keeps the other knight this far away
  bareGap: 29,         // with both spears gone, only the knights themselves are in the way
  maxGap: 292,         // nobody backs out of sight: one screen apart at most. The fight can still go anywhere.
  spearReach: 41,      // body centre to spear tip while on guard
  strikeReach: 18,     // extra reach at full extension, plus the target's body
  lunge: 2,            // forward step per tick...
  lungeTicks: 4,       // ...for this many ticks of the strike

  windup: 14,
  windupLock: 7,       // height is locked for the last N ticks of the wind-up
  strike: 7,
  recover: 20,
  recoil: 24,          // attacker, after being blocked
  clash: 16,           // both, after spears meet
  stagger: 46,         // attacker, after being parried

  parryWindow: 14,     // move INTO the matching height this recently = parry
  parryRest: 18,       // hold still this long to earn another parry window

  // A parried knight can still turn the counter aside by thrusting into it just before it lands: this many ticks before, for a
  // low, mid or high one. The slower it is to come, the finer the timing. One press only: too early and the chance is gone.
  // Nobody is ever told.
  foilWindow: [9, 8, 6],
  costFoil: 24,        // on top of the breath a parried thrust has already cost

  // The dodge is a sway, not a step: it makes them miss but gives little ground.
  dodge: 20,
  sway: [1.75, 1.25, 0.25], // ground given per tick: early, middle, settling
  dodgeSafe: 13,
  dodgeCooldown: 40,

  // The answer: thrust straight after a dodge that made theirs miss, and it comes a little sooner, with a step to make up the ground.
  // Only if it would have reached them, or hopping back and stabbing would be a way to attack. Nobody is told.
  answerWithin: 24,    // ticks from when it goes past
  answerSooner: 4,
  answerTicks: 7,      // the step lasts this long...
  answerSpeed: 2,      // ...at this speed
  answerFrom: 17,      // as much further off as the dodge itself can have taken them

  // The sprint: double-tap a direction for a short run in armour. It buys distance, never safety.
  sprintTicks: 20,
  sprintCost: 28,      // backing off: three from fresh leave you nearly winded
  chargeCost: 40,      // running in, in plate
  chargeSpeed: 2,   // running in...
  retreatSpeed: 1.5,   // ...or backing off
  rushSpeed: 1.75,     // a thrust started on the run keeps carrying you a little, at this speed
  overrun: 8,         // extra time off balance when that thrust is stopped or misses

  // The lunge: a thrust pressed on the last step of a charge. It goes further, a block cannot hold it, and hit or blocked it
  // beats their spear down to the grass. Pressed any earlier in the run it is only a short, clumsy thrust. So it is if the run
  // has winded them, which it does to anyone whose heart was already at about 125 (`winded` less `chargeCost`).
  surgeFrom: 12,       // ticks into the charge...
  surgeLate: 4,        // ...until this long after it has ended
  surgeTicks: 14,      // it carries you for this long...
  surgeSpeed: 2,       // ...at this speed...
  surgeReach: 6,       // ...and reaches this much further
  surgeOverrun: 24,    // parried or dodged, you are wide open for this much longer
  flubTicks: 4,        // how long a thrust that came too early carries you
  smashed: 34,         // the blocker: driven back
  smashCost: 22,       // and shaken
  bindRush: 2,         // charging onto a matching spear locks it with this many taps in hand

  // The bind: both walk in at the same height and the spears lock.
  bindGap: 64,         // knights this close (and both advancing) lock spears
  bindTicks: 120,      // longest a bind can last
  bindLead: 9,         // this many taps ahead wins it outright
  bindTap: 2,          // heart rate per tap
  bindRest: 75,        // no new bind for this long afterwards
  slipZone: 7,         // a slip only works this many taps behind (too early = caught)...
  slipCatch: 14,       // ...and only if they tapped this recently (waiting beats a slip)
  slip: 12,            // ducking forward under their spear
  slipCost: 15,        // heart rate to slip
  slipPunish: 30,      // heart rate jump for the pusher who fell for it
  stumble: 50,         // ...who is then wide open for this long
  shoved: 30,          // loser of the push
  caught: 42,          // pressed dodge too early: helpless long enough for a quick leap to land
  bindLoss: 30,        // heart rate jump for the loser
  bindNoDodge: 60,     // loser cannot dodge for this long
  leapWindow: 60,      // the winner has this long to double-tap a leaping lunge
  leapTap: 12,         // the second tap must come this soon after the first
  leap: 16,            // time in the air; height locks for the last windupLock ticks
  leapTicks: 14,       // moving forward for this much of it...
  leapSpeed: 2.5,      // ...this fast
  leapCost: 20,        // on top of the thrust
  bindMute: 14,        // ignore leftover tapping so it can't become a thrust

  // Wounds mode: high kills. Mid bleeds, and finishes anyone already wounded.
  // Low goes for the legs and never kills: once is a limp, twice cripples, and the third puts you on one knee, bleeding to death.
  woundWindup: [15, 18, 24],   // low is quick; high kills, so it is slow and easy to read
  hurt: 24,            // reeling (and untouchable) after a wound
  shock: 15,           // heart rate jump when wounded
  bleedRest: 105,      // mid wound: heart rate never settles below this
  // An open wound tires you: the rate you can settle to creeps up for as long as the round lasts, faster with more of them.
  seep: 1 / 64,        // per wound per tick: about one beat a second
  seepMost: [0, 122, 140], // ...as far as this, by number of wounds. Past `recovered`, breath once lost never comes back.
  legsToCripple: 2,    // leg wounds that leave you winded for the rest of the round...
  legsToKneel: 3,      // ...and that bring you down on one knee. A low thrust into someone stumbling does it at once.
  crawl: 0.625,        // on one knee: what is left of even a cripple's walk...
  kneelLunge: 1,       // ...and of the step into a thrust
  // From there you bleed to death, but only while the other knight stays close enough to be in danger. Nobody is told that
  // backing off stops it. What they do find out is what the crowd thinks of anyone who will not finish what they started.
  bleedOut: 1200,      // 20 seconds
  bleedMore: 300,      // what another low thrust takes off that...
  lastBreath: 90,      // ...though never the last of it
  finishWithin: 84,    // this close counts as staying to finish it
  shirkAfter: 420,     // ticks of hanging back (seven seconds) before the crowd turns, unless out of breath or without a spear
  shirkCost: 5,        // favour lost for each tick after that...
  shirkLeast: -900,    // ...down to this
  shirkRest: 110,      // and they do not have to look far for another cabbage
  // A high thrust that only just gets there glances off the helmet instead: the helmet is gone for the rest of the round, and its
  // owner is left reeling, with next to no hope. It is a matter of distance alone, never of luck. Nobody is told.
  glance: 6,           // the point would have gone in by less than this. A lunge always goes in, and nobody on one knee is spared
  dazed: 90,           // they can neither move nor fight. Mid kills them now as well as high
  dazeRaise: 22,       // all they can do is get their spear up, and it takes this long to answer
  dazeReel: 8,         // ticks of staggering back, at half a pixel each
  limp: 0.625,         // low wound: walking speed
  limpDodge: 0.5,      // low wound: dodge distance...
  limpDodgeSafe: 7,    // ...and how long it is safe

  // Throwing the spear: hold up to aim, thrust to throw, let go to call it off. It can be tried from
  // anywhere, and falls short from too far; sooner from someone hurt or out of breath.
  throwHold: 18,       // up must be held this long before it is more than raising the spear
  throwReady: 12,      // then this long before it can leave the hand
  throwSwing: 160,     // the aim climbs from just below level to straight up, and comes down again to level, in this long
  throwStart: 12,      // ticks into aiming at which it passes level: quick throws are flat ones
  throwSpeed: 6,       // from a fresh arm
  skyKill: 60,         // in wounds mode, only a spear falling at least this steeply kills outright
  weakBody: 0.86,      // what is left of that speed with a body wound...
  weakLegs: 0.92,      // ...a leg wound...
  weakBreath: 0.88,    // ...and when winded. They add up.
  throwGravity: 0.23,
  throwCost: 30,
  pierced: 45,         // a thrown spear hits like a horse: the knight it wounds reels this long...
  pierceTicks: 16,     // ...driven back for this much of it
  wrench: 45,          // and the spear is torn loose this far in front of them, for the quicker knight
  costDeflect: 14,     // heart rate to knock one away
  thrown: 20,          // off balance after letting go
  calledOff: 8,        // the spear comes back down: no guard until it does
  fakeCost: 4,         // calling one off costs a little breath
  bodyHeight: 28,      // it hits if the point comes down inside this box...
  bodyWidth: 7,        // ...(half its width)
  bareSpeed: 1.25,     // an unarmed knight runs
  // With the spear gone there is still the helmet. The same buttons throw that. It wounds nobody, but rings whoever it hits, and the
  // thrower's head is bare for the rest of the round. Nobody is told.
  helmetOff: 6,        // it has left their head by this...
  helmetReady: 26,     // ...and can be thrown from here
  helmetSpeed: 5.4,
  helmetCost: 14,
  helmetWidth: 9,      // it is blunter than a spear, and easier to be hit by
  clonk: 38,           // what a knight stands there for, struck on the body...
  clonkHead: 76,       // ...on the helmet...
  clonkBare: 92,       // ...or where there is none
  beg: 110,            // ...or, asked to thrust, begs for mercy. It costs nothing, does nothing, and any other move ends it
  pickup: 16,
  pickupReach: 14,

  // The crowd's favour, which nobody is ever told about. It drains from whoever keeps backing off or does
  // nothing, comes back with any honest attempt, and does nothing at all until it is very low.
  // Whole numbers, about one a tick.
  favorMost: 200,      // as much as fighting alone can earn
  favorTried: 90,      // for a thrust in reach, a leap, a throw, a bind, or taking one on the spear
  triedWithin: 95,     // a thrust from further off than this fools nobody
  shyAfter: 420,       // this long without trying anything counts as hanging back
  giveGround: 180,     // ticks of backing off that nobody minds (a sprint back counts double)...
  regain: 4,           // ...each tick forward makes up for this many, and any attempt for all of them
  scorned: -260,       // below this they start naming names
  pelted: -640,        // below this something rotten is on its way
  favorPelted: 330,    // which makes them feel better
  peltRest: 420,       // and they have to find another
  peltFlight: 60,      // it flies at a spot, not at a knight: anyone who moves off that spot is safe
  peltFall: 10,        // past head height, and into the grass
  peltLead: 50,        // how many in a hundred throwers aim where you are walking to, not where you stand
  peltStray: 14,       // how far off their throw can be, either way
  peltWidth: 9,        // it hits if it comes down this close
  // The battle cry looks like nothing but noise. It plays to the crowd, if they are in the mood.
  cry: 105,            // nobody hurries one: only for when there is plenty of room
  cryHeard: 84,        // it has to be got out this far to count
  cryCost: 8,
  cryRest: 90,
  cryFavor: [160, 60, 0, -50], // the first of the round, the second... and nobody likes a show-off
  crySour: -110,       // from someone they are already going off it is only talk...
  cryTalk: -60,        // ...and makes it worse
  favorLoved: 230,     // more than fighting alone can earn: now and then they cheer the name
  favorFades: 30,      // ticks to lose each point above that most

  // However hard both are trying, nobody wants to stand here all night. From `fedUp` they only shout.
  fedUp: 2700,         // 45 seconds
  rain: [[3300, 270], [3900, 130]], // from this tick of the round, something is thrown at one of them this often...
  riot: [[4200, 30], [4800, 14], [5400, 8]], // ...and from these everyone joins in, at both of them and all over the place
  // But they will wait for as long as the spears keep meeting. Each time they do is worth this many ticks of patience, up to a
  // limit. While it lasts the rain stays light, and a riot dies down at the speed it grew. See `due`.
  thrill: 180,
  thrillMost: 360,
  riotAim: 25,         // how many in a hundred of those are thrown at somebody, rather than just thrown
  riotSplat: 38,       // there is no time to be stunned for long
  pity: 120,           // what being hit by that is worth when they choose whom to throw at next

  wiped: 75,           // once hit, nothing stuns them again for this long after: there is always a way through
  peltKinds: 9,        // what is in the baskets: see VEG in scene.js
  splat: 48,           // standing there with cabbage in your visor

  held: 130,           // how long the marshal has them wait...
  heldOn: 40,          // ...and this long before the end he says so
  heldRest: 300,       // and not again until this long afterwards

  buffer: 8,           // early presses are remembered this long

  bpmRest: 70,
  bpmMax: 180,
  winded: 165,         // at this heart rate you are winded...
  recovered: 125,      // ...until it falls to this
  costThrust: 20,
  costDodge: 22,
  costParried: 15,
  costBlock: 6,
  calmStill: 0.25,
  calmBusy: 0.0625,
  windedWindup: 6,
  windedRecover: 8,

  winsNeeded: 5,
  winsNeededWounds: 3,
  readyTicks: 75,
  heraldTicks: 345,    // before the first round of a fight that is announced: see `heralded`
  inHead: 45, thrownInHead: 67, // chances in a hundred that a spear to the head stays there. Only for show.
  armOff: 7, surgeArmOff: 25, // chances in a hundred that a killing thrust to the body takes an arm with it, and that a lunge does. Only for show too.
  overTicks: 190,
};

export const NO_INPUT = Object.freeze({});

function makeFighter(side) {
  return { side, dir: side === 0 ? 1 : -1, wins: 0, ...freshState(side) };
}

/** Degrees above level that a throw would leave at, `t` ticks into aiming.
 *  A quick one is flat, for someone close; the longer the hold the higher it goes, past the furthest throw to straight up. */
export const aimAngle = (t) => 90 * sin(Math.PI * (t - TUNE.throwStart) / TUNE.throwSwing);

/** The same for a helmet: level when it is off and ready to go, and up from there. */
export const heftAngle = (t) => aimAngle(Math.max(0, t - TUNE.helmetReady + TUNE.throwStart));

/** How much of their full strength a knight can put into a throw. */
export const arm = (f) => (f.body ? TUNE.weakBody : 1) * (f.legs ? TUNE.weakLegs : 1) * (f.winded ? TUNE.weakBreath : 1);

/** How fast a throw leaves at `deg` above level: [forwards, upwards]. */
export function throwVelocity(deg, strength = 1, fresh = TUNE.throwSpeed) {
  const up = deg * Math.PI / 180;
  const speed = fresh * strength;
  return [speed * cos(up), speed * sin(up)];
}

/** How far ahead of the thrower the point comes down. */
export function landsAfter(vx, vy) {
  let x = 6;
  let y = 28;
  for (;;) {
    vy -= TUNE.throwGravity;
    x += vx;
    y += vy;
    const slope = atan2(-vy, vx);
    if (vy < 0 && y - sin(slope) * 28 <= 0) return x + cos(slope) * 28;
  }
}

export const crippled = (f) => f.legs >= TUNE.legsToCripple;

/** Whether there is nothing on their head: it has gone, or it is in their hands. Any spear to a bare head kills. */
export const bareheaded = (f) => f.bare || (f.state === 'heft' && f.t >= TUNE.helmetOff) || (f.state === 'calloff' && !f.armed && f.t < 4);

/** On one knee, and bleeding to death. */
export const downed = (f) => f.legs >= TUNE.legsToKneel;

/** The heart never settles below this. A cripple's stays too fast to ever catch their breath. */
export function restingRate(f) {
  if (crippled(f)) return TUNE.winded;
  const base = f.body ? TUNE.bleedRest : TUNE.bpmRest;
  return Math.max(base, Math.min(TUNE.seepMost[Math.min(2, f.body + f.legs)], base + f.bled));
}

/** Ways to go when a blow to the body kills: 'classic' is the 2013 one, and `run` leaves the spear in them. Once in a while it is 'arm' instead: see `armOff`. Drawn by knight.js. */
const WAYS = ['classic', 'run', 'fold', 'flung', 'kneel', 'sit'];
/** To the head it is 'head' (off comes the helmet), or the spear stays: 'spike' from in front, 'pole' from above. */
export const STAYS = ['run', 'spike', 'pole'];
/** Or it stays only until whoever put it there has hauled it out: 'pry' from the head, 'boot' from the body. They have to be alive, and on their feet. */
export const HAULED = ['pry', 'boot'];

/** Ticks of a dodge during which nothing can hit. */
export const dodgeSafe = (f) => (f.legs ? TUNE.limpDodgeSafe : TUNE.dodgeSafe);

function freshState(side) {
  const mid = (ARENA.left + ARENA.right) / 2;
  return {
    x: mid + (side === 0 ? -1 : 1) * ARENA.startGap / 2,
    guard: 1,
    state: 'guard',     // guard charge retreat windup leap strike recover recoil stagger dodge bind shoved stumble slip hurt dazed throw thrown calloff pickup splat cry heft stunned dead
    t: 0,               // ticks spent in this state
    len: 0,             // how long this state lasts
    spent: false,       // this strike has already connected
    sinceMove: 999,     // ticks since the guard last changed
    parryAge: 999,      // ticks since the current parry window opened
    foil: null,         // once parried: ticks since they thrust to turn the counter aside
    dodgeCd: 0,
    missed: 0,          // ticks left in which a thrust is an answer to the one they dodged
    answer: false,      // and whether this thrust is one
    bufAttack: 0,
    bufDodge: 0,
    bufSprint: 0,
    lift: 0,            // ticks up has been held; 0 once that press can no longer become a throw
    lifting: false,     // up was down last tick
    sprintWay: 0,       // which way that sprint was asked for: 1 right, -1 left
    rush: false,        // this thrust was started on the run, and has not come to anything yet
    surge: false,       // ...and on the last step: a lunge
    ran: 999,           // ticks since a charge ended
    bpm: TUNE.bpmRest,
    winded: false,
    body: 0,            // body wounds, in wounds mode
    legs: 0,            // leg wounds
    bled: 0,            // how far open wounds have pushed up the resting heart rate
    ebb: TUNE.bleedOut, // on one knee: ticks of life left
    seat: false,        // and whether they went down sitting instead. Only for show
    shirk: 0,           // ticks spent keeping away from someone on one knee
    fate: null,         // once dead: { way (see WAYS), height, how }
    wound: null,        // the latest: 'mid' or 'low'
    bare: false,        // their helmet is off, knocked or thrown
    flung: false,       // ...by their own hand
    grope: null,        // dazed: { by, t }, the guard they have asked for and the ticks until it comes
    advancing: false,   // walking forward this tick
    taps: 0,            // pushes not yet applied in a bind
    tapAge: 999,        // ticks since the last push in a bind
    wantSlip: false,
    leap: 0,            // ticks left in which a double tap becomes a leap
    mute: 0,            // ticks left of ignoring thrust presses
    walked: 0,          // drives the walk cycle
    armed: true,        // false once the spear is thrown
    beg: 0,             // ticks before they can beg again
    begging: false,     // down on their knees
    pleas: 0,           // times they have begged this round
    favor: 0,           // what the crowd thinks of them
    idle: 0,            // ticks since they last tried anything
    given: 0,           // ticks of ground given and not made up for
    pity: 0,            // how much they have had thrown at them for the fight dragging on
    wiped: 0,           // ticks for which nothing thrown can stun them
    cries: 0,           // battle cries this round
    cryCd: 0,
    bufCry: 0,
  };
}

/** Spears meeting, which is what the crowd came for. */
const CONTACT = new Set(['block', 'parry', 'foil', 'clash', 'smash', 'wound', 'glance', 'bind', 'slip', 'deflect', 'swat', 'clonk']);

export class Duel {
  /** `heralded`: the two are announced before the first round, for as many ticks as it says, or as long as usual if it is only true. Until it begins they stand where they are, but may shout, or stab at the air. */
  constructor({ wounds = false, heralded = false } = {}) {
    this.wounds = wounds;
    this.heralded = heralded === true ? TUNE.heraldTicks : heralded;
    this.winsNeeded = wounds ? TUNE.winsNeededWounds : TUNE.winsNeeded;
    this.fighters = [makeFighter(0), makeFighter(1)];
    this.round = 1;
    this.phase = 'ready';   // ready -> fight -> over -> (ready | match)
    this.t = 0;
    this.freeze = 0;        // hit-stop
    this.held = 0;          // ticks for which the marshal still has them stand where they are
    this.heldCd = 0;        // ...and before he may be asked to again
    this.bind = null;       // { t, push } while spears are locked; push > 0 favours Red
    this.bindCd = 0;
    this.spears = [];       // thrown ones: { side, state: air fall lodged stuck flat, x, y, a (point down is +), at, ... }
    this.helmets = [];      // thrown ones: { side, state: air still, x, y, vx, vy, t, passed }
    this.pelts = [];        // rotten things in the air: { id, at (whom), x (where it comes down), t, kind }
    this.peltN = 0;
    this.peltCd = 0;
    this.thrill = 0;        // ticks for which the crowd is still caught up in the last exchange
    this.forgiven = 0;      // how much of a long round they do not hold against anyone
    this.winner = null;     // 0, 1 or 'both' once a round is decided
    this.lastWay = null;    // how the last knight to fall went, so that the next goes differently
    this.events = [];
  }

  /** Whether they are being announced just now. */
  get calling() { return !!this.heralded && this.round === 1 && this.phase === 'ready'; }

  get gap() { return this.fighters[1].x - this.fighters[0].x; }

  /** Inputs: left/right are held; sprint is 1 (right) or -1 (left) on the tick a direction is double-tapped; `upHeld` is true for as
   *  long as up is; up/down/dodge/cry are true only on the tick pressed; attack is how many times it was pressed (true counts as one). */
  step(in0 = NO_INPUT, in1 = NO_INPUT) {
    this.events = [];
    if (this.waits(in0.hold || in1.hold)) return this.events;
    const { calling } = this;
    const inputs = calling ? [in0, in1].map(({ up, down, attack, cry }) => ({ up, down, attack, cry })) : [in0, in1];
    const fs = this.fighters;

    // Remember presses even during hit-stop, so nothing feels dropped.
    if (this.phase === 'fight' || calling) {
      fs.forEach((f, i) => {
        if (f.state === 'bind') { // every tap counts, even during hit-stop
          f.taps += Number(inputs[i].attack ?? 0);
          if (inputs[i].dodge) f.wantSlip = true;
          return;
        }
        if (inputs[i].attack && f.mute === 0) f.bufAttack = TUNE.buffer;
        if (inputs[i].attack && f.state === 'stagger') f.foil ??= 0;
        if (inputs[i].dodge) f.bufDodge = TUNE.buffer;
        if (inputs[i].cry) f.bufCry = TUNE.buffer;
        if (inputs[i].sprint) { f.bufSprint = TUNE.buffer; f.sprintWay = inputs[i].sprint; }
      });
    }
    if (this.freeze > 0) {
      if (this.phase === 'fight') fs.forEach((f, i) => this.moveGuard(f, inputs[i]));
      this.freeze--;
      return this.events;
    }

    this.t++;
    if (this.phase === 'ready' && this.t >= (calling ? this.heralded : TUNE.readyTicks)) {
      this.setPhase('fight');
      this.emit('fight');
    } else if (this.phase === 'over' && this.t >= TUNE.overTicks) {
      if (fs.some((f) => f.wins >= this.winsNeeded)) {
        this.setPhase('match');
        this.emit('match', { who: this.winner });
      } else {
        this.nextRound();
      }
      return this.events;
    }

    const live = this.phase === 'fight';
    const attacked = fs.map((f) => ['windup', 'leap', 'strike', 'charge'].includes(fs[1 - f.side].state)); // before either acts
    const moves = fs.map((f, i) => this.act(f, live || calling ? inputs[i] : NO_INPUT, attacked[i]));
    this.moveBoth(calling ? [0, 0] : moves);
    if (this.bindCd > 0) this.bindCd--;
    this.stepThrown();
    this.stepHelmets();
    this.stepPelts();
    if (live && this.phase === 'fight') this.bleedOut();
    if (live) {
      this.judge(moves);
      this.pelting(moves);
      if (this.bind) this.stepBind();
      else if (this.shouldBind()) this.startBind();
      else if (this.phase === 'fight') this.resolveSpears();
    }
    return this.events;
  }

  /** Online, whoever has had to stop and wait for the other's buttons asks for a hold once they are back. It is a button like any other, so that it begins and ends
   *  at the same instant for everybody: everything stays just as it was, nobody can do anything, and then they are sent back to it together. */
  waits(asked) {
    if (this.held === 0) {
      if (this.heldCd > 0) this.heldCd--;
      if (!asked || this.phase !== 'fight' || this.heldCd > 0) return false;
      this.held = TUNE.held;
      this.heldCd = TUNE.heldRest;
      this.fighters.forEach((f) => { f.bufAttack = f.bufDodge = f.bufSprint = f.bufCry = 0; });
      this.emit('hold');
      return true;
    }
    if (--this.held === TUNE.heldOn) this.emit('onward');
    return true;
  }

  // ---- one fighter ----

  act(f, input, attacked) {
    f.t++;
    f.sinceMove++;
    f.parryAge++;
    if (f.foil !== null) f.foil++;
    f.ran++;
    if (f.dodgeCd > 0) f.dodgeCd--;
    if (f.missed > 0) f.missed--;
    if (f.mute > 0) f.mute--;
    if (f.cryCd > 0) f.cryCd--;
    if (f.wiped > 0) f.wiped--;
    f.advancing = false;
    this.moveGuard(f, input);

    // Holding up becomes aiming, but never while a thrust is on its way: then it is just a raised guard, and
    // stays one. Nor does a press from before a bind or a wound count.
    if (!input.upHeld || (!f.armed && f.bare) || attacked || ['bind', 'shoved', 'stumble', 'slip', 'hurt', 'dazed', 'stagger', 'splat', 'stunned'].includes(f.state)) f.lift = 0;
    else if (!f.lifting) f.lift = 1;
    else if (f.lift > 0) f.lift++;
    f.lifting = !!input.upHeld;

    let move = 0;
    if (f.state === 'throw') {
      // A thrust pressed too soon waits for the arm to be ready, even if up is let go meanwhile.
      if (f.bufAttack > 0) {
        if (f.t >= TUNE.throwReady) this.letFly(f);
        else f.bufAttack = TUNE.buffer;
      } else if (!input.upHeld) this.callOff(f);
    } else if (f.state === 'heft') {
      if (f.bufAttack > 0) {
        if (f.t >= TUNE.helmetReady) this.hurlHelmet(f);
        else f.bufAttack = TUNE.buffer;
      } else if (!input.upHeld) this.callOff(f);
    } else if (f.state === 'guard' && !f.armed && this.takeUp(f)) {
      // bending to the spear
    } else if (f.state === 'guard') {
      if (f.bufDodge > 0 && f.dodgeCd === 0 && !f.winded) {
        f.bufDodge = 0;
        f.bufSprint = 0;
        this.enter(f, 'dodge', TUNE.dodge);
        f.dodgeCd = TUNE.dodge + TUNE.dodgeCooldown;
        this.strain(f, TUNE.costDodge);
        this.emit('dodge', { who: f.side });
      } else if (f.bufAttack > 0 && f.armed) {
        this.windUp(f, f.ran <= TUNE.surgeLate);
      } else if (f.lift > TUNE.throwHold && !downed(f)) {
        f.bufSprint = 0;
        this.enter(f, f.armed ? 'throw' : 'heft', 0);
        this.emit(f.armed ? 'throwing' : 'hefting', { who: f.side });
      } else if (f.bufSprint > 0 && !f.winded) {
        const back = f.sprintWay !== f.dir;
        f.bufSprint = 0;
        this.enter(f, back ? 'retreat' : 'charge', TUNE.sprintTicks);
        this.strain(f, back || !f.armed ? TUNE.sprintCost : TUNE.chargeCost);
        this.emit('sprint', { who: f.side, back });
      } else if (f.bufCry > 0 && f.cryCd === 0 && !f.winded) {
        f.bufCry = 0;
        f.cryCd = TUNE.cry + TUNE.cryRest;
        this.enter(f, 'cry', TUNE.cry);
        this.strain(f, TUNE.cryCost);
        this.emit('cry', { who: f.side, x: f.x, n: f.cries });
      } else {
        const want = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        if (want !== 0) {
          const speed = want === f.dir ? TUNE.walkForward : TUNE.walkBack;
          move = want * speed * (f.winded ? 0.5 : 1) * (f.legs ? TUNE.limp : 1) * (downed(f) ? TUNE.crawl : 1) * (f.armed ? 1 : TUNE.bareSpeed);
          f.advancing = want === f.dir;
        }
      }
    } else if (f.state === 'charge' && f.bufAttack > 0 && f.armed) {
      this.windUp(f, true);
    } else if (f.state === 'windup' && f.leap > 0 && f.bufAttack > 0 && f.t <= TUNE.leapTap) {
      f.bufAttack = 0;
      f.leap = 0;
      f.rush = f.surge = false;
      this.enter(f, 'leap', TUNE.leap);
      this.strain(f, TUNE.leapCost);
      this.emit('leap', { who: f.side });
      this.tried(f);
    } else if ((f.state === 'windup' || f.state === 'leap') && f.t > f.len) {
      this.enter(f, 'strike', TUNE.strike);
      f.spent = false;
      this.emit('strike', { who: f.side });
    } else if (f.state === 'strike' && f.t > f.len) {
      this.enter(f, 'recover', TUNE.recover + (f.winded ? TUNE.windedRecover : 0) + this.overrun(f));
    } else if (['charge', 'retreat', 'recover', 'recoil', 'stagger', 'dodge', 'shoved', 'stumble', 'slip', 'hurt', 'dazed', 'thrown', 'calloff', 'pickup', 'splat', 'cry', 'stunned'].includes(f.state) && f.t > f.len) {
      if (f.state === 'charge') f.ran = 0;
      this.enter(f, 'guard', 0);
    }

    if (f.beg > 0) f.beg--;
    if (f.bufAttack > 0 && f.state === 'guard' && !f.armed && this.phase === 'fight') {
      f.bufAttack = 0;
      if (f.beg === 0) {
        f.beg = TUNE.beg;
        f.begging = true;
        this.emit('beg', { who: f.side, x: f.x, n: ++f.pleas });
      }
    }
    if (move !== 0 || f.beg === 0 || f.armed || f.state !== 'guard') f.begging = false;

    if (f.state === 'cry' && f.t === TUNE.cryHeard) this.heard(f);
    if (f.state === 'strike' && f.t < TUNE.lungeTicks) move = f.dir * (downed(f) ? TUNE.kneelLunge : TUNE.lunge);
    if (f.state === 'leap' && f.t < TUNE.leapTicks) move = f.dir * TUNE.leapSpeed;
    if (f.state === 'dodge') move = -f.dir * TUNE.sway[f.t < 4 ? 0 : f.t < 10 ? 1 : 2] * (f.legs ? TUNE.limpDodge : 1);
    if (f.state === 'charge') move = f.dir * TUNE.chargeSpeed * (f.legs ? TUNE.limp : 1);
    if (f.state === 'retreat') move = -f.dir * TUNE.retreatSpeed * (f.legs ? TUNE.limp : 1);
    if (f.state === 'windup' && f.rush && f.t < (f.surge ? TUNE.surgeTicks : TUNE.flubTicks)) move = f.dir * (f.surge ? TUNE.surgeSpeed : TUNE.rushSpeed) * (f.legs ? TUNE.limp : 1);
    if (f.state === 'windup' && f.answer && f.t < TUNE.answerTicks) move = f.dir * TUNE.answerSpeed * (f.legs ? TUNE.limp : 1);
    f.advancing ||= f.state === 'charge';
    if (f.state === 'recoil' && f.t < 6) move = -f.dir;
    if (f.state === 'shoved' && f.t < 8) move = -f.dir * 2;
    if (f.state === 'hurt' && f.t < (f.len > TUNE.hurt ? TUNE.pierceTicks : 8)) move = -f.dir * 1.5;
    if (f.state === 'dazed') {
      if (f.t < TUNE.dazeReel) move = -f.dir * 0.5;
      if (f.grope && --f.grope.t <= 0) {
        f.guard += f.grope.by;
        f.grope = null;
      }
    }
    if (f.state === 'stunned' && f.t < TUNE.dazeReel) move = -f.dir * 0.5;
    if (f.state === 'stumble' && f.t < 7) move = f.dir * 2;
    if (f.state === 'slip' && f.t < 9) move = f.dir * 2;

    if (f.bufAttack > 0 && f.state !== 'slip' && f.state !== 'calloff') f.bufAttack--; // a thrust asked for mid-slip, or behind a faked throw, always comes
    if (f.bufDodge > 0) f.bufDodge--;
    if (f.bufSprint > 0) f.bufSprint--;
    if (f.bufCry > 0) f.bufCry--;
    if (f.leap > 0) f.leap--;

    const still = f.state === 'guard' && move === 0;
    if (this.phase === 'fight' && f.state !== 'dead') f.bled += (f.body + f.legs) * TUNE.seep;
    f.bpm = Math.max(restingRate(f), f.bpm - (still ? TUNE.calmStill : TUNE.calmBusy));
    if (f.winded && f.bpm <= TUNE.recovered) {
      f.winded = false;
      this.emit('recovered', { who: f.side });
    }
    return move;
  }

  moveGuard(f, input) {
    const want = (input.up ? 1 : 0) - (input.down ? 1 : 0);
    if (want === 0 || !f.armed) return;
    if (f.state === 'dazed') { // one thing at a time, and slowly. Never a parry.
      if (!f.grope && f.guard + want >= 0 && f.guard + want <= 2) f.grope = { by: want, t: TUNE.dazeRaise };
      return;
    }
    const locked = f.state === 'strike' || f.state === 'stagger' || f.state === 'stumble' || f.state === 'dead' || f.state === 'bind' || f.state === 'splat' || f.state === 'cry' || f.state === 'stunned'
      || f.state === 'charge' || f.state === 'retreat' || (f.state === 'windup' && f.rush) // a run commits you to a height
      || ((f.state === 'windup' || f.state === 'leap') && f.t > f.len - TUNE.windupLock);
    const next = f.guard + want;
    if (locked || next < 0 || next > 2) return;
    // Only a change made from rest opens a parry window, so mashing up/down can't parry.
    if (f.sinceMove >= TUNE.parryRest) f.parryAge = 0;
    f.sinceMove = 0;
    f.guard = next;
    // A feint takes as long as the thrust it turns into.
    if (this.wounds && f.state === 'windup') f.len = Math.max(this.windupFor(f), f.t + TUNE.windupLock);
  }

  // ---- throwing ----

  /** The pump fake: the spear comes back down, ready for anything asked for meanwhile. */
  callOff(f) {
    this.enter(f, 'calloff', TUNE.calledOff);
    this.strain(f, TUNE.fakeCost);
    this.emit('fake', { who: f.side });
  }

  letFly(f) {
    const [forward, upward] = throwVelocity(aimAngle(f.t), arm(f));
    const exact = (n) => Math.round(n * 64) / 64; // so both sides fly identically
    // Never out of the arena or out of sight: an overshoot comes down where someone can still reach it.
    const vy = exact(upward);
    const room = Math.min(TUNE.maxGap, f.side === 0 ? ARENA.right - f.x : f.x - ARENA.left) + 12;
    let vx = exact(forward);
    while (vx > 0 && landsAfter(vx, vy) > room) vx -= 1 / 64;
    f.bufAttack = f.lift = 0; // so that up has to be let go before it can mean the helmet
    f.armed = false;
    this.enter(f, 'thrown', TUNE.thrown);
    this.strain(f, TUNE.throwCost);
    this.spears.push({
      side: f.side, dir: f.dir, state: 'air', x: f.x + f.dir * 6, y: 28, t: 0, passed: false,
      vx: f.dir * vx, vy, a: -aimAngle(f.t),
    });
    this.emit('throw', { who: f.side });
    this.tried(f);
  }

  takeUp(f) {
    const i = this.spears.findIndex((s) => (s.state === 'flat' || s.state === 'stuck') && Math.abs(s.at - f.x) <= TUNE.pickupReach);
    if (i < 0) return false;
    this.spears.splice(i, 1);
    f.armed = true;
    f.guard = 0;
    f.sinceMove = f.parryAge = 999;
    f.bufAttack = 0;
    this.enter(f, 'pickup', TUNE.pickup);
    this.emit('pickup', { who: f.side });
    return true;
  }

  stepThrown() {
    for (const s of this.spears) {
      s.t++;
      if (s.state === 'air') this.fly(s);
      else if (s.state === 'fall') {
        // Knocked down: tumbles to where it was sent.
        const k = Math.min(1, s.t / 26);
        s.x = s.from + (s.at - s.from) * k;
        s.y = s.top * (1 - k) + 60 * k * (1 - k);
        s.a = -360 * k;
        if (k === 1) Object.assign(s, { state: 'flat', y: 1, a: 0 });
      } else if (s.state === 'lodged' && s.t > 22) {
        s.y = Math.max(1, s.y - 1.5);
        s.a *= 0.85;
      }
    }
  }

  fly(s) {
    s.vy -= TUNE.throwGravity;
    s.x += s.vx;
    s.y += s.vy;
    const slope = atan2(-s.vy, Math.abs(s.vx));
    s.a = slope * 180 / Math.PI;
    // Kept in 1/64ths, like the speed.
    const tip = s.x + s.dir * Math.round(cos(slope) * 28 * 64) / 64;
    const high = s.y - sin(slope) * 28;
    const inside = (f) => f.state !== 'dead' && high <= TUNE.bodyHeight && high > 0 && Math.abs(tip - f.x) <= TUNE.bodyWidth;
    const def = this.fighters[1 - s.side];
    if (!s.passed && inside(def)) {
      this.meet(s, def, high);
      if (s.state !== 'air') return;
    }
    // Straight up comes straight down.
    const own = this.fighters[s.side];
    if (s.vy < 0 && s.t > 30 && this.phase === 'fight' && inside(own)) {
      Object.assign(s, { state: 'lodged', t: 0, at: own.x });
      this.endRound([own], 2, 'own');
      return;
    }
    if (high <= 0 && s.vy < 0) {
      Object.assign(s, { state: 'stuck', at: tip });
      this.emit('stick', { x: tip });
    }
  }

  /** The point has reached the other knight. Steep throws need a raised spear; flat ones, a matching height. */
  meet(s, def, high) {
    s.passed = true;
    const height = high > 20 ? 2 : high > 11 ? 1 : 0;
    const guard = s.a > 45 ? 2 : height;
    if (def.state === 'hurt' || (def.state === 'dodge' && def.t <= dodgeSafe(def))) {
      this.emit('whoosh', { who: def.side });
    } else if (def.armed && def.state === 'guard' && def.guard === guard) {
      // Turned aside, to land between you. Met just in time, it goes behind the defender.
      const clean = def.parryAge <= TUNE.parryWindow;
      const to = clean ? def.x + s.dir * 40 : (this.fighters[s.side].x + def.x) / 2;
      Object.assign(s, { state: 'fall', t: 0, from: s.x, top: s.y, at: Math.max(ARENA.left + 4, Math.min(ARENA.right - 4, to)) });
      this.strain(def, TUNE.costDeflect);
      this.freeze = 5;
      this.emit('deflect', { who: def.side, x: def.x, height: guard, clean });
    } else if (this.wounds && s.a < TUNE.skyKill && !(height === 2 && bareheaded(def)) && !this.fatal(Math.min(height, 1), def)) {
      // Never a clean kill of anyone with a helmet on, however high it hits: it wounds, or finishes someone already wounded. The spear drops in front of them.
      Object.assign(s, { state: 'fall', t: 0, from: s.x, top: s.y, at: Math.max(ARENA.left + 4, Math.min(ARENA.right - 4, def.x - s.dir * TUNE.wrench)) });
      this.applyWound(def, height === 0 ? 'low' : 'mid', false, TUNE.pierced);
    } else {
      Object.assign(s, { state: 'lodged', t: 0, at: def.x });
      if (this.winner === def.side) def.wins--; // the thrower died while it was in the air
      this.endRound([def], height, s.a > 45 ? 'sky' : 'thrown');
    }
  }

  // ---- and the helmet ----

  hurlHelmet(f) {
    const [forward, upward] = throwVelocity(heftAngle(f.t), arm(f), TUNE.helmetSpeed);
    const exact = (n) => Math.round(n * 64) / 64;
    f.bufAttack = f.lift = 0;
    f.bare = f.flung = true;
    this.enter(f, 'thrown', TUNE.thrown);
    this.strain(f, TUNE.helmetCost);
    this.helmets.push({ side: f.side, state: 'air', x: f.x + f.dir * 6, y: 27, vx: f.dir * exact(forward), vy: exact(upward), t: 0, passed: false });
    this.emit('lob', { who: f.side });
    this.tried(f);
  }

  /** Something has happened to them with the helmet in their hands. */
  dropHelmet(f) {
    if (f.bare || !bareheaded(f) || (f.state === 'calloff' && f.t >= f.len)) return;
    f.bare = f.flung = true;
    this.helmets.push({ side: f.side, state: 'air', x: f.x - f.dir * 6, y: 26, vx: -f.dir * 0.5, vy: 0, t: 0, passed: true });
  }

  stepHelmets() {
    for (const h of this.helmets) {
      h.t++;
      if (h.state !== 'air') continue;
      h.vy -= TUNE.throwGravity;
      h.x += h.vx;
      h.y += h.vy;
      if (h.x < ARENA.left || h.x > ARENA.right) { h.x = Math.max(ARENA.left, Math.min(ARENA.right, h.x)); h.vx *= -0.25; }
      const def = this.fighters[1 - h.side], own = this.fighters[h.side];
      const on = (f) => f.state !== 'dead' && h.y > 0 && h.y <= TUNE.bodyHeight + 2 && Math.abs(h.x - f.x) <= TUNE.helmetWidth;
      if (!h.passed && this.phase === 'fight') {
        if (on(def)) this.helmetMeets(h, def);
        else if (h.vy < 0 && h.t > 30 && on(own)) this.clonk(h, own); // what goes up
      }
      if (h.y > 3) continue;
      h.y = 3;
      this.emit('clatter', { x: h.x, hard: Math.min(1, -h.vy / 4) });
      if (h.vy > -1.2) Object.assign(h, { state: 'still', passed: true, vx: 0, vy: 0 });
      else { h.passed = true; h.vy *= -0.4; h.vx *= 0.5; }
    }
  }

  helmetMeets(h, def) {
    const height = h.y > 20 ? 2 : h.y > 11 ? 1 : 0;
    if (def.state === 'hurt' || (def.state === 'dodge' && def.t <= dodgeSafe(def))) {
      h.passed = true;
      this.emit('whoosh', { who: def.side });
    } else if (def.armed && def.state === 'guard' && def.guard === height) {
      Object.assign(h, { passed: true, vx: h.vx * -0.5, vy: 2 });
      this.freeze = 3;
      this.emit('swat', { who: def.side, x: def.x, height });
    } else this.clonk(h, def, height);
  }

  /** It rings them, whatever they were in the middle of. Nobody already helpless is any more so for it. */
  clonk(h, f, height = 2) {
    Object.assign(h, { passed: true, vx: h.vx * -0.25, vy: 1.5 });
    const len = height < 2 ? TUNE.clonk : bareheaded(f) ? TUNE.clonkBare : TUNE.clonkHead;
    this.freeze = height === 2 ? 7 : 4;
    this.emit('clonk', { who: f.side, x: f.x, height, own: f.side === h.side });
    if (['dazed', 'stunned', 'stumble', 'stagger'].includes(f.state) && f.len - f.t >= len) return;
    f.bufAttack = f.bufDodge = f.bufSprint = f.bufCry = f.leap = 0;
    f.rush = f.surge = false;
    this.enter(f, 'stunned', len);
  }

  windupFor(f) {
    return (this.wounds ? TUNE.woundWindup[f.guard] : TUNE.windup) + (f.winded ? TUNE.windedWindup : 0) - (f.answer ? TUNE.answerSooner : 0);
  }

  windUp(f, rush) {
    f.bufAttack = 0;
    f.rush = rush;
    f.surge = rush && !f.winded && (f.state !== 'charge' || f.t >= TUNE.surgeFrom);
    f.ran = 999;
    f.answer = f.missed > 0 && !rush;
    f.missed = 0;
    this.enter(f, 'windup', this.windupFor(f));
    this.strain(f, TUNE.costThrust);
    this.emit('windup', { who: f.side });
    if (rush) this.emit(f.surge ? 'surge' : 'flub', { who: f.side });
    if (f.answer) this.emit('answer', { who: f.side });
    if (this.gap <= TUNE.triedWithin) this.tried(f);
  }

  /** Momentum costs extra balance when a thrust on the run comes to nothing. */
  overrun(f) { return !f.rush ? 0 : f.surge ? TUNE.surgeOverrun : TUNE.overrun; }

  /** Their spear is knocked to the grass. Counts as rest, so coming up in time is a parry. */
  beatDown(f) {
    f.guard = 0;
    f.sinceMove = f.parryAge = 999;
  }

  enter(f, state, len) {
    if (state !== 'thrown' && state !== 'calloff') this.dropHelmet(f);
    f.state = state;
    f.t = 0;
    f.len = len;
  }

  strain(f, amount) {
    f.bpm = Math.min(TUNE.bpmMax, f.bpm + amount);
    if (!f.winded && f.bpm >= TUNE.winded) {
      f.winded = true;
      this.emit('winded', { who: f.side });
    }
  }

  // ---- the crowd ----

  tried(f) {
    f.idle = 0;
    f.given = 0;
    this.please(f, TUNE.favorTried);
  }

  /** Fighting wins favour up to a point, and never costs any already won by other means. */
  please(f, n) {
    f.favor = Math.max(f.favor, Math.min(TUNE.favorMost, f.favor + n));
  }

  /** What they make of a battle cry. It never counts as trying: shouting is not fighting. */
  heard(f) {
    const sour = f.favor <= TUNE.crySour;
    const worth = sour ? TUNE.cryTalk : TUNE.cryFavor[Math.min(f.cries, TUNE.cryFavor.length - 1)];
    f.favor += worth;
    f.cries++;
    this.emit('heard', { who: f.side, how: sour ? 'talk' : worth > 0 ? 'cheer' : 'again', n: f.cries });
  }

  /** What the crowd makes of this tick. Getting your breath back, or running for a spear, is fair enough. */
  judge(moves) {
    if (this.bind || this.phase !== 'fight') return;
    this.fighters.forEach((f, i) => {
      if (downed(f)) return; // nobody asks more of them than that
      const foe = this.fighters[1 - i];
      if (downed(foe) && this.gap > TUNE.finishWithin && !f.advancing) {
        if (f.armed && !f.winded) f.shirk = Math.min(TUNE.shirkAfter + 60, f.shirk + 1); // so that coming back is soon forgiven
        if (f.shirk > TUNE.shirkAfter) f.favor = Math.min(f.favor, Math.max(TUNE.shirkLeast, f.favor - TUNE.shirkCost));
      } else f.shirk = Math.max(0, f.shirk - 2);
      f.idle++;
      const back = moves[i] * f.dir < 0 && (f.state === 'guard' || f.state === 'retreat');
      const cost = f.state === 'retreat' ? 2 : 1;
      if (back && f.armed && !f.winded) {
        // Stepping back is part of fighting. Only going on and on with it looks bad.
        if (f.given >= TUNE.giveGround) f.favor -= cost;
        else f.given += cost;
      } else if (f.advancing) {
        f.given = Math.max(0, f.given - TUNE.regain);
        this.please(f, 1);
      }
      if (f.favor > TUNE.favorMost && this.t % TUNE.favorFades === 0) f.favor--;
      if (f.idle > TUNE.shyAfter) f.favor--;
    });
  }

  /** Whoever has someone at their mercy and will not come and finish it: 0, 1 or null. */
  get shirker() {
    const i = this.fighters.findIndex((f) => f.shirk > TUNE.shirkAfter);
    return i < 0 ? null : i;
  }

  /** Life runs out of anyone on one knee, for as long as the other stays within reach of them. If both are down, nothing stops it.
   *  Someone who has lost their spear cannot finish it, so then it only slows: otherwise neither could ever end it. */
  bleedOut() {
    const down = this.fighters.filter(downed);
    if (!down.length) return;
    if (down.length === 1 && this.gap > TUNE.finishWithin && (this.fighters[1 - down[0].side].armed || this.t % 2)) return;
    down.forEach((f) => { f.ebb--; });
    const gone = down.filter((f) => f.ebb <= 0);
    if (gone.length) this.endRound(gone, 0, 'bled');
  }

  /** How long the round has felt. An exciting one never feels longer than when the first cabbage is due. */
  get due() { return this.t - this.forgiven; }

  /** What comes over the rail, and at whom. */
  pelting(moves) {
    if (this.thrill > 0) {
      this.thrill--;
      this.forgiven = Math.max(0, Math.min(this.t - TUNE.rain[0][0], this.forgiven + 2));
    }
    const now = (stages) => stages.filter(([from]) => this.due >= from).pop()?.[1];
    const riot = now(TUNE.riot);
    const { shirker } = this;
    const every = riot ?? (shirker === null ? now(TUNE.rain) : undefined);
    if (this.phase !== 'fight' || (this.bind && !riot)) return;
    if (every || shirker !== null) this.peltCd = Math.min(this.peltCd, every ?? TUNE.shirkRest);
    if (this.peltCd > 0) { this.peltCd--; return; }
    const { fighters } = this;
    const least = shirker === null ? Math.min(fighters[0].favor, fighters[1].favor) : fighters[shirker].favor;
    if (!every && least > TUNE.pelted) return;
    const stir = (n) => this.stir(n);
    // The one they like least gets it. If a stalemate leaves nothing to choose, both do; but once they are only
    // fed up it is one at a time, so that the other can make something of it. In a riot nobody is choosing much.
    const worse = every ? this.unluckier(stir(3)) : null;
    const targets = riot ? [stir(4) < 60 ? worse : fighters[1 - worse.side]] : worse ? [worse] : shirker !== null ? [fighters[shirker]] : fighters.filter((f) => f.favor === least);
    for (const f of targets) {
      const aimed = !riot || stir(5) < TUNE.riotAim;
      const walk = stir(0) < TUNE.peltLead ? moves[f.side] * TUNE.peltFlight : 0;
      const off = aimed ? walk + (stir(1) % (2 * TUNE.peltStray + 1) - TUNE.peltStray) * f.dir : (Math.trunc(stir(1) * 1.3) - 45) * f.dir;
      this.pelts.push({ id: ++this.peltN, at: f.side, x: Math.max(ARENA.left, Math.min(ARENA.right, f.x + off)), t: 0, kind: stir(2) % TUNE.peltKinds });
      this.emit('pelt', { who: f.side, id: this.peltN });
      if (every && !riot) f.pity += TUNE.pity;
      if (f.favor <= TUNE.pelted) f.favor += TUNE.favorPelted;
    }
    this.peltCd = every ?? TUNE.peltRest;
  }

  /** Luck, 0 to 99. It must come out the same on every machine and for either side, so it is stirred from the state of the fight. */
  stir(n) {
    const [a, b] = this.fighters;
    let h = Math.imul(this.t + this.round * 8191, 0x9e3779b1) ^ Math.imul((a.favor + b.favor) * 131 + this.peltN * 17 + n + 1, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    return ((h ^ (h >>> 15)) >>> 0) % 100;
  }

  /** Whoever they would sooner throw at: out of favour first, then whoever has come forward least, then a coin. */
  unluckier(coin) {
    const [a, b] = this.fighters;
    const by = (a.favor + a.pity) - (b.favor + b.pity) || a.walked - b.walked || b.idle - a.idle || coin % 2 * 2 - 1;
    return by < 0 ? a : b;
  }

  stepPelts() {
    const riot = this.due >= TUNE.riot[0][0];
    for (const p of this.pelts) {
      p.t++;
      const under = p.t === TUNE.peltFlight && this.phase === 'fight'
        && this.fighters.find((f) => Math.abs(f.x - p.x) <= TUNE.peltWidth && !['dodge', 'slip', 'dead'].includes(f.state));
      if (!under && p.t < TUNE.peltFlight + TUNE.peltFall) continue;
      p.done = true;
      this.emit('splat', { who: under ? under.side : p.at, x: p.x, kind: p.kind, hit: !!under, id: p.id });
      // It only stops someone who was not busy fighting.
      if (under && under.wiped === 0 && ['guard', 'throw', 'heft', 'calloff', 'retreat', 'cry'].includes(under.state)) {
        const len = riot ? TUNE.riotSplat : TUNE.splat;
        under.bufAttack = under.bufDodge = under.bufSprint = under.bufCry = 0;
        under.wiped = len + TUNE.wiped;
        this.enter(under, 'splat', len);
      }
    }
    this.pelts = this.pelts.filter((p) => !p.done);
  }

  // ---- both fighters ----

  moveBoth(moves) {
    const [a, b] = this.fighters;
    const from = [a.x, b.x];
    a.x = Math.max(ARENA.left, a.x + moves[0]);
    b.x = Math.min(ARENA.right, b.x + moves[1]);

    // Spears hold the knights apart: whoever stepped in gives the ground back.
    const over = (a.armed || b.armed ? TUNE.minGap : TUNE.bareGap) - this.gap;
    if (over > 0) {
      const inA = Math.max(0, a.x - from[0]);
      const inB = Math.max(0, from[1] - b.x);
      let backA = Math.min(inA, over / 2);
      const backB = Math.min(inB, over - backA);
      backA = Math.min(inA, over - backB);
      a.x -= backA;
      b.x += backB;
    }
    // And nobody leaves the fight: whoever stepped away stays where they were.
    const apart = this.gap - TUNE.maxGap;
    if (apart > 0) {
      const outA = Math.max(0, from[0] - a.x);
      const outB = Math.max(0, b.x - from[1]);
      let backA = Math.min(outA, apart / 2);
      const backB = Math.min(outB, apart - backA);
      backA = Math.min(outA, apart - backB);
      a.x += backA;
      b.x -= backB;
    }
    a.walked += (a.x - from[0]) * a.dir;
    b.walked += (b.x - from[1]) * b.dir;
  }

  // ---- the bind ----

  shouldBind() {
    const [a, b] = this.fighters;
    // Both walking in, or one charging onto a spear held ready at the same height.
    const met = (a.advancing && b.advancing) || (a.state === 'charge' && b.state === 'guard') || (b.state === 'charge' && a.state === 'guard');
    return this.bindCd === 0 && !downed(a) && !downed(b) && a.armed && b.armed && met && a.guard === b.guard && this.gap <= TUNE.bindGap;
  }

  startBind() {
    const rush = this.fighters.reduce((n, f) => n + (f.state === 'charge' ? f.dir : 0), 0);
    this.bind = { t: 0, push: rush * TUNE.bindRush };
    for (const f of this.fighters) {
      this.enter(f, 'bind', TUNE.bindTicks);
      this.tried(f);
      f.taps = 0;
      f.tapAge = 999;
      f.wantSlip = false;
      f.bufAttack = 0;
      f.bufDodge = 0;
      f.bufSprint = 0;
    }
    this.freeze = 4;
    this.emit('bind', { height: this.fighters[0].guard });
  }

  stepBind() {
    const { bind, fighters: fs } = this;
    const [a, b] = fs;
    bind.t++;

    fs.forEach((f) => {
      f.tapAge++;
      for (; f.taps > 0; f.taps--) {
        f.tapAge = 0;
        bind.push += f.dir * (f.winded ? 0.5 : 1);
        this.strain(f, TUNE.bindTap);
        this.emit('push', { who: f.side });
      }
    });

    // Slip at the brink and they fall past you. Any earlier and you are caught.
    const [tryA, tryB] = fs.map((f) => f.wantSlip && !f.winded);
    for (const f of fs) {
      if (f.wantSlip && f.winded) this.emit('noslip', { who: f.side });
      f.wantSlip = false;
    }
    if (tryA || tryB) {
      const free = fs.find((f, i) => [tryA, tryB][i] && this.canSlip(f));
      if (free) this.slipFree(free, fs[1 - free.side]);
      else if (tryA && tryB) this.endBind(null);
      else this.endBind(tryA ? b : a, TUNE.caught);
      return;
    }
    if (Math.abs(bind.push) >= TUNE.bindLead || bind.t >= TUNE.bindTicks) {
      this.endBind(Math.abs(bind.push) < 1 ? null : bind.push > 0 ? a : b);
      return;
    }

    // Ease out to spear's length, then slide towards whoever is losing.
    if (this.gap < TUNE.bindGap) {
      a.x = Math.max(ARENA.left, a.x - 1);
      b.x = Math.min(ARENA.right, b.x + 1);
    }
    const slide = Math.max(-0.5, Math.min(0.5, bind.push * 0.125));
    const room = slide > 0 ? ARENA.right - b.x : a.x - ARENA.left;
    const by = Math.sign(slide) * Math.min(Math.abs(slide), room);
    a.x += by;
    b.x += by;
  }

  /** `winner` shoves the other back; null means they break apart evenly. */
  endBind(winner, length = TUNE.shoved) {
    this.closeBind();
    for (const f of this.fighters) {
      f.mute = TUNE.bindMute;
      if (!winner) this.enter(f, 'recoil', TUNE.clash);
      else if (f === winner) {
        this.enter(f, 'guard', 0);
        f.leap = TUNE.leapWindow;
      } else {
        this.enter(f, 'shoved', length);
        this.beatDown(f);
        this.strain(f, TUNE.bindLoss);
        f.dodgeCd = Math.max(f.dodgeCd, TUNE.bindNoDodge);
      }
    }
    this.freeze = 5;
    this.emit(winner ? 'shove' : 'part', { who: winner?.side, caught: length === TUNE.caught });
  }

  /** `f` ducks under and in; `other` lurches past, open to a killing thrust. */
  slipFree(f, other) {
    this.closeBind();
    this.strain(f, TUNE.slipCost);
    this.enter(f, 'slip', TUNE.slip);
    other.mute = TUNE.bindMute;
    this.enter(other, 'stumble', TUNE.stumble);
    this.strain(other, TUNE.slipPunish);
    this.freeze = 7;
    this.emit('slip', { who: f.side });
  }

  /** True while pressing dodge would slip `f` out of the bind. */
  canSlip(f) {
    const other = this.fighters[1 - f.side];
    return !!this.bind && !f.winded && -this.bind.push * f.dir >= TUNE.slipZone && other.tapAge <= TUNE.slipCatch;
  }

  closeBind() {
    this.bind = null;
    this.bindCd = TUNE.bindRest;
  }

  resolveSpears() {
    const [a, b] = this.fighters;
    const striking = (f) => f.state === 'strike' && !f.spent;

    if (striking(a) && striking(b) && a.guard === b.guard) {
      for (const f of [a, b]) {
        f.spent = true;
        this.enter(f, 'recoil', TUNE.clash);
      }
      this.freeze = 5;
      this.emit('clash', { x: (a.x + b.x) / 2, height: a.guard });
      return;
    }

    for (const [atk, def] of [[a, b], [b, a]]) {
      if (striking(atk) && def.state === 'dodge' && def.t <= dodgeSafe(def) && this.gap <= TUNE.spearReach + TUNE.strikeReach + TUNE.answerFrom) def.missed = TUNE.answerWithin;
    }

    // Decide both outcomes before applying either, so neither side has priority.
    const results = [[a, b], [b, a]].map(([atk, def]) => (striking(atk) ? this.outcome(atk, def) : null));
    const dead = [];
    const wounded = [];
    const dazed = [];
    results.forEach((res, i) => {
      if (!res) return;
      const atk = this.fighters[i];
      const def = this.fighters[1 - i];
      const x = def.x + def.dir * 6;
      atk.spent = true;
      if (res === 'hit') {
        (this.glances(atk, def) ? dazed : this.lethal(atk, def) ? dead : wounded).push(def);
      } else if (res === 'parry') {
        this.tried(def);
        atk.foil = null;
        this.enter(atk, 'stagger', TUNE.stagger + this.overrun(atk));
        this.strain(atk, TUNE.costParried);
        this.freeze = 9;
        this.emit('parry', { who: def.side, x: x + def.dir * 14, height: def.guard });
      } else if (res === 'foil') {
        // Knocked aside at the last instant: nobody is hurt, and they start again.
        this.tried(def);
        this.enter(def, 'recoil', TUNE.clash);
        this.enter(atk, 'recoil', TUNE.clash);
        def.bufAttack = 0;
        this.strain(def, TUNE.costFoil);
        this.freeze = 9;
        this.emit('foil', { who: def.side, x: x + def.dir * 14, height: atk.guard });
      } else if (atk.surge) {
        // Straight through it: no wound, but they are thrown back with their spear in the grass.
        const height = def.guard;
        atk.rush = false;
        this.enter(def, 'shoved', TUNE.smashed);
        this.beatDown(def);
        this.strain(def, TUNE.smashCost);
        this.tried(def);
        this.freeze = 8;
        this.emit('smash', { who: atk.side, x: x + def.dir * 14, height });
      } else {
        this.enter(atk, 'recoil', TUNE.recoil + this.overrun(atk));
        this.strain(def, TUNE.costBlock);
        this.tried(def);
        this.freeze = 4;
        this.emit('block', { who: def.side, x: x + def.dir * 14, height: def.guard });
      }
    });
    const kinds = wounded.map((f) => (this.fighters[1 - f.side].guard === 0 ? 'low' : 'mid')); // before any spear is beaten down
    wounded.forEach((f, i) => {
      const by = this.fighters[1 - f.side];
      this.applyWound(f, kinds[i], by.surge);
      by.rush = false;
      if (by.surge) this.beatDown(f);
    });
    dazed.forEach((f) => this.daze(f));
    if (dead.length) this.endRound(dead);
  }

  /** Whether a thrust that has landed only caught the helmet with its tip: how far in it is, and what is left of the step behind it. */
  glances(atk, def) {
    if (!this.wounds || atk.guard !== 2 || atk.surge || bareheaded(def) || downed(def)) return false;
    const left = Math.max(0, TUNE.lungeTicks - 1 - atk.t) * (downed(atk) ? TUNE.kneelLunge : TUNE.lunge);
    return TUNE.spearReach + TUNE.strikeReach - this.gap + left < TUNE.glance;
  }

  daze(f) {
    f.bare = true;
    f.grope = null;
    f.leap = 0;
    f.rush = f.surge = false;
    f.bufAttack = f.bufDodge = f.bufSprint = f.bufCry = 0;
    this.enter(f, 'dazed', TUNE.dazed);
    this.beatDown(f);
    this.strain(f, TUNE.shock);
    this.freeze = 10;
    this.emit('glance', { who: f.side, x: f.x, height: 2 });
  }

  lethal(atk, def) {
    return !this.wounds || (def.state === 'stumble' && atk.guard > 0) || this.fatal(atk.guard, def);
  }

  /** In wounds mode, whether a blow at this height finishes them. */
  fatal(height, def) {
    if (height === 2) return true;
    return height === 1 && (def.body + def.legs > 0 || def.state === 'dazed');
  }

  applyWound(f, kind, surge = false, len = TUNE.hurt) {
    f.wound = kind;
    const was = downed(f);
    if (kind === 'mid') f.body++;
    else if (was) f.ebb = Math.max(Math.min(f.ebb, TUNE.lastBreath), f.ebb - TUNE.bleedMore);
    else f.legs = f.state === 'stumble' || f.state === 'dazed' ? TUNE.legsToKneel : f.legs + 1;
    if (downed(f)) f.leap = 0;
    if (downed(f) && !was) f.seat = this.stir(10) < 50;
    this.enter(f, 'hurt', len);
    f.bufAttack = 0;
    f.bufDodge = 0;
    f.bufSprint = 0;
    this.strain(f, crippled(f) ? TUNE.winded : TUNE.shock);
    this.freeze = 8;
    this.emit('wound', { who: f.side, kind, crippled: crippled(f), down: downed(f) && !was, x: f.x, height: kind === 'low' ? 0 : 1, surge });
  }

  outcome(atk, def) {
    if (this.gap > TUNE.spearReach + TUNE.strikeReach + (atk.surge ? TUNE.surgeReach : 0)) return null;
    if (def.state === 'hurt') return null;
    if (def.state === 'dodge' && def.t <= dodgeSafe(def)) return null;
    if (def.state === 'stagger' && def.foil !== null && def.foil <= TUNE.foilWindow[atk.guard] && !def.winded) return 'foil';
    if (def.state === 'dazed' && atk.surge) return 'hit'; // nothing they can do will hold that
    if ((def.state === 'guard' || def.state === 'dazed') && def.armed && def.guard === atk.guard) {
      return def.parryAge <= TUNE.parryWindow ? 'parry' : 'block';
    }
    return 'hit';
  }

  endRound(dead, height, how = 'thrust') {
    const last = this.lastWay;
    for (const f of dead) {
      this.dropHelmet(f);
      const at = height ?? this.fighters[1 - f.side].guard;
      const way = this.wayToGo(f, at, how, last, how === 'thrust' && dead.length === 1 && !downed(f) && !downed(this.fighters[1 - f.side]));
      if (how === 'bled') this.emit('bled', { who: f.side, x: f.x });
      else this.emit('hit', { who: f.side, x: f.x, height: at, how, way, surge: how === 'thrust' && this.fighters[1 - f.side].surge });
      f.fate = { way, height: at, how };
      if (at < 2) this.lastWay = f.fate.way;
      this.enter(f, 'dead', 0);
    }
    this.winner = this.fighters.every((f) => f.state === 'dead') ? 'both' : 1 - dead[0].side;
    if (this.winner !== 'both') this.fighters[this.winner].wins++;
    this.freeze = 12;
    this.setPhase('over');
    this.emit('over', { who: this.winner, how });
  }

  /** Only for show, but settled here so that both players online see the same thing. */
  wayToGo(f, height, how, last, hauled = false) {
    if (height === 2) {
      if (this.stir(7) >= (how === 'thrust' ? TUNE.inHead : TUNE.thrownInHead)) return 'head';
      if (hauled && this.stir(9) < 50) return 'pry';
      return how === 'thrust' || how === 'thrown' ? 'spike' : 'pole';
    }
    if (how === 'bled') return f.seat ? 'sit' : 'fold'; // they nod off where they are, or go off their knees and onto their face
    if (how !== 'thrust') return 'run'; // it was thrown, so there it stays
    if (height === 1 && !downed(f) && last !== 'arm' && this.stir(8) < (this.fighters[1 - f.side].surge ? TUNE.surgeArmOff : TUNE.armOff)) return 'arm';
    const could = (downed(f) ? (f.seat ? ['sit', 'run'] : ['fold', 'kneel', 'run']) : hauled && height === 1 ? [...WAYS, 'boot'] : WAYS).filter((w) => (w !== 'kneel' || f.armed) && (w !== 'classic' || !f.bare)); // the 2013 frames have a helmet on
    const ways = could.filter((w) => w !== last);
    return ways[this.stir(6) % ways.length];
  }

  nextRound() {
    this.round++;
    this.winner = null;
    this.bindCd = 0;
    this.spears = [];
    this.helmets = [];
    this.pelts = [];
    this.peltCd = this.thrill = this.forgiven = 0;
    this.fighters.forEach((f) => Object.assign(f, freshState(f.side), { favor: Math.trunc(f.favor / 2) })); // they half remember
    this.setPhase('ready');
    this.emit('ready');
  }

  setPhase(phase) {
    this.phase = phase;
    this.t = 0;
  }

  emit(type, data = {}) {
    if (CONTACT.has(type)) this.thrill = Math.min(TUNE.thrillMost, this.thrill + TUNE.thrill);
    this.events.push({ type, ...data });
  }
}
