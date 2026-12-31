// Before the first round somebody has to say who these two are. The marshal does it, from between them, while both stand where they are: they may shout, or
// stab at the air, but not take a step (`heralded` in combat.js). In the story he has heard things, and what he says of the knight is all that players
// are ever told about it. No Phaser in here: scene.js and marshal.js do the showing.
import { dice } from './following.js';
import { pick } from './banter.js';
import { TUNE } from './combat.js';
import { OWED, TERMS, put } from './wager.js';

export const FIRST = 24, SECOND = 168, DONE = 304; // ticks at which he turns to one, then the other, and is off...
export const MORE = 84;                             // ...and how much later the last two are when he has more to say of the first

/** Of the knight, by what he knows of them: `@` is their name, and `~` where they are from, and `^` which way that is. Where they have been since is for those who were there to tell. */
export const KNIGHT = {
  unknown: ['All the way from ~... a @ Knight. I think.', 'A @ Knight, from ~. Nobody I know.', 'From ~, it says here. A @ Knight.', 'A stranger, out of ~. A @ Knight.', 'All the way from ~, a @ Knight!'],
  met: ['From ~, the @ Knight. Have we met?', 'The @ Knight, of ~. That face is on a coin...'],          // they have worn the crown in another run
  again: ['Once more, from ~, the @ Knight!', 'Not done yet, the @ Knight of ~!', 'Back on their feet, the @ Knight of ~!'],
  near: ['The @ Knight, from our neighbor to the ^, ~!', 'From just ^ of here, ~, the @ Knight!', 'Our ^ern neighbor, ~, sends the @ Knight!'],     // early on, if it is
  away: ['The @ Knight, from ~, away in the ^!', 'From ~, far to the ^, the @ Knight!', 'Hailing from ~, in the ^, the @ Knight!'],                    // ...and if it is not
  known: ['Hailing from ~, the @ Knight!', 'Out of ~, the @ Knight!', 'Our guest from ~, the @ Knight!', 'The @ Knight, of ~!'],
  far: ['The @ Knight, traveling all the way from ~!', 'All the way from ~, the @ Knight!', 'A long road from ~. The @ Knight!', 'A long way from home. The @ Knight of ~!', 'Many roads from ~, the @ Knight!'],
  loved: ['You know who this is! The @ Knight of ~!', 'The pride of ~, the @ Knight!', '~ must be proud! The @ Knight!', 'All the way from ~, your @ Knight!', 'Make some room at the rail! The @ Knight!'],
  hated: ['From ~. The @ Knight.', 'The @ Knight, of ~. Say no more.', 'Keep the children back. The @ Knight.', '~ can have this one back. The @ Knight.'],
  last: ['From ~ to the throne, the @ Knight!', 'All the way from ~, and no further. The @ Knight!', 'The road from ~ ends here. The @ Knight!'],
};
/** Now and then he has their record too, in rounds. `#` is that. Then he takes a line for each: the first kind runs on into the second. */
export const RECORD = [['With a record of #,', 'With #,'], ['#, they tell me.', '#, by my count.']];
const TOLD = 0.4;                    // how often, once there is something to tell

const some = (n, one, many) => `${n} ${n === 1 ? one : many}`;
/** Rounds won and lost, in words. */
export const record = ([won, lost]) => (lost ? `${some(won, 'win', 'wins')} and ${some(lost, 'loss', 'losses')}` : `${some(won, 'win', 'wins')} and not one loss`);

/** Of whose realm it is. `~` is the realm. */
export const LORD = ['Your own @ Knight, of ~!', 'The @ Knight, lord of ~!', 'And for ~, the @ Knight!', 'You need no telling. The @ Knight!', 'Born and raised in ~, the @ Knight!', 'And at home in ~, the @ Knight!'];
export const KINGS = ['All kneel for the King!', 'His Majesty, the King!'];
/** Of two people, who are whoever they say they are. */
export const EITHER = [['On this side, from ~, @!', 'To my left, @, of ~!', 'All the way from ~, @!', 'Here stands @!'], ['And on that side, from ~, @!', 'And to my right, @, of ~!', 'And against them, @!', 'And out of ~, @!']];

const LOVED = 0.2, HATED = -0.15; // what is said of them: `word` in Journey
const EARLY = 2, LATE = 5;           // realms won: up to the first he says which way home is, and from the second how far they have come
const NEXT_DOOR = 80;                // how close two lands on the map are, to be neighbours
const said = (line, who, home, way = '') => line.replace('@', who).replace('~', home).replace('^', way);

/** Which way one place on the map lies from another, and whether they are neighbours. */
export function bearing([x, y], [hx, hy]) {
  const dx = hx - x, dy = hy - y;
  return { way: Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'west' : 'east') : dy < 0 ? 'north' : 'south', near: Math.hypot(dx, dy) < NEXT_DOOR };
}

/** Both lines for a fight of the story. `known`: { name, home, step, word, again, stake, crowned, tally, way, near }, `stake` being what they have wagered if it is to be fought `again`, or if they are still `owing` for it, the last two from `bearing`, and `lord`: { name, home, king }. Never the same twice running. */
export function calls({ name, home, step, word, again, owing, stake, crowned, tally = [0, 0], way, near }, lord, luck = Math.random) {
  const kind = again ? 'again' : word <= HATED && step ? 'hated' : lord.king ? 'last' : !step ? (crowned ? 'met' : 'unknown') : step <= EARLY && way ? (near ? 'near' : 'away') : word >= LOVED && luck() < 0.6 ? 'loved' : step >= LATE ? 'far' : 'known';
  let line = said(pick(KNIGHT[kind], luck()), name, home, way);
  if ((again || owing) && stake) line += `\n${put(pick(again ? TERMS : OWED, luck()), stake)}`;
  if (step && !again && !owing && tally[0] && luck() < TOLD) {
    const plain = !/[.!?] |sends/.test(line), first = pick(RECORD[plain ? 0 : 1], luck()).replace('#', record(tally));
    line = `${first}\n${plain && !line.startsWith(home) ? line[0].toLowerCase() + line.slice(1) : line}`;
  }
  return [line, lord.king ? pick(KINGS, luck()) : said(pick(LORD, luck()), lord.name, lord.home)];
}

/** And for any other: `two` names, and the homes of the colours they wear. The same two are called the same way on every machine. */
export function names(two, homes, n = 0) {
  const luck = dice(...two, n);
  return EITHER.map((list, i) => said(list[Math.floor(luck() * list.length)], two[i], homes[i]));
}

/** How long an introduction takes. */
export const lasting = ([first]) => TUNE.heraldTicks + (first.includes('\n') ? MORE : 0);

/** Follows one fight's introduction. `act(what, line, side)` does the showing. */
export class Crier {
  constructor(act) { this.act = act; this.duel = null; }

  /** `lines` for the fight that is about to be fought, or null to say nothing. */
  ready(duel, lines) { Object.assign(this, { duel, lines, told: 0 }); }

  get calling() { return !!this.duel?.calling && !!this.lines; }

  /** Looks at how far along it is. Online the clock may step back a little, but nothing is said twice. */
  tick(duel) {
    if (duel !== this.duel || !this.lines) return;
    const t = duel.calling ? duel.t : Infinity, late = duel.calling ? duel.heralded - TUNE.heraldTicks : 0;
    if (this.told === 0) { this.told = 1; if (duel.calling) this.act('come'); }
    if (this.told === 1 && t >= FIRST) { this.told = 2; if (duel.calling) this.act('call', this.lines[0], 0); }
    if (this.told === 2 && t >= SECOND + late) { this.told = 3; if (duel.calling) this.act('call', this.lines[1], 1); }
    if (this.told === 3 && t >= DONE + late) { this.told = 4; this.act('go'); }
  }
}
