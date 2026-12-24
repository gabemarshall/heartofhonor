// What people shout. Knights cry out when they are wounded, about half the time with
// no words at all; now and then someone watching has an opinion. The HUD still names the
// wound, so these are free to be human. To add a line, add it to a list: keep it short.

export const CRIES = {
  grunt: ['Aghhh!', 'Argh!', 'Gah!', 'Hnngh!', 'Urgh!', 'Nngh...'],
  low: ['Ow! My leg!', 'My knee!', 'Not the leg!', 'Ow, my shin!', 'My leg!'],
  crippled: ['My legs!', "I can't stand...", "Can't... run...", 'Both legs?!'],
  mid: ["That's deep...", 'Just a scratch!', 'My ribs!', "I'm bleeding...", 'Ow! My side!'],
};
const GRUNTS = 0.45;

// By what just happened: [chance that anyone speaks up, what they might say].
export const REMARKS = {
  wound: [0.22, ['Ooh!', 'Oof!', "That'll scar!", 'Walk it off!', 'Fetch the barber!', 'I felt that!']],
  parry: [0.16, ['Nicely done!', 'Did you see that?', 'Ooh!', 'Lovely!']],
  slip: [0.25, ['Where did they go?', 'Ha!', 'Slippery!', 'Did you see that?']],
  shove: [0.12, ['Push!', 'Get up!', 'Stay up!']],
  fake: [0.12, ['Made you look!', 'Ha!', 'Throw it, then!', 'Coward!']],
  throw: [0.5, ['Duck!', 'Heads up!', 'They threw it?!', 'Look out!']],
  kill: [0.35, ['Huzzah!', "I can't look!", 'There goes my coin!', "Who's next?", 'Well fought!']],
  headshot: [0.45, ['Mind the helmet!', "Don't look, child!", 'Good heavens!', 'Huzzah!', "I'm going home."]],
};

// When nobody has tried anything for a while. The first is the favourite.
export const BORED = ['Get on with it!', 'Fight already!', 'Hit something!', 'Are they asleep?', 'Is this a dance?', "My supper's cold!", 'I paid for this?', 'Boo!', '*yawn*'];
const PATIENCE = [480, 660];         // ticks of nothing before the first complaint...
const MORE = [330, 540];             // ...and between the ones after it
const EFFORT = new Set(['fight', 'windup', 'leap', 'bind', 'push', 'throwing', 'throw', 'hit', 'wound']);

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

// For a knight they have gone off: `@` is the name. Nobody ever explains why.
export const JEERS = ['Come on, @!', 'Do something, @!', 'Scared, @?', 'Boo, @!', "Where's he going!?", "@'s running away!", 'Gran fights better!', 'Coward!', 'Other way, @!', 'Wake up, @!'];
// Along with something from the bottom of the basket.
export const ROTTEN = ['Eat this!', 'Have a cabbage!', 'Fresh veg!', 'Catch!', 'Take that!'];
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

const last = new Map();
/** A line from the list, never the same one twice running. `roll` is 0 to 1. */
export function pick(list, roll) {
  const fresh = list.filter((line) => line !== last.get(list));
  const line = fresh[Math.min(fresh.length - 1, Math.floor(roll * fresh.length))];
  last.set(list, line);
  return line;
}

/** What a wounded knight cries. It comes from the wound, not from chance, so online both players read the same. */
export function cry({ x, who, kind, crippled }) {
  const roll = (n) => { const v = Math.sin((x * 64 + who * 31 + n * 977) * 12.9898) * 43758.5453; return v - Math.floor(v); };
  const words = CRIES[kind === 'low' && crippled ? 'crippled' : kind];
  return pick(roll(1) < GRUNTS ? CRIES.grunt : words, roll(2));
}

/** What an onlooker says about it, or null, which is most of the time. */
export function remark(event, luck = Math.random) {
  const [chance, lines] = REMARKS[event.type === 'hit' ? (event.height === 2 ? 'headshot' : 'kill') : event.type] ?? [0];
  return luck() < chance ? pick(lines, luck()) : null;
}
