import { ARENA, TUNE, aimAngle, arm, crippled, downed, heftAngle, landsAfter, restingRate, throwVelocity } from './combat.js';
import { atan2, cos, sin } from './trig.js';

// Computer fighters. A bot only presses the buttons a player could, reacts no
// faster than a person (REACT, in ticks), and has its own repeatable luck. Styles differ in taste, not in rules.

const REACT = [10, 17];   // 170 to 280ms
export const NERVE = [12, 24];   // from the brink lighting up to pressing dodge

// charge: how readily they run in from a distance. chase: how often they run down someone off balance or out of breath. back: how often a thrust or a charge sends them running.
// leap: how often winning a bind is followed up with the double-tap lunge.
export const STYLES = {
  balanced: { range: [50, 84], attack: 0.05, calm: 145, match: 0.45, dodge: 0.2, tap: [6, 11], slip: 0.35, bait: 0.15, meet: 0.6, seek: 0.3, stop: 0.08, leap: 0.6, charge: 0.012, chase: 0.35, back: 0.12 },
  // Crowds you, forces binds, taps fast, spends its breath freely.
  aggressive: { range: [44, 62], attack: 0.085, calm: 158, match: 0.55, dodge: 0.08, tap: [6, 8], slip: 0.1, bait: 0.45, meet: 1, seek: 0.65, stop: 0.1, leap: 0.9, charge: 0.03, chase: 0.6, back: 0.04 },
  // Holds its ground, blocks and parries, slips at the brink, then punishes.
  defensive: { range: [56, 72], attack: 0.02, calm: 138, match: 0.55, dodge: 0.12, tap: [8, 12], slip: 0.45, bait: 0.1, meet: 0.75, seek: 0.2, stop: 0.1, leap: 0.3, charge: 0.004, chase: 0.25, back: 0.1 },
  // Stays out of reach with a slow heart, and pounces when you are spent.
  patient: { range: [66, 88], attack: 0.03, calm: 132, match: 0.42, dodge: 0.35, tap: [7, 11], slip: 0.35, bait: 0.1, meet: 0.25, seek: 0.05, stop: 0.12, leap: 0.4, pounce: 125, charge: 0.008, chase: 0.45, back: 0.25 },
};

// How far somebody may lean from balanced towards a style: a little, wholly, or beyond it. At the same level none of them is much harder to
// beat than another, but for the patient ones, who are while they are slow.
export const LEANS = { balanced: [1], aggressive: [0.5, 1, 1.4], defensive: [0.5, 1, 1.4], patient: [0.5, 1] };

/** A style, by how far they lean to it. */
export function leaning(style, lean = 1) {
  const from = STYLES.balanced, to = STYLES[style];
  if (lean === 1 || to === from) return to;
  const go = (a, b) => Math.max(0, a + (b - a) * lean);
  const out = Object.fromEntries(Object.keys(from).map((k) => [k, Array.isArray(from[k]) ? from[k].map((a, i) => Math.max(4, go(a, to[k][i]))) : go(from[k], to[k])]));
  return { ...out, pounce: undefined }; // only the wholly patient lie in wait
}

// How good a one-player opponent is: slower or quicker to react, and likelier to do the right thing.
/** Who stands in for a missing player online. Not a patient one: they win too often, even as beginners. */
export const STAND_INS = ['balanced', 'aggressive', 'defensive'];

export const LEVELS = {
  // Fills empty places in an online tournament. Nobody wants to lose to it.
  beginner: { timing: 0.1, react: [30, 46], nerve: [34, 60], defend: 0.22, attack: 0.33, tap: 2.3, slip: 0, leap: 0 },
  easy: { timing: 0.3, react: [20, 32], nerve: [22, 40], defend: 0.5, attack: 0.55, tap: 1.45, slip: 0.3, leap: 0.4 },
  medium: { foil: 0.1, timing: 0.6, react: [12, 20], nerve: [14, 26], defend: 0.95, attack: 0.9, tap: 1.12, slip: 0.8, leap: 0.9 },
  hard: { foil: 0.25, timing: 0.85, react: [9, 14], nerve: [10, 19], defend: 1.35, attack: 1.3, tap: 0.95, slip: 1.2, leap: 1.2 },
};

/** Somewhere between two levels: 0 is a beginner, 1 easy, 2 medium, 3 hard, and past that harder still, up to 4. */
export function skilled(skill) {
  const all = Object.values(LEVELS), i = Math.max(0, Math.min(all.length - 2, Math.floor(skill))), k = skill - i;
  const blend = (a = 0, b = 0) => (Array.isArray(b) ? b.map((n, j) => Math.max(4, a[j] + (n - a[j]) * k)) : a + (b - a) * k);
  return Object.fromEntries(Object.keys(all[2]).map((name) => [name, blend(all[i][name], all[i + 1][name])]));
}

/** A style played at a level, or at a skill from 0 up, as the `extra` for makeBot. */
export function atLevel(style, level, lean = 1) {
  const t = leaning(style, lean);
  const l = typeof level === 'number' ? skilled(level) : LEVELS[level];
  return {
    ...t,
    react: l.react, nerve: l.nerve, timing: l.timing, foil: l.foil,
    match: Math.min(0.75, t.match * l.defend), dodge: Math.min(0.2, t.dodge * l.defend),
    attack: t.attack * l.attack, stop: t.stop * l.attack,
    tap: t.tap.map((n) => n * l.tap), slip: t.slip * l.slip, leap: Math.min(1, t.leap * l.leap),
    charge: t.charge * l.attack, chase: Math.min(0.8, t.chase * l.attack), back: Math.min(0.2, t.back * l.defend),
  };
}

/** Returns a function: duel in, this tick's buttons out. */
export function makeBot(side, seed, style = 'balanced', extra = {}) {
  const taste = { react: REACT, nerve: NERVE, ...STYLES[style], ...extra };
  let s = (seed * 7919 + side * 104729 + 1) % 2147483647;
  const luck = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const between = ([a, b]) => a + luck() * (b - a);
  luck(); luck();
  let v = (seed * 6271 + side * 7907 + 5) % 2147483647; // their mouths have a mind of their own, and so have their feet
  const vain = () => (v = (v * 16807) % 2147483647) / 2147483647;
  let near = between(taste.range);
  let plan = null;     // answer to the thrust coming in
  let bind = null;     // plan for the current bind
  let poised = null;   // whether a dodge is well timed
  let punish = false;
  let chase = null;                    // whether to run this opening down
  let react = between(taste.react);
  let seeking = luck() < taste.seek;   // wants a bind rather than a thrust
  let meets = luck() < taste.meet;     // will step in to one
  let was = 'guard';
  let leap = null;                     // plan for the lunge after a won bind
  let rise = null;                     // height to come up to after losing a bind
  let stars = null;                    // dazed: when they come to enough to raise their spear, and how far
  let mercy = null;                    // they are dazed: finish it high, or drop to the quicker thrust that will do as well now
  let wary = null;                     // what to do about someone aiming at us
  let lift = null;                     // holding the spear up, on the way to aiming a throw
  let lob = null;                      // aiming: how they mean to go about it, or whether it is all show
  let hat = null;                      // no spear, and thinking of throwing the helmet: when to let go of it
  let duck = null;                     // what to do about a helmet on its way
  let bluff = false;                   // has just faked one
  let sky = null;                      // what to do about a spear coming down
  let run = null;                      // plan for a charge: when to thrust, if at all
  let braced = null;                   // answer to their charge
  let foil = null;                     // parried, and their counter is coming: ticks before it lands to thrust into it
  let ready = false;                   // slipped late on purpose, thrust already in mind

  return (duel) => {
    const me = duel.fighters[side];
    const foe = duel.fighters[1 - side];
    const fwd = side === 0 ? 'right' : 'left';
    const away = side === 0 ? 'left' : 'right';
    const { gap } = duel;
    const out = {};
    const spentMe = me.winded && !crippled(me);     // worth waiting to recover; a cripple has nothing to wait for
    // What bleeding has added will not go away by waiting, so it is no reason to hold back.
    const nerve = crippled(me) ? 0 : me.bpm - Math.max(0, restingRate(me) - (me.body ? TUNE.bleedRest : TUNE.bpmRest));
    // Once their legs have gone, or while they fall past, a low thrust is a waste: finish it higher up.
    const finish = duel.wounds && (crippled(foe) || foe.state === 'stumble' || foe.state === 'dazed');
    const kneeling = downed(me) || downed(foe);
    const aim = (h) => { if (h > me.guard) out.up = true; else if (h < me.guard) out.down = true; };

    if (duel.bind) {
      // Waiting for the brink takes nerve: some go early, some answer too late.
      bind ??= { next: 10 + luck() * 8, slipAt: luck() < taste.slip ? (luck() < 0.2 ? TUNE.slipZone - 1 : TUNE.slipZone) : null, seen: 0, delay: between(taste.nerve), bait: luck() < taste.bait ? between([4, 7]) : null };
      const { t } = duel.bind;
      const lead = duel.bind.push * me.dir;
      if (bind.bait !== null && lead >= bind.bait) { bind.next = t + 36; bind.bait = null; } // hold still, hope they slip
      if (t >= bind.next && bind.slipAt === null) { // a slipper goes quiet and lets them rush in
        out.attack = 1;
        bind.next = t + between(taste.tap);
      }
      if (bind.slipAt !== null && -lead >= bind.slipAt && ++bind.seen > bind.delay) {
        out.dodge = true;
        bind.slipAt = null;
        ready = true;
      }
      return out;
    }
    bind = null;

    // Won the bind: double-tap, switching height early or late in the air. Rarely low: their spear is already there.
    if (me.leap > 0 && me.leap === TUNE.leapWindow - 1) leap = luck() < taste.leap ? { at: TUNE.leapWindow - between([15, 24]), to: luck() < 0.15 ? 0 : luck() < 0.5 ? 1 : 2, turn: 1 + luck() * 9 } : null;
    if (leap && me.state === 'guard' && me.leap <= leap.at) out.attack = 1;
    if (leap && me.state === 'windup' && me.t > 5) out.attack = 1;
    if (leap && me.state === 'leap' && me.t > leap.turn) aim(leap.to);
    if (me.state === 'strike' || me.leap === 0 && me.state === 'guard') leap = null;
    if (leap) return out;

    // Struck on the helmet: guess where the next one is coming, and get the spear up in time, or just sway there.
    if (me.state !== 'dazed') stars = null;
    else {
      stars ??= { at: between(taste.react), to: luck() < taste.match ? 1 + Math.floor(luck() * 2) : 0 };
      if (me.t >= stars.at && !me.grope) aim(stars.to);
      return out;
    }

    // Lost the bind, spear beaten down: some wait to see the leap, others guess early.
    if (me.state === 'shoved' && me.t === 1) rise = luck() < 0.5 ? { at: 8 + luck() * 24, to: Math.floor(luck() * 3) } : null;
    if (rise && foe.leap === 0 && foe.state === 'guard') rise = null;
    if (rise && me.t >= rise.at) { aim(rise.to); if (me.guard === rise.to) rise = null; }

    // A spear in the sky: most people step out from under it, some raise a guard, some just stare.
    const above = duel.spears.find((sp) => sp.side !== side && sp.state === 'air');
    if (above) {
      const lands = landing(above);
      if (!sky) { const r = luck(); sky = { at: between(taste.react) + luck() * 14, how: r < 0.5 ? 'step' : r < 0.7 ? 'raise' : 'stare' }; }
      const flat = Math.abs(above.vx) > 3;
      if (flat && above.t > sky.at && me.state === 'guard' && me.armed && sky.how !== 'stare') { aim(above.y > 24 ? 2 : above.y > 14 ? 1 : 0); return out; }
      if (above.t > sky.at && Math.abs(lands - me.x) < 16 && me.state === 'guard') {
        if (sky.how === 'step') { out[(lands - me.x) * me.dir > 0 ? away : fwd] = true; return out; }
        if (sky.how === 'raise' && me.armed) { aim(2); return out; }
      }
    } else sky = null;

    // Or a helmet. Most see it too late to do anything clever.
    const flying = duel.helmets.find((h) => h.side !== side && !h.passed);
    if (!flying) duck = null;
    else {
      if (!duck) { const r = luck(); duck = { at: between(taste.react), how: r < taste.match * 0.7 ? 'raise' : r < taste.match * 0.7 + taste.dodge ? 'dodge' : 'stare' }; }
      if (flying.t > duck.at && me.state === 'guard') {
        if (duck.how === 'raise' && me.armed) aim(flying.y > 24 ? 2 : 1);
        if (duck.how === 'dodge' && Math.abs(flying.x - me.x) < 22) out.dodge = true;
        if (duck.how !== 'stare') return out;
      }
    }

    if (!me.armed) {
      // Nothing left to throw but one thing. Only if there is no simply walking to the spear.
      if (me.state === 'heft') {
        hat ??= { late: between([-3, 4]), until: TUNE.helmetReady + 20 + luck() * 25 };
        out.upHeld = true;
        if (me.t >= TUNE.helmetReady && (me.t >= hat.until || hatOnTarget(me, foe, hat.late))) out.attack = 1;
        return out;
      }
      const near = duel.spears.some((sp) => ['flat', 'stuck'].includes(sp.state) && (sp.at - me.x) * me.dir < gap - 45);
      const room = !me.bare && !downed(me) && me.state === 'guard' && foe.armed && gap > 58 && gap < 125 && !['windup', 'leap', 'strike', 'charge'].includes(foe.state);
      if (!room) hat = null;
      else if (hat || (taste.throws !== 0 && luck() < (near ? 0.003 : 0.015))) { // it has to be held up a while before it is off
        hat ??= { late: between([-3, 4]), until: TUNE.helmetReady + 20 + luck() * 25 };
        out.upHeld = true;
        return out;
      }
      if (foe.armed && gap < 90 && me.beg === 0 && vain() < 0.008) out.attack = 1; // no spear: this only begs
      return scramble(duel, me, foe, out, fwd, away, luck);
    }

    // Aiming: let fly when it looks right, or never meant to.
    if (me.state === 'throw') {
      lift = null;
      lob ??= { fake: luck() < (taste.fakes ?? 0.4), gone: 5 + luck() * 18, from: TUNE.throwReady + luck() * 12, late: between([-3, 4]), until: 50 + luck() * 20 };
      out.upHeld = !lob.fake || me.t < lob.gone;
      if (!out.upHeld) bluff = true;
      else if (!lob.fake && me.t >= lob.from && (me.t >= lob.until || onTarget(me, foe, lob.late))) out.attack = 1;
      return out;
    }
    lob = null;
    // They have just been shown a throw that never came: go in under whatever they did about it.
    if (bluff && me.state === 'guard') {
      if (foe.guard === me.guard && foe.state === 'guard') aim(foe.guard === 0 ? 1 : foe.guard - 1);
      if (!spentMe && nerve < (gap < 68 ? 150 : 115) && gap < 118) out[gap < 68 ? 'attack' : 'sprint'] = gap < 68 ? 1 : me.dir;
      bluff = false;
      return out;
    }
    // Worth throwing when hurt or spent, or when they are hurt and any wound would finish them. Now and then just to see them jump.
    const desperate = taste.throws ?? (me.wound || me.winded || foe.wound ? 0.015 : 0.001);
    const within = 6 + landsAfter(...throwVelocity(45, arm(me)));
    const clear = !downed(me) && me.state === 'guard' && gap > 72 && gap < within && foe.state === 'guard';
    if (lift !== null || (clear && luck() < desperate)) {
      if (clear || (lift !== null && foe.state === 'throw')) {
        out.upHeld = true;
        if (lift === null) out.up = true;
        lift = 1;
        return out;
      }
      lift = null;
    }

    // They are aiming, and cannot block. Close by, run them through; further off, few people run at a
    // raised spear: most get their own up and wait, or back out of range.
    if (foe.state !== 'throw' && foe.state !== 'heft') wary = null;
    else if (foe.t >= react && me.state === 'guard') {
      if (!wary) { const r = luck(); wary = r < 0.25 ? 'rush' : r < 0.25 + taste.match ? 'raise' : r < 0.85 ? 'back' : 'stare'; }
      if (gap < 70 && !spentMe) out.attack = 1;
      else if (wary === 'rush' && !spentMe && me.bpm < 115) out.sprint = me.dir;
      else if (wary === 'raise') { aim(2); if (gap > 78) out[fwd] = foe.t % 3 === 0; }
      else if (wary === 'back') out[away] = true;
      return out;
    }

    if (foe.state !== was) { was = foe.state; react = between(taste.react); }
    const noticed = foe.t >= react || (ready && foe.state === 'stumble')
      || (foe.state === 'recoil' && foe.t >= react - 8); // you feel a block land, so you answer sooner
    if (ready && foe.state === 'guard') ready = false;
    // On the run: thrust once in reach, or keep going and lock spears if theirs is in the way.
    if (me.state === 'charge') {
      run ??= { at: 70 + luck() * 12, bind: luck() < 0.5, well: luck() < (taste.timing ?? 0.65) };
      const now = run.well ? me.t >= TUNE.surgeFrom && gap <= run.at + 18 : gap <= run.at;
      if (now && !(run.bind && !kneeling && foe.guard === me.guard && foe.state === 'guard')) out.attack = 1;
      return out;
    }
    run = null;

    // They are running at us, spear height fixed: meet it, catch them with a thrust, or give ground.
    if (foe.state !== 'charge') braced = null;
    else if (noticed && gap < 125) {
      if (!braced) { const r = luck(); braced = r < taste.match ? 'match' : r < taste.match + taste.back ? 'back' : r < taste.match + taste.back + taste.stop * 2.5 ? 'stop' : 'stare'; }
      if (braced === 'match') aim(foe.guard);
      if (braced === 'back' && me.state === 'guard') out.sprint = -me.dir;
      if (braced === 'stop' && me.state === 'guard' && gap < 84 && !spentMe) out.attack = 1;
      if (braced !== 'stare') return out;
    }

    if (plan === null && noticed && (foe.state === 'windup' || foe.state === 'leap') && gap < (foe.state === 'leap' ? 120 : foe.rush ? 95 : 78)) {
      const r = luck();
      if (foe.surge) { // no use just holding a block against it: meet it at the last moment, or not be there
        const late = foe.guard !== me.guard ? taste.match * 0.6 : 0;
        plan = r < late ? 'late' : r < late + taste.dodge * 1.5 ? 'dodge' : r < late + taste.dodge * 1.5 + taste.back * 2 ? 'back' : 'miss';
      } else plan = r < taste.match ? 'match' : r < taste.match + taste.dodge ? 'dodge' : r < taste.match + taste.dodge + taste.back ? 'back' : 'miss';
    }
    if (!['windup', 'leap', 'strike'].includes(foe.state)) plan = null;
    if (me.state !== 'stagger') foil = null;
    else if (taste.foil && foe.state === 'windup' && noticed) {
      foil ??= luck() < taste.foil ? 1 + luck() * TUNE.foilWindow[foe.guard] : -1;
      if (foe.len - foe.t < foil) { out.attack = 1; foil = -1; }
      return out;
    }
    if (plan === 'match' || (plan === 'late' && foe.len - foe.t <= 9)) aim(foe.guard);
    if (plan === 'dodge') { // the better ones wait for the last moment, and then have an answer to it
      poised ??= vain() < (taste.timing ?? 0); // not `luck`, or every fight that was picked for what happens in it would go another way
      if (!poised || foe.state === 'strike' || foe.len - foe.t <= 5) { out.dodge = true; plan = 'miss'; }
    } else if (me.state !== 'dodge' && !me.missed) poised = null;
    if (me.missed && poised && !spentMe) {
      if (me.guard === foe.guard) aim(foe.guard === 1 ? (duel.wounds && !finish ? 0 : 2) : 1);
      else out.attack = 1;
      return out;
    }
    if (plan === 'back') { out.sprint = -me.dir; plan = 'miss'; }

    // Openings: they are off balance for long enough to matter.
    const open = ['stagger', 'stumble', 'dazed', 'stunned', 'splat', 'cry', 'recover', 'recoil', 'shoved'].includes(foe.state) && foe.len - foe.t > 12;
    if (foe.state !== 'dazed') mercy = null;
    else mercy ??= luck() < 0.5 ? 1 : 2;
    if (!open) { punish = false; chase = null; }
    else if (noticed) punish = true;
    if (punish && gap < 68 && !spentMe) {
      // Pick a height they are not holding before the thrust, low if that is quicker.
      const side = duel.wounds && !finish && foe.guard !== 0 ? 0 : foe.guard === 1 ? 2 : 1;
      if (mercy !== null) { // keep to the plan, unless their spear is already there
        const at = foe.guard === mercy ? 3 - mercy : mercy;
        aim(at);
        if (me.state === 'guard' && me.guard === at) out.attack = 1;
        return out;
      }
      if (!['stagger', 'stumble', 'stunned', 'splat', 'cry'].includes(foe.state) && me.guard === foe.guard) aim(side);
      else if (finish && me.guard === 0) aim(side);
      if (me.state === 'guard' && !(finish && me.guard === 0)) out.attack = 1;
      return out;
    }
    if (punish && gap < 104 && !spentMe && me.state === 'guard' && foe.len - foe.t > 14) {
      chase ??= luck() < taste.chase; // too far to reach them standing: run
      if (chase && nerve < 112) {
        if (me.guard === foe.guard) aim(foe.guard === 1 ? 2 : 1);
        else out.sprint = me.dir;
        return out;
      }
    }
    if (me.state !== 'guard' || plan) return out;

    // Some like the sound of their own voice: from a safe distance, or over somebody with no spear.
    const safe = gap > 125 || (gap > 90 && !foe.armed);
    if ((safe || gap > 106) && foe.state === 'guard' && me.cries === 0 && nerve < 120 && vain() < (taste.vain ?? (safe ? 0.03 : 0.004))) { out.cry = true; return out; }

    if (luck() < 0.02) {
      near = between(taste.range);
      seeking = luck() < taste.seek;
      meets = luck() < taste.meet;
    }
    const spent = foe.winded || foe.bpm > (taste.pounce ?? 999);
    // With a wall close behind, stop giving ground and fight for the middle.
    const room = side === 0 ? me.x - ARENA.left : ARENA.right - me.x;
    const want = room < 45 ? 56 : spentMe ? 90 : !foe.armed ? 56 : spent ? 58 : near;
    const offered = !kneeling && gap < 80 && foe.advancing && foe.guard === me.guard && !spentMe;
    if (offered) {
      if (meets || room < 45) out[fwd] = true;
      else {
        out[away] = true;
        if (luck() < 0.1) aim(me.guard === 1 ? (luck() < 0.5 ? 0 : 2) : 1); // break the match: no bind, and a target
      }
    }
    else if (seeking && !spentMe && !kneeling) {
      // Follow their height at a human pace, and never mid-thrust: that would be a parry by luck.
      out[fwd] = true;
      if (foe.state === 'guard' && luck() < 0.05) aim(foe.guard);
      return out;
    }
    else if (gap > want + 2) out[fwd] = true;
    else if (gap < want - 4) out[away] = true;
    if (luck() < 0.03) aim(finish ? 1 + Math.floor(luck() * 2) : Math.floor(luck() * 3));

    // Run in from a distance when there is breath to spare, more so at someone who has none.
    if (gap > 74 && gap < 118 && foe.armed && foe.state === 'guard' && !spentMe && nerve < Math.min(104, taste.calm - 30)
      && luck() < taste.charge * (spent ? 3 : 1)) { out.sprint = me.dir; return out; }

    const urge = spent || !foe.armed ? 0.14 : foe.advancing ? Math.max(taste.stop, taste.attack) : taste.attack;
    if (gap < 66 && (me.guard !== foe.guard || !foe.armed) && !(finish && me.guard === 0) && !spentMe && nerve < taste.calm && luck() < urge) out.attack = 1;
    return out;
  };
}

/** Where a flying spear's point will come down. */
function landing(sp) {
  let { x, y, vy } = sp;
  while (y > 14 || vy > 0) { vy -= TUNE.throwGravity; x += sp.vx; y += vy; }
  return x + sp.dir * 14;
}

/** Would throwing now hit them, if they keep doing what they are doing? */
function onTarget(me, foe, late) {
  let gap = Math.abs(foe.x - me.x);
  const pace = foe.state === 'charge' ? TUNE.chargeSpeed * 0.6 : foe.advancing ? TUNE.walkForward : foe.state === 'retreat' ? -TUNE.retreatSpeed * 0.6 : 0;
  let [vx, vy] = throwVelocity(aimAngle(me.t + late), arm(me)); // a finger is never quite on time
  let x = 6; let y = 28;
  for (;;) {
    vy -= TUNE.throwGravity; x += vx; y += vy; gap -= pace;
    const slope = atan2(-vy, vx);
    const high = y - sin(slope) * 28;
    if (high <= 0 && vy < 0) return false;
    if (high <= TUNE.bodyHeight && Math.abs(x + cos(slope) * 28 - gap) <= TUNE.bodyWidth) return true;
  }
}

/** The same for a helmet, which has nothing sticking out in front of it. */
function hatOnTarget(me, foe, late) {
  let [vx, vy] = throwVelocity(heftAngle(me.t + late), arm(me), TUNE.helmetSpeed);
  const gap = Math.abs(foe.x - me.x);
  let x = 6; let y = 27;
  while (y > 6) { vy -= TUNE.throwGravity; x += vx; y += vy; if (y <= TUNE.bodyHeight && Math.abs(x - gap) <= TUNE.helmetWidth) return true; }
  return false;
}

/** No spear: fetch one if the way is clear, otherwise keep away and dodge. */
function scramble(duel, me, foe, out, fwd, away, luck) {
  const lying = duel.spears.find((sp) => ['flat', 'stuck'].includes(sp.state) && (foe.x - sp.at) * me.dir > 20);
  if (['windup', 'leap'].includes(foe.state) && duel.gap < 80 && luck() < 0.06) out.dodge = true;
  else if (!foe.armed && duel.gap < 34 && luck() < 0.05) out[away] = true; // both after the same spear: someone gives
  else if (lying) out[(lying.at - me.x) * me.dir > 0 ? fwd : away] = true;
  else if (duel.gap < 120) out[away] = true;
  return out;
}
