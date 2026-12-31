// Who comes to watch in the story, and what each of them makes of the knight. Nobody playing is ever told of it, and it changes nothing about a fight:
// it is only who turns up, what they wear, when they shout and what they say. No Phaser in here; src/village.js shows them.
//
// Everyone is somebody. They care about different things (CARES), some a great deal for their own lord, and some for a walk. Each sees what is done in
// front of them (DEEDS) and thinks a little better or worse of the knight for it, by their own lights, and remembers the one thing that struck them most.
// Whoever is won over may come along to the next realm, tell the people there, and go home when they are tired or have seen enough.
import { ORDER } from './realms/list.js';
import { FREED, GREEDY, OWING, TALK, put } from './wager.js';

export const SPOTS = 33;       // as many as FOLK in village.js: the ones in the middle first, then down the street, then the row behind them
const MIDDLE = 8, FRONT = 22;
export const WEARS = 0.42;     // how well somebody thinks of the knight before they take up their flag
const LORDS = -0.2;            // and how badly, for whoever has a lord to cheer for instead
const COMPANY = 20;            // most who will walk with them at once
const KEPT = 36;               // and most who are remembered
// Whoever fights in their own realm has people of their own, who are there whatever happens and are not to be won over. Where they stand:
const SWORN = [5, 7, 15, 12, 18], ROYAL = [...SWORN, 3, 16, 10];
const SHAME = { cruel: 1, shy: 0.5, beg: 0.4, vain: 0.3 }, DISGRACE = 1; // how much of each it takes before a win is nothing to be proud of

/** What people care about: a clean fight, courage, a fine show, somebody who will not lie down, and kindness. */
export const CARES = ['clean', 'bold', 'show', 'grit', 'kind'];
/** What is done, and what it says about whoever did it, in the order of CARES. */
export const DEEDS = {
  touch: [0.1, 0.25, 0.1, 0, 0],
  kill: [0.8, 0.5, 0.2, 0, 0],
  head: [0.7, 0.5, 0.6, 0, -0.1],
  far: [0.3, -0.1, 1.1, 0, 0],
  lunge: [0.2, 0.8, 0.7, 0, 0],
  parry: [0.35, 0.3, 0.8, 0, 0],
  strong: [0.1, 0.6, 0.3, 0.3, 0],
  helmet: [-0.1, 0.4, 1.0, 0.4, 0],
  grit: [0.3, 0.6, 0.3, 1.4, 0.2],     // won it bleeding
  close: [0.4, 0.5, 0.7, 1.0, 0.2],    // to the last round
  easily: [0.5, 0.5, 0.6, -0.2, 0],    // without losing one
  fell: [0, 0, -0.1, 0.25, 0.15],
  spared: [0, -0.1, 0, 0.7, 0.5],      // lost, and wagered something to fight it again
  roused: [0, 0.2, 0.6, 0, 0.2],
  vain: [-0.2, 0, -0.5, -0.1, -0.1],
  beg: [-0.3, -0.9, 0.2, -0.8, 0.3],
  shy: [-0.3, -1.3, -0.6, -0.3, 0],
  cruel: [-1.2, -0.4, -0.3, 0, -1.8],  // stood and watched somebody bleed
  gold: [0.2, 0.7, 0.4, 0.2, 1.8],     // from the tax cart
};
const WEIGHT = 0.068;
const LOOKS = ['smith', 'child', 'maid', 'hood', 'elder', 'child2', 'maid2', 'farmer'];
const ROAMS = { elder: 0.25, child: 0.45, child2: 0.45, smith: 0.6, hood: 1.15 }; // the old and the very young do not go far, and that one in the hood goes everywhere

/** Luck that comes out the same for the same journey, so that leaving and coming back finds the same people. */
export function dice(...seeds) {
  let s = 2166136261;
  for (const c of seeds.join('/')) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
  s = (s >>> 0) % 2147483646 + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const clamp = (n) => Math.max(-1, Math.min(1, n));
const round = (n) => Math.round(n * 1000) / 1000;

/** Somebody who lives in `home`. */
export function born(rnd, home, look = LOOKS[Math.floor(rnd() * LOOKS.length)]) {
  const cares = CARES.map(() => rnd() * rnd() + 0.12), most = Math.floor(rnd() * CARES.length);
  cares[most] += 0.55; // everyone has something that matters to them above the rest
  return { look, home, cares: cares.map(round), roam: round(rnd() * (ROAMS[look] ?? 0.85)), loyal: round(rnd()), miles: 2 + Math.floor(rnd() * 5), regard: 0, saw: null, struck: 0 };
}

/** Whose flag they have: 'theirs' for the knight's colour, 'lords' for that of whoever the knight has come to fight, or null. */
export const wears = (p) => (p.sworn ? 'lords' : p.regard >= WEARS ? 'theirs' : p.lord && p.loyal > 0.7 && p.regard <= LORDS ? 'lords' : null);

/** One of them sees a deed. `much`: how large it was. */
export function sees(p, deed, at, much = 1) {
  const worth = DEEDS[deed].reduce((n, w, i) => n + w * p.cares[i], 0) * much;
  // Whoever is for the other one is slow to say anything good of it, and the better they think of somebody the less there is to add.
  const by = worth * WEIGHT * (worth > 0 ? (1 - (p.lord ? p.loyal * 0.8 : 0)) * (1 - Math.min(0.9, Math.max(0, p.regard) * 1.35)) : 1.1);
  p.regard = Math.min(clamp(p.regard + by), p.sworn ? LORDS - 0.05 : 1);
  if (Math.abs(by) >= p.struck * 0.9) Object.assign(p, { struck: Math.abs(by), saw: { deed, at, first: true } });
  return by;
}

/** Everyone at one fight. */
export class Company {
  /** `key`: whose realm it is, or 'road'. `folk`: those who know the knight already, from Journey. `word`: what is said of them, -1 to 1, which gets
   *  there first. `last`: the realm before this one, if there is one. */
  constructor({ seed, step, key, folk = [], word = 0, last = null }) {
    const rnd = this.rnd = dice(seed, step, key), king = key === 'king';
    Object.assign(this, { key, step, last, again: false, spoken: new Set(), shame: 0 });
    // Those who have walked with them, and at the very end everyone who ever has.
    this.came = folk.filter((p) => !p.away || king || (p.regard > 0.5 && rnd() < 0.12)).slice(0, king ? SPOTS - ROYAL.length - 4 : COMPANY).map((p) => ({ ...p, saw: p.saw && { ...p.saw }, cares: [...p.cares], away: false, came: true, lord: false }));
    this.apart = folk.filter((p) => !this.came.some((q) => q.id === p.id));
    const warm = this.came.reduce((n, p) => n + p.regard, 0) / Math.max(6, this.came.length) * 0.5 + word * 0.6;
    // Hardly anybody comes out for a knight they have never heard of. A bad name keeps them at home as well, though never all of them.
    const known = key === 'road' ? 0.75 : Math.min(1, 0.5 + step * 0.07) * (warm < -0.12 ? Math.max(0.35, 1 + warm * 2.2) : 1);
    this.before = word;
    this.people = Array(SPOTS).fill(null);
    const sworn = key === 'road' ? [] : king ? ROYAL : SWORN;
    // Those who came stand where the fight will be, the first of them in front and the rest wherever there is room.
    const best = [2, 3, 23, 6, 1, 26, 4, 22, 0, 24, 27, 25, 28, ...Array.from({ length: SPOTS - MIDDLE }, (_, i) => i + MIDDLE).filter((i) => i < FRONT || i > 28)].filter((i) => !sworn.includes(i));
    this.came.forEach((p, i) => { this.people[best[i]] = p; });
    for (let i = 0; i < FRONT; i++) {
      const p = born(rnd, key), turn = rnd(), own = sworn.includes(i);
      if (this.people[i] || (turn > known && i > 1 && !own)) continue;
      if (own) Object.assign(p, { sworn: true, loyal: 1 });
      p.lord = key !== 'road';
      p.regard = clamp((rnd() - 0.4) * 0.24 + warm * 0.4 - (p.lord ? p.loyal * 0.42 : 0));
      if (own) p.regard = Math.min(p.regard, LORDS - 0.1);
      if (last && rnd() < 0.5) p.heard = last;
      this.people[i] = p;
    }
    this.here.forEach((p) => { p.began = p.regard; });
  }

  get here() { return this.people.filter(Boolean); }
  get fans() { return this.here.filter((p) => wears(p) === 'theirs'); }

  /** Something is done in front of them all. */
  deed(name, much = 1) {
    this.shame += (SHAME[name] ?? 0) * much;
    for (const p of this.here) sees(p, name, this.key, much);
  }

  /** Whether they have fought in a way that anybody could be proud of. */
  get honest() { return this.shame < DISGRACE; }

  /** They have been let off, and it is all to be fought again. */
  forgive() { Object.assign(this, { again: true, shame: 0 }); this.spoken.clear(); }

  /** The knight plays to them. Once or twice in a match is good fun, and worth a very little. After that it begins to grate, and more each time. */
  shout(welcome = true) {
    const n = this.shouts = (this.shouts ?? 0) + 1;
    if (welcome && n <= 2) this.deed('roused', 0.6 / n); else this.deed('vain', Math.min(1.2, 0.2 * Math.max(1, n - 2)));
  }

  /** What will be said of the knight after this: some of what was said before, and how far they have changed anybody's mind here. */
  get word() { const { here } = this; return round(clamp(this.before * 0.6 + here.reduce((n, p) => n + p.regard - p.began, 0) / Math.max(1, here.length))); }

  /** Two neighbours talk. Whoever knows the knight tells the other, who thinks a little more as they do. */
  tell(from, to) {
    to.regard = clamp(to.regard + (from.regard - to.regard) * 0.22 * (to.lord ? 1 - to.loyal * 0.5 : 1));
    if (from.saw && !to.heard && from.saw.at !== this.key) to.heard = from.saw.at;
  }

  /** It is over, and they go their ways. Returns those who will know the knight again: `away` for the ones who have stopped following.
   *  An honest win always sends them on with more people than they came with: a few, or a few more than that if it was a fine one. */
  part(won = true) {
    const { rnd } = this, kept = [];
    this.joined = [];
    const proud = won && this.honest;
    if (proud) {
      const some = this.here.filter((p) => !p.came && !p.sworn).sort((a, b) => b.regard - a.regard), leaving = this.came.filter((p) => p.miles <= 1 || p.regard < 0.27);
      const glee = some.reduce((n, p) => n + p.regard - p.began, 0) / Math.max(1, some.length); // how far they have been won over
      const more = leaving.length + (this.came.length ? 1 : 2) + Number(rnd() < 0.4 + glee) + Math.floor(glee * 6);
      some.slice(0, more).forEach((p) => { p.joins = true; p.regard = Math.max(p.regard, WEARS + 0.04 + rnd() * 0.1); });
      leaving.sort((a, b) => b.regard - a.regard).slice(0, Math.max(0, more - some.length)).forEach((p) => { p.miles = 2; p.regard = Math.max(p.regard, 0.3); }); // one more, then
    }
    for (const p of this.here) {
      const { regard } = p, fond = regard >= WEARS;
      if (!p.came) {
        if (!p.joins && (!won || !fond || p.sworn || p.roam < 0.3 || rnd() > 0.35 + p.roam)) continue;
        Object.assign(p, { id: `${this.step}${this.key}${this.people.indexOf(p)}`, step: this.step });
        this.joined.push(p);
        kept.push(p);
        continue;
      }
      if (won) p.miles--;
      p.regard = round(proud && fond ? Math.max(WEARS + 0.02, regard * 0.94) : regard * 0.94); // old deeds fade, but nobody puts down a flag after a day like that
      p.struck *= 0.8;                 // and make room for new ones
      if (p.miles <= 0 || p.regard < 0.25) p.away = true;
      kept.push(p);
    }
    const walking = kept.filter((p) => !p.away).sort((a, b) => b.regard - a.regard);
    walking.slice(COMPANY).forEach((p) => { p.away = true; });
    return [...walking, ...kept.filter((p) => p.away && !walking.includes(p)), ...this.apart].slice(0, KEPT).map(pack);
  }

  /** For keeping with a saved fight: who stood where, and whose side they were on. */
  get record() { return this.people.map((p) => p && [p.look, wears(p), round(p.regard)]); }
}

const pack = ({ id, look, home, step, cares, roam, loyal, miles, regard, saw, struck, away = false }) => ({ id, look, home, step: Number.isInteger(step) && step >= 0 && step < 12 ? step : undefined, cares, roam, loyal, miles, regard: round(regard), saw: saw && { deed: saw.deed, at: saw.at }, struck: round(struck), away });

/** Those from the road, whose gold it was. `plenty`: 0 to 4, how much of it they got back. */
export function befriend(folk, seed, plenty) {
  const rnd = dice(seed, 'gold'), known = folk.map((p) => ({ ...p, cares: [...p.cares] }));
  if (plenty) known.filter((p) => !p.away).forEach((p) => sees(p, 'gold', 'road', plenty / 2));
  const more = Array.from({ length: [0, 1, 2, 4, 6][plenty] }, (_, i) => {
    const p = born(rnd, 'road');
    Object.assign(p, { id: `gold${i}`, loyal: 0, regard: 0.5 + plenty * 0.07 + rnd() * 0.12, miles: p.miles + 2, saw: { deed: 'gold', at: 'road' }, struck: 0.3 });
    return pack(p);
  });
  const all = [...more, ...known.map(pack)];
  all.filter((p) => !p.away).slice(COMPANY).forEach((p) => { p.away = true; });
  return all.slice(0, KEPT);
}

/** Only what makes sense, from whatever was in the browser. */
export function mend(list) {
  if (!Array.isArray(list)) return [];
  const num = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi;
  const place = (k) => k === 'road' || ORDER.includes(k);
  return list.filter((p) => p && typeof p.id === 'string' && LOOKS.includes(p.look) && place(p.home) && Array.isArray(p.cares) && p.cares.length === CARES.length && p.cares.every((n) => num(n, 0, 2))
    && num(p.roam, 0, 2) && num(p.loyal, 0, 1) && num(p.miles, -99, 99) && num(p.regard, -1, 1) && num(p.struck, 0, 9)
    && (p.saw === null || (Object.hasOwn(DEEDS, p.saw?.deed) && place(p.saw.at)))).slice(0, KEPT).map(pack);
}

// ---- what they say ----

/** By what struck them. `@` is where it was. First from somebody who was there, and then from somebody who has only heard. */
export const TALES = {
  kill: [['I was at @!', 'Clean as you like, at @.', 'Just like at @!'], ['How was it at @?', 'It was quick, at @.']],
  head: [['That helmet at @!', 'It is still rolling, at @.', 'I kept the plume!'], ['Is it true, about the helmet?', 'Right off, they say!']],
  far: [['From that far off!', 'I saw that throw at @!', 'Nobody throws like that.'], ['From how far?!', 'They throw it, I heard.']],
  lunge: [['Like a horse, at @!', 'I felt that one at @.'], ['Like a charging bull, I heard.']],
  parry: [['Quick hands, that one.', 'Turned it like a gate, at @.'], ['Quick, they say.']],
  strong: [['Strong as an ox!', 'Shoved them flat, at @.'], ['They look bigger than I heard.']],
  helmet: [['Threw a helmet, at @!', 'Mind your heads!'], ['Threw a what?!']],
  grit: [['Bleeding, and still won!', 'I thought it was over, at @.', 'Would not lie down, at @.'], ['Never lies down, I heard.', 'They bled at @.']],
  close: [['What a fight, at @!', 'I could not look, at @!'], ['It was close at @, I heard.']],
  easily: [['Not one round, at @!', 'They never stood a chance.'], ['Not one round lost?!']],
  fell: [['Up you get!', 'I still say you can do it.'], ['They can be beaten, then.']],
  spared: [['You bet everything, at @!', 'I saw what you wagered, at @.'], ['Bet everything they had, at @.', 'Lost once, at @, I heard.']],
  roused: [['Give us a shout!', 'I lost my voice at @!'], ['Loud, I heard.']],
  vain: [['Less shouting this time.', 'All mouth, at @.'], ['Likes to be looked at.']],
  beg: [['On your feet this time!', 'I saw the begging at @.'], ['Begged, at @. Imagine.']],
  shy: [['Will we see a fight today?', 'Backwards, all day, at @.'], ['Runs away, I heard.']],
  cruel: [['I saw what you did at @.', 'You just stood there.', 'Took their time dying, at @.'], ['Cruel, they say.', 'Keep the children back.']],
  gold: [['We ate this week!', 'That is the one from the road!', 'My roof is mended!', 'I brought you some bread!', 'Remember us?'], ['Gave it all back, I heard!', 'Is that the one with the cart?']],
};
/** From people who have not made up their minds, and those with a lord to stand by. `@` is the realm before this one. */
export const STRANGERS = ['So that is the one.', 'Come from @, they say.', 'Did @ really fall?', 'Shorter than I thought.', 'Never heard of them.', 'What color is that?', 'My cousin lives in @.', 'We will see.'];
export const LOYAL = ['Send them home, my lord!', 'Not in our realm!', 'This is not @!', 'You will not find it so easy!', 'For our lord!'];
/** From those who have come along. `@` is where they joined, and `%` how many realms ago. */
export const SINCE = ['I have followed you since @!', 'All the way from @, on foot!', 'With you since @!', 'I left @ for this!', 'Every fight since @!', '% realms I have walked for this!', 'Remember me? From @!', 'My feet hurt. Worth it!'];
const MANY = [, , 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
export const NEWCOMERS = ['Wait for me!', 'I am coming with you!', 'Where to next?', 'Let me get my boots!', 'I never liked it here.'];
export const TURNED = ['Hm. Not bad.', 'I was wrong about you.', 'Do you have a spare flag?', 'Well fought, stranger.'];
export const ASKED = ['Were you there?', 'Is that so?', 'Truly?', 'Go on!', 'You never!'];
export const AGAIN = ['Back again?', 'This time!', 'You can do it!', 'They are back!'];

/** What this one would say just now, or null. `name(key)` is what a realm is called. */
export function speaks(p, company, name, luck = Math.random) {
  const any = (list, where) => {
    const fit = list.filter((s) => !company.spoken.has(s) && (where || !s.includes('@')));
    if (!fit.length) return null;
    const line = fit[Math.floor(luck() * fit.length)];
    company.spoken.add(line);
    return line.replace('@', where ?? '');
  };
  const { saw, heard } = p, where = (k) => (k && k !== 'road' ? name(k) : null);
  const about = company.again ? TALK : { owing: OWING, freed: FREED }[company.pledge];
  if (about && company.stake && luck() < (company.again ? 0.5 : 0.25)) {
    const line = any(about !== FREED && wears(p) === 'lords' ? GREEDY : about);
    if (line) return put(line, company.stake);
  }
  if (company.again && p.regard > 0 && luck() < 0.6) return any(AGAIN);
  // How long they have been coming is what whoever has come would most like known.
  if (p.came && luck() < 0.4) {
    const ago = company.step - (p.step ?? company.step), since = any(SINCE.filter((s) => (s.includes('%') ? MANY[ago] : where(p.home) || !s.includes('@'))), where(p.home));
    if (since) return since.replace('%', MANY[ago]);
  }
  if (saw && (p.came || saw.at !== company.key)) return any(TALES[saw.deed][0], saw.at === company.key ? null : where(saw.at));
  if (p.lord && p.loyal > 0.5 && p.regard < LORDS) return any(LOYAL, where(company.last));
  // Whoever has only heard of them has it from somebody who came.
  const tale = company.came.find((q) => q.saw && q.saw.at === heard);
  if (tale && luck() < 0.65) return any(TALES[tale.saw.deed][1], where(heard));
  return any(STRANGERS, where(company.last));
}
