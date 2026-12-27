// Before the first round somebody has to say who these two are. The marshal does it, from between them, while both stand where they are: they may shout, or
// stab at the air, but not take a step (`heralded` in combat.js). In the story he has heard things, and what he says of the knight is all that players
// are ever told about it. No Phaser in here: scene.js and marshal.js do the showing.
import { dice } from './following.js';

export const FIRST = 14, SECOND = 104, DONE = 178; // ticks at which he turns to one, then the other, and is off

const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven'];

/** Of the knight, by what he knows. `@` is their name, `#` the last realm they won, and `%` how many in words. */
export const KNIGHT = {
  unknown: ['And... a @ Knight. From somewhere.', 'A @ Knight. Nobody I know.', 'A @ Knight. Your guess is as good as mine.', 'A stranger. The @ Knight, it says here.'],
  met: ['The @ Knight. Have we met?', 'A @ Knight. That face is on a coin...'],                  // they have worn the crown in another run
  again: ['Once more, the @ Knight!', 'By your mercy, the @ Knight!', 'Back on their feet, the @ Knight!'],
  won: ['The @ Knight, who took #!', 'Fresh from #, the @ Knight!', 'They say # fell to this one. The @ Knight!'],
  many: ['% realms have fallen. The @ Knight!', 'The @ Knight! % realms, and counting.', 'You have heard of this one. The @ Knight!'],
  loved: ['You know who this is! The @ Knight!', 'They walked here from # for this. The @ Knight!', 'Make some room at the rail! The @ Knight!'],
  hated: ['The @ Knight.', 'The @ Knight. Say no more.', 'The @ Knight. Keep the children back.', 'And that one.'],
  last: ['% realms behind them. The @ Knight!', 'From nowhere to the throne. The @ Knight!'],
};
/** Of whose realm it is. `#` is the realm. */
export const LORD = ['Your own @ Knight, of #!', 'The @ Knight, lord of #!', 'And for #, the @ Knight!', 'You need no telling. The @ Knight!'];
export const KINGS = ['All kneel for the King!', 'His Majesty, the King!'];
/** Of two people, who are whoever they say they are. */
export const EITHER = [['On this side, @!', 'To my left, @!', 'Here stands @!'], ['And on that side, @!', 'And to my right, @!', 'And against them, @!']];

const LOVED = 0.2, HATED = -0.15; // what is said of them: `word` in Journey

/** Both lines for a fight of the story. `known`: { name, step, word, last, again, crowned }, and `lord`: { name, realm, king }. */
export function calls(known, lord, luck = Math.random) {
  const { name, step, word, last, again, crowned } = known;
  const kind = again ? 'again' : word <= HATED && step ? 'hated' : lord.king ? 'last' : !step ? (crowned ? 'met' : 'unknown') : word >= LOVED ? 'loved' : step > 3 && luck() < 0.6 ? 'many' : 'won';
  const any = (list) => list[Math.floor(luck() * list.length)];
  const said = (line, who, realm) => line.replace('@', who).replace('#', realm ?? 'the road').replace('%', NUMBERS[step] ?? 'Many');
  return [said(any(KNIGHT[kind]), name, last), lord.king ? any(KINGS) : said(any(LORD), lord.name, lord.realm)];
}

/** And for any other. The same names are called the same way on every machine. */
export function names(two, n = 0) {
  const luck = dice(...two, n);
  return EITHER.map((list, i) => list[Math.floor(luck() * list.length)].replace('@', two[i]));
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
