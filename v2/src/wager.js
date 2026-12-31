// Why a knight who has lost a match of the story may fight it once more: they put up something of their own against another try. A beaten
// knight really did forfeit horse and armor, and had to buy them back, and so do they, by winning the match after that one too. Then it is theirs to wager again.
// Will's idea. Each run has one thing to wager, and everyone speaks of the same one.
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
/** Still on the road, but it is not theirs again yet: what the marshal adds, and what is heard in the street. */
export const OWED = ['Win, and their $ is their own again!', 'They fight to buy back their $!', 'One win from their $!', 'They have yet to earn back their $!'];
export const OWING = ['Is that $ still not theirs?', 'Win this, and they get it back.', 'Fighting for their $ again!', 'No second chances today.'];
/** Won back: to the player, and in the street at the next realm. */
export const BACK = ['Your $ is yours again', 'You have won back your $', 'They hand back your $'];
export const FREED = ['They won back their $!', 'Got their $ back, I heard!', 'Never bet against that $!'];
/** After losing that as well, and the run with it. */
export const FORFEIT = 'and their $ is forfeit';

export const put = (line, stake) => line.replace('$', stake);
