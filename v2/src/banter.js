// What people shout. Knights cry out when they are wounded, about half the time with
// no words at all; now and then someone watching has an opinion. The HUD still names the
// wound, so these are free to be human. To add a line, add it to a list: keep it short.

export const CRIES = {
  grunt: ['Aghhh!', 'Argh!', 'Gah!', 'Hnngh!', 'Urgh!', 'Nngh...'],
  low: ['Ow! My leg!', 'My knee!', 'Not the leg!', 'Ow, my shin!', 'My leg!'],
  crippled: ['My legs!', "I can't stand...", "Can't... run...", 'Both legs?!'],
  down: ["I can't get up...", "I'm not done!", 'Come here, then!', 'So cold...', 'Still here!', "That's it, then..."],
  glance: ['My head...', 'My helmet!', 'Stars...', 'Which way...?', 'Two of them?!', 'So loud...', 'Who... where...'],
  clonk: ['Was that a helmet?!', 'My ears!', 'Who threw that?', 'Ow! Hey!', 'What was that?', 'Ringing...', 'Is that yours?!'],
  mid: ["That's deep...", 'Just a scratch!', 'My ribs!', "I'm bleeding...", 'Ow! My side!'],
};
const GRUNTS = 0.45;

/** Taking up a spear again. Mostly they just get on with it. */
export const REARMED = ['Got it!', 'Mine!', 'Come here, you!', 'There you are!', 'Much better.', 'Again!', 'Missed me?', 'Right, then!', 'Where were we?', 'Still sharp!', 'Not done yet!', 'Ha!'];
const SPOKEN = 0.4;

/** To whoever has just shoved the other off balance, from somebody who can see that it will not last. All anyone is ever told about the leap. */
export const NOW = ['Now!', 'Now! Now!', 'Go on!', "Don't stop there!", 'After them!', 'Quick!'];
const URGED = 0.6;
export const urge = (luck = Math.random) => (luck() < URGED ? pick(NOW, luck()) : null);

/** When somebody throws a practice spear back. */
export const FETCHED = ['Lost something?', 'Yours, I think!', 'Mind the pigs!', 'That was my hat!', 'Here, have it back!'];
// By what just happened: [chance that anyone speaks up, what they might say].
export const REMARKS = {
  straw: [0.09, ['He had a family!', 'Poor straw fellow!', 'He felt that!', 'Stuffing everywhere!', 'He never blinked!', 'My cow eats that!', 'He owed me money!', 'Do his hat again!']],
  wound: [0.22, ['Ooh!', 'Oof!', "That'll scar!", 'Walk it off!', 'Fetch the barber!', 'I felt that!']],
  glance: [0.85, ['Finish it!', 'Their helmet!', 'Now! NOW!', 'Still standing?!', 'Mind the helmet!', 'Get your guard up!', 'Ohhh!', 'Good helmet, that!']],
  bled: [0.5, ['Rest now.', 'Hats off.', 'Poor soul...', 'Brave to the end.', "Don't look, child."]],
  parry: [0.16, ['Nicely done!', 'Did you see that?', 'Ooh!', 'Lovely!']],
  foil: [0.4, ['How?!', 'Nobody blinked!', 'Did you see that?!', 'Impossible!', 'These two!', 'I had my eyes shut!']],
  slip: [0.25, ['Where did they go?', 'Ha!', 'Slippery!', 'Did you see that?']],
  shove: [0.12, ['Push!', 'Get up!', 'Stay up!']],
  fake: [0.12, ['Made you look!', 'Ha!', 'Throw it, then!', 'Coward!']],
  beg: [0.4, ['Get up!', 'Oh, the shame!', 'Show some mercy!', 'No mercy!', 'Ha!', 'Should have kept it!', 'Pathetic!']],
  throw: [0.5, ['Duck!', 'Heads up!', 'They threw it?!', 'Look out!']],
  lob: [0.6, ['The helmet?!', 'What next, boots?', 'Duck!', 'Not the good helmet!', 'Whatever works!', 'Out of ideas!']],
  clonk: [0.7, ['Right on the nose!', 'Ha! It worked!', 'Get the spear!', 'Now, run for it!', 'That rang!', 'Oof!']],
  swat: [0.35, ['Nice try!', 'Batted away!', 'Now what?', 'There goes the hat!']],
  kill: [0.35, ['Huzzah!', "I can't look!", 'There goes my coin!', "Who's next?", 'Well fought!']],
  arm: [1, ['Is that an ARM?!', 'Oh, good heavens!', "I'm going to be sick.", "Don't look, child!", 'Fetch the priest!', 'I need to sit down.']],
  headshot: [0.45, ['Mind the helmet!', "Don't look, child!", 'Good heavens!', 'Huzzah!', "I'm going home."]],
};

// A lunge has landed: the first of a match, the second, and any after that. The game never says what it was, or how.
export const AWE = [
  ['What was THAT?!', "How'd they do that?!", 'Did you see that?!', 'Is that allowed?'],
  ['Impressive!', 'Again? Teach me that!', 'So it was no fluke!', "Now that's a thrust!"],
  ['Never gets old!', 'Still got it!', 'Watch their feet!', 'Oof, that again!'],
];
const AWED = 0.1;                    // chance that anyone still remarks on it by the third

/** How struck they still are by lunges. Start a new one with every match. */
export class Awe {
  constructor(luck = Math.random) { this.luck = luck; this.seen = 0; }

  /** Another has landed. Returns what someone says, or null. */
  line() {
    const n = Math.min(this.seen++, AWE.length - 1);
    return n < 2 || this.luck() < AWED ? pick(AWE[n], this.luck()) : null;
  }
}

// Will's voice (public/assets/wound, wound2, wound3 and die2), crushed just as the death sound of 2013 was. On every so many wounds it sounded like a mistake, so a cry has
// one meaning: that leg is finished, or both are.
const CRIED = ['wound', 'wound2', 'wound3']; // any of them, but never the same one twice running
const SCREAM = 0.3;                  // how likely a death is to be the long scream and not the one from 2013, if the last was not: about one in four

const voice = (who, luck) => (who ? 0.93 : 1) + (luck - 0.5) * 0.08; // how fast to play it, which is also how deep. The two of them are not the same man

/** Knows when a wound is worth crying out over, and which death to die. It lasts from match to match. */
export class Pain {
  constructor(luck = Math.random) { this.luck = luck; this.last = null; this.screamed = true; this.healed(); }

  /** A round begins, and both can walk. */
  healed() { this.worst = [0, 0]; }

  /** Another wound. Returns { key, rate, volume } for the cry if it is one that cripples them, or that brings them to their knees, which is louder and deeper, or null. */
  saw(e) {
    const bad = e.down ? 2 : e.crippled ? 1 : 0;
    if (bad <= this.worst[e.who]) return null;
    this.worst[e.who] = bad;
    this.last = pick(CRIED.filter((key) => key !== this.last), this.luck());
    return { key: this.last, rate: voice(e.who, this.luck()) - (bad > 1 ? 0.06 : 0), volume: bad > 1 ? 0.75 : 0.6 };
  }

  /** A death. Returns { key, rate }. */
  died(who) {
    this.screamed = !this.screamed && this.luck() < SCREAM;
    return this.screamed ? { key: 'die2', rate: voice(who, this.luck()) } : { key: 'die', rate: 1 };
  }
}

// When nobody has tried anything for a while. The first is the favourite.
export const BORED = ['Get on with it!', 'Fight already!', 'Hit something!', 'Are they asleep?', 'Is this a dance?', "My supper's cold!", 'I paid for this?', 'Boo!', '*yawn*'];
const PATIENCE = [480, 660];         // ticks of nothing before the first complaint...
const MORE = [330, 540];             // ...and between the ones after it
const EFFORT = new Set(['fight', 'windup', 'leap', 'bind', 'push', 'throwing', 'throw', 'hefting', 'lob', 'hit', 'wound']);

/** Knows when the crowd has had enough. Walking, dodging and changing height do not count as trying. */
export class Patience {
  constructor(luck = Math.random) { this.luck = luck; this.calm(); }
  wait([a, b]) { this.left = a + this.luck() * (b - a); }
  calm() { this.wait(PATIENCE); }
  saw(type) { if (EFFORT.has(type)) this.calm(); }

  /** Call while a fight is on. Returns a complaint, or null. */
  tick(ticks) {
    this.left -= ticks;
    if (this.left > 0) return null;
    this.wait(MORE);
    return pick(BORED, this.luck() < 0.35 ? 0 : this.luck());
  }
}

// The battle cry, and how it goes down: `@` is the name.
export const WARCRIES = ['For honor!', 'Raaagh!', 'Have at thee!', 'Huzzah!', 'By my spear!', 'Stand and fight!', 'I fear nothing!', 'To glory!'];
export const HEARD = {
  cheer: ['Huzzah, @!', 'Go on, @!', '@! @! @!', "That's it, @!", 'Good old @!'],
  again: ['Heard it!', 'Yes, yes...', 'Again?', 'So you said!', 'Less talk!'],
  talk: ['All talk, @!', 'Says who, @?', 'Prove it, @!', 'Ha! You, @?'],
};
// From a knight who goes to thrust and finds there is no spear in their hands.
export const PLEAS = ['No, please!', 'Mercy!', 'Wait, wait!', 'I yield!', 'Not the face!', 'Have mercy!', 'Help!', "Let's talk!", 'I have children!', 'Mother!', 'You win! You win!', 'Spare me!',
  'I just want my spear back!', 'It slipped!', "I didn't mean to throw it!", 'Can I have that back?', 'That was an accident!', 'Pass me that, would you?', 'Best of three?', 'I was aiming elsewhere!', "Hold on, I'll fetch it!"];
// While the marshal has stopped a fight because one of them has vanished: `@` is the name.
export const ABSENT = ['@ is seeing to a strap.', '@ needed the privy.', '@ has lost a boot.', '@ is saying a prayer.', "@'s horse is loose!", "@'s mother is here.", '@ is oiling a hinge.', 'Is @ coming back?', '@ saw a wasp.', '@ stopped for a pie.'];
/** The marshal, to somebody who is waiting for an opponent in an open room, and later to somebody who still is. `ASIDE` is for one who might step in. */
export const WAITING = ['While you wait for a challenger,\nyou can practice on this dummy.', 'Nobody here to fight you yet.\nThis one will not mind.', 'Your challenger is on the road.\nWarm up on the dummy, if you like.'];
export const STILL = ['They will come. They always come.', 'A long road, perhaps.', 'The dummy is asking for mercy.', 'I have seen worse form.', 'Mind the straw. I have to sweep it.', 'Send them word again?'];
export const ASIDE = ['There is a place on the field,\nif you want it.', 'Not fighting today? The place is open,\nshould you change your mind.'];
export const SLOW = ['What is the matter?', 'Is that a crow?', "The marshal's asleep!", 'Someone wave at them.', "My ale's going warm!"];
// For a favourite, now and then.
export const LOVED = ['Go on, @!', 'We love you, @!', 'My coin is on @!', 'Get them, @!', '@ for king!'];
// When it has gone on far too long, however hard they are trying.
export const FED_UP = ['Finish it!', 'End it!', 'My feet hurt!', "It's past bedtime!", 'One of you, fall!', 'I have cows to milk!', 'Still?!', 'Enough!', 'Get on with it!', "I've grown a beard!"];

// When it has gone on just as long, but nobody wants it to stop.
export const RIVETED = ['What a fight!', 'Neither will fall!', "I can't look away!", "They're both mad!", 'Remember this!', 'Forget the cows!', 'Nobody leave!', 'One for the songs!'];

// For a knight they have gone off: `@` is the name. Nobody ever explains why.
export const JEERS = ['Come on, @!', 'Do something, @!', 'Scared, @?', 'Boo, @!', "Where's he going!?", "@'s running away!", 'Gran fights better!', 'Coward!', 'Other way, @!', 'Wake up, @!'];
// Someone is down on one knee and still alive. Nobody makes a sound, and then one of them does.
export const DREAD = ["I can't watch!", "They're still alive!", 'Oh no...', 'Get up, get up!', "Don't look, child!", 'Is it over?', 'Heaven help them.'];
export const HUSH = 110;               // ticks before anyone finds their voice
// For someone who has the other on one knee, and will not come and finish it. Nobody says what it changes; they only hate it.
export const FINISH = ['Finish him!', 'Come on, finish him!', 'End it, @!', 'Shame, @!', 'Mercy, @, end it!', "He's on his knee!", 'Get in there!', 'Coward!', 'Boo, @!', 'Have you no heart?!', "Don't just watch!", 'What are you doing?!', 'Still scared, @?', 'SHAME!'];
// Along with something from the bottom of the basket.
export const ROTTEN = ['Eat this!', 'Have a cabbage!', 'Fresh veg!', 'Catch!', 'Take that!', 'And another!', 'Mind your head!', 'From my garden!', 'Dinner is served!'];
const SCORN = [240, 480];

/** Mutters about whoever is out of favour. `tick` returns a jeer, or null. */
export class Scorn {
  constructor(luck = Math.random) { this.luck = luck; this.left = 0; }

  /** Whom they are jeering: 0, 1, or null when nobody has earned it or both have. */
  static aim([a, b], limit) {
    const low = a.favor < b.favor ? 0 : 1;
    return Math.min(a.favor, b.favor) < limit && Math.abs(a.favor - b.favor) > 100 ? low : null;
  }

  tick(ticks, who, names) {
    this.left -= ticks;
    if (who === null || this.left > 0) return null;
    this.left = SCORN[0] + this.luck() * (SCORN[1] - SCORN[0]);
    return pick(JEERS, this.luck()).replace('@', names[who]);
  }
}

/** Uproar at someone who will not finish it: a voice or two at first, then several at once, the longer it lasts. `tick` returns a line, or null. */
export class Outrage {
  constructor(luck = Math.random) { this.luck = luck; this.left = this.felt = 0; }

  tick(ticks, who, names) {
    if (who === null) { this.left = this.felt = 0; return null; }
    this.felt += ticks;
    this.left -= ticks;
    if (this.left > 0) return null;
    this.left = Math.max(28, 130 - this.felt / 5) * (0.7 + this.luck() * 0.6);
    return pick(FINISH, this.luck()).replace('@', names[who]);
  }
}

/** What a knight bellows. From the fight, not from chance, so online both players read the same. */
export const warcry = (event) => bellow(WARCRIES, event);
export const plea = (event) => bellow(PLEAS, event);
function bellow(list, { x, who, n }) {
  const v = Math.sin((x * 64 + who * 31 + n * 577) * 12.9898) * 43758.5453;
  return list[Math.floor((v - Math.floor(v)) * list.length)];
}

/** Cheers for a favourite, and the grumbling when a round will not end. Each `tick` returns a line, or null. */
export class Mood {
  constructor(luck = Math.random) { this.luck = luck; this.fan = this.grumble = 0; }

  cheer(ticks, who, names) {
    this.fan -= ticks;
    if (who === null || this.fan > 0) return null;
    this.fan = 500 + this.luck() * 400;
    return pick(LOVED, this.luck()).replace('@', names[who]);
  }

  /** `late`: ticks since they had had enough. The later it is, the less they keep it in. If the spears keep meeting they are `thrilled` instead. */
  mutter(ticks, late, thrilled = false) {
    this.grumble -= ticks;
    if (late < 0) { this.grumble = 0; return null; }
    if (this.grumble > 0) return null;
    this.grumble = Math.max(110, 260 - late / 12) * (0.8 + this.luck() * 0.4);
    return pick(thrilled ? RIVETED : FED_UP, this.luck());
  }
}

const last = new Map();
/** A line from the list, never the same one twice running. `roll` is 0 to 1. */
export function pick(list, roll) {
  const fresh = list.filter((line) => line !== last.get(list));
  const line = fresh[Math.min(fresh.length - 1, Math.floor(roll * fresh.length))];
  last.set(list, line);
  return line;
}

/** Chance, 0 to 1, that comes from where it happened and to whom, so that online both players read the same. */
const chance = (x, who, n) => { const v = Math.sin((x * 64 + who * 31 + n * 977) * 12.9898) * 43758.5453; return v - Math.floor(v); };

/** What a knight says with their spear back in their hands, or null. `t` is when, as they may well be standing where they did the last time. */
export function rearmed({ x, who, t }) { return chance(x + t, who, 3) < SPOKEN ? pick(REARMED, chance(x + t, who, 4)) : null; }

/** What a wounded knight cries. */
export function cry({ type, x, who, kind, crippled, down }) {
  const roll = (n) => chance(x, who, n);
  const words = CRIES[type === 'glance' || type === 'clonk' ? type : down ? 'down' : kind === 'low' && crippled ? 'crippled' : kind];
  return pick(roll(1) < GRUNTS ? CRIES.grunt : words, roll(2));
}

/** What an onlooker says about it, or null, which is most of the time. */
export function remark(event, luck = Math.random) {
  if (event.down) return null; // see DREAD
  const [chance, lines] = REMARKS[event.type === 'hit' ? (event.height === 2 ? 'headshot' : event.way === 'arm' ? 'arm' : 'kill') : event.type] ?? [0];
  return luck() < chance ? pick(lines, luck()) : null;
}
