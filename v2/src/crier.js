// Before the first round somebody has to say who these two are. The marshal does it, from between them, while both stand where they are: they may shout, or
// stab at the air, but not take a step (`heralded` in combat.js). In the story he has heard things, and what he says of the knight is all that players
// are ever told about it. No Phaser in here: scene.js and marshal.js do the showing.
import { dice } from './following.js';
import { pick } from './banter.js';

export const FIRST = 24, SECOND = 168, DONE = 304; // ticks at which he turns to one, then the other, and is off

/** Of the knight, by what he knows of them: `@` is their name, and `~` where they are from. Where they have been since is for those who were there to tell. */
export const KNIGHT = {
  unknown: ['All the way from ~... a @ Knight. I think.', 'A @ Knight, from ~. Nobody I know.', 'From ~, it says here. A @ Knight.', 'A stranger, out of ~. A @ Knight.', 'All the way from ~, a @ Knight!'],
  met: ['From ~, the @ Knight. Have we met?', 'The @ Knight, of ~. That face is on a coin...'],          // they have worn the crown in another run
  again: ['Once more, from ~, the @ Knight!', 'By your mercy, the @ Knight of ~!', 'Back on their feet, the @ Knight of ~!'],
  known: ['All the way from ~, the @ Knight!', 'From far ~, the @ Knight!', 'Hailing from ~, the @ Knight!', 'A long road from ~. The @ Knight!', 'Out of ~, the @ Knight!', 'A long way from home. The @ Knight of ~!', 'Our guest from ~, the @ Knight!'],
  loved: ['You know who this is! The @ Knight of ~!', 'The pride of ~, the @ Knight!', '~ must be proud! The @ Knight!', 'All the way from ~, your @ Knight!', 'Make some room at the rail! The @ Knight!'],
  hated: ['From ~. The @ Knight.', 'The @ Knight, of ~. Say no more.', 'Keep the children back. The @ Knight.', '~ can have this one back. The @ Knight.'],
  last: ['From ~ to the throne, the @ Knight!', 'All the way from ~, and no further. The @ Knight!', 'The road from ~ ends here. The @ Knight!'],
};
/** Of whose realm it is. `~` is the realm. */
export const LORD = ['Your own @ Knight, of ~!', 'The @ Knight, lord of ~!', 'And for ~, the @ Knight!', 'You need no telling. The @ Knight!', 'Born and raised in ~, the @ Knight!', 'And at home in ~, the @ Knight!'];
export const KINGS = ['All kneel for the King!', 'His Majesty, the King!'];
/** Of two people, who are whoever they say they are. */
export const EITHER = [['On this side, from ~, @!', 'To my left, @, of ~!', 'All the way from ~, @!', 'Here stands @!'], ['And on that side, from ~, @!', 'And to my right, @, of ~!', 'And against them, @!', 'And out of ~, @!']];

const LOVED = 0.2, HATED = -0.15; // what is said of them: `word` in Journey
const said = (line, who, home) => line.replace('@', who).replace('~', home);

/** Both lines for a fight of the story. `known`: { name, home, step, word, again, crowned }, and `lord`: { name, home, king }. Never the same twice running. */
export function calls({ name, home, step, word, again, crowned }, lord, luck = Math.random) {
  const kind = again ? 'again' : word <= HATED && step ? 'hated' : lord.king ? 'last' : !step ? (crowned ? 'met' : 'unknown') : word >= LOVED ? 'loved' : 'known';
  return [said(pick(KNIGHT[kind], luck()), name, home), lord.king ? pick(KINGS, luck()) : said(pick(LORD, luck()), lord.name, lord.home)];
}

/** And for any other: `two` names, and the homes of the colours they wear. The same two are called the same way on every machine. */
export function names(two, homes, n = 0) {
  const luck = dice(...two, n);
  return EITHER.map((list, i) => said(list[Math.floor(luck() * list.length)], two[i], homes[i]));
}

/** Follows one fight's introduction. `act(what, line, side)` does the showing. */
export class Crier {
  constructor(act) { this.act = act; this.duel = null; }

  /** `lines` for the fight that is about to be fought, or null to say nothing. */
  ready(duel, lines) { Object.assign(this, { duel, lines, told: 0 }); }

  get calling() { return !!this.duel?.calling && !!this.lines; }

  /** Looks at how far along it is. Online the clock may step back a little, but nothing is said twice. */
  tick(duel) {
    if (duel !== this.duel || !this.lines) return;
    const t = duel.calling ? duel.t : Infinity;
    if (this.told === 0) { this.told = 1; if (duel.calling) this.act('come'); }
    if (this.told === 1 && t >= FIRST) { this.told = 2; if (duel.calling) this.act('call', this.lines[0], 0); }
    if (this.told === 2 && t >= SECOND) { this.told = 3; if (duel.calling) this.act('call', this.lines[1], 1); }
    if (this.told === 3 && t >= DONE) { this.told = 4; this.act('go'); }
  }
}
