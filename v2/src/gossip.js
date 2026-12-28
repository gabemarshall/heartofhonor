// The street during a fight of the story: tells its people what has just been done in front of them, and lets them talk about it.
// What they think is src/following.js, and how they look is src/village.js. None of it reaches the fight.
import { ASKED, NEWCOMERS, TURNED, WEARS, speaks, wears } from './following.js';
import { REALMS } from './realms/realms.js';
import { LOVED, pick } from './banter.js';
import { LIVERIES } from './livery.js';

const FIRST = 385;            // ticks into a fight before anyone says anything: the marshal goes first
const BETWEEN = [430, 950];   // and between one and the next
const NEAR = 30;              // how close neighbours stand
const SHY = -120;             // favour in the fight itself (combat.js) at which they are plainly hanging back
const name = (key) => REALMS[key]?.name ?? '';
const between = ([a, b]) => a + Math.random() * (b - a);

export class Gossip {
  constructor(scene) { Object.assign(this, { scene, company: null, on: false, soon: [] }); }

  /** These are the people here. `quiet`: they have other things to talk about. */
  meet(company, quiet = false) {
    const { scene } = this;
    Object.assign(this, { company, on: true, quiet, next: FIRST, soon: [], since: 0 });
    company.here.forEach((p) => { p.wore = wears(p); });
    scene.village.cast(company.people, { theirs: scene.colors[0], lords: scene.colors[1], land: landOf(scene) });
  }

  /** The same people, after it is all over. `only`: just those who care. */
  linger(only = false) {
    const { scene, company } = this;
    if (company) scene.village.cast(company.people.map((p) => (p && (!only || p.regard >= WEARS) ? p : null)), { theirs: scene.colors[0], lords: null, land: landOf(scene) });
  }

  leave() {
    this.on = false;
    this.soon = [];
    this.scene.village.cast(null);
  }

  /** What an event of the fight says about the knight, who is always Red's side here. */
  saw(e) {
    if (!this.on || this.quiet) return;
    const { company, scene: { duel } } = this, me = duel.fighters[0], mine = e.who === 0;
    switch (e.type) {
      case 'wound': if (!mine) company.deed(e.surge ? 'lunge' : 'touch'); break;
      case 'hit':
        if (mine) { company.deed('fell'); break; }
        company.deed(e.how !== 'thrust' ? 'far' : e.height === 2 ? 'head' : 'kill');
        if (e.surge) company.deed('lunge', 0.6);
        if (me.body + me.legs > 0) company.deed('grit');
        break;
      case 'glance': if (!mine) company.deed('head', 0.5); break;
      case 'clonk': if (!mine && !e.own) company.deed('helmet'); break;
      case 'parry': case 'foil': case 'slip': if (mine) company.deed('parry', e.type === 'parry' ? 0.6 : 1); break;
      case 'deflect': if (mine) company.deed('parry', e.clean ? 1 : 0.4); break;
      case 'shove': if (mine) company.deed('strong'); break;
      case 'heard': if (mine) company.shout(e.how === 'cheer'); break;
      case 'beg': if (mine) company.deed('beg', 0.6); break;
      case 'bled': if (!mine) company.deed('cruel', me.shirk > 0 ? 1 : 0.25); break; // stood by and let them
      default:
    }
  }

  /** The match is over. Returns those who will know the knight again, or null if it is to be fought once more. */
  over(won, wins, spared) {
    const { company } = this;
    if (!this.on) return null;
    if (won) company.deed(wins[1] === 0 ? 'easily' : wins[0] - wins[1] === 1 ? 'close' : 'kill', wins[0] - wins[1] === 2 ? 0.4 : 1);
    else if (spared) { company.deed('spared'); company.forgive(); return null; }
    const kept = company.part(won), [first] = company.joined;
    if (first) this.soon.push({ in: 110, p: first, words: pick(NEWCOMERS, Math.random()) });
    return kept;
  }

  /** Where somebody stands, if they can be seen and there is nobody else talking. */
  spot(p) { return this.scene.inSight().find((f) => f.person === p) ?? null; }

  say(p, words) {
    const by = words && this.spot(p);
    if (by) this.scene.say(words, { by, fan: true });
    return !!by;
  }

  tick(ticks) {
    if (!this.on || !ticks) return;
    this.soon = this.soon.filter((s) => {
      if ((s.in -= ticks) > 0) return true;
      s.then?.();
      this.say(s.p, s.words);
      return false;
    });
    const { scene, company } = this, { duel } = scene;
    if (scene.mode !== 'play' || this.quiet) return;
    const me = duel.fighters[0];
    if (duel.phase === 'fight' && (this.since += ticks) >= 90) {
      this.since = 0;
      if (duel.shirker === 0) company.deed('cruel', 0.35);
      else if (me.favor < SHY) company.deed('shy', 0.4);
    }
    for (const p of company.here) {
      const now = wears(p);
      if (now === p.wore) continue;
      if (now === 'theirs' && !this.soon.length && Math.random() < 0.35) this.soon.push({ in: 60, p, words: pick(TURNED, Math.random()) });
      p.wore = now;
    }
    if ((this.next -= ticks) > 0 || duel.bind || scene.speech.some((s) => s.by)) return;
    this.next = between(BETWEEN);
    this.chat();
  }

  /** Somebody says something, and if it was about the knight their neighbour may want to know more. */
  chat() {
    const { scene, company } = this, seen = scene.inSight().filter((f) => f.person);
    if (!seen.length) return;
    // Whoever has come a long way has the most to say.
    const talkers = seen.flatMap((f) => (f.person.came ? [f, f, f] : [f])), one = talkers[Math.floor(Math.random() * talkers.length)];
    // Whoever has a flag has come to shout for somebody.
    const side = { theirs: 0, lords: 1 }[one.wore], shout = side !== undefined && Math.random() < 0.45;
    const words = shout ? pick(LOVED, Math.random()).replace('@', scene.called[side]) : speaks(one.person, company, name);
    if (!words) return;
    scene.say(words, { by: one, fan: true });
    const other = seen.find((f) => f !== one && Math.abs(f.x - one.x) < NEAR && Math.abs(f.person.regard - one.person.regard) > 0.15);
    if (shout || !other || !one.person.saw || one.person.saw.at === company.key) return;
    this.soon.push({ in: 104, p: other.person, words: Math.random() < 0.7 ? pick(ASKED, Math.random()) : null, then: () => company.tell(one.person, other.person) });
  }
}

/** Whose colours the knight wears, and so whose arms their people carry. */
const landOf = (scene) => LIVERIES[scene.worn[0]]?.key;
