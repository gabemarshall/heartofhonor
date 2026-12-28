// Why a knight who has lost a match of the story may fight it once more, and only once: they put up something of their own against another try. A beaten
// knight really did forfeit horse and armor, and had to buy them back. Will's idea. Each run has one thing to wager, and everyone speaks of the same one.
import { dice } from './following.js';

export const STAKES = ['horse', 'manor', 'armor', 'land', 'family sword', 'good name'];
/** What it is in this run. */
export const stakeOf = (seed) => STAKES[Math.floor(dice(seed, 'stake')() * STAKES.length)];

// In all of these `$` is the stake.
/** To the player, who has just lost. */
export const OFFER = ['One more fight, with your $ on it?', 'Your $ is all you have left to wager.', 'They will take your $ against another try.', 'Would you put up your $ to try again?'];
/** What the marshal adds to the introduction. */
export const TERMS = ['With their $ on the line!', 'They have put up their $ for this!', 'And this time, for their $!', 'Lose, and their $ is forfeit!', 'They have staked their $ on it!'];
/** Heard in the street: from anyone, and from those who are for the other one. */
export const TALK = ['They bet their $ on this?!', 'Put up their $, I heard!', 'Lose again and that $ is gone.', 'All that, for their $?', 'They must want it badly.', 'Nothing left but their boots, then!'];
export const GREEDY = ['That $ is as good as ours!', 'Say goodbye to that $!', 'My lord could use a $!'];
/** After losing that as well, and the run with it. */
export const FORFEIT = 'and their $ is forfeit';

export const put = (line, stake) => line.replace('$', stake);
