// The arms of each realm, as its people carry them on a banner. No Phaser in here but for the painting, which wants a canvas.

/** field: the cloth, and what crosses it (`by` how), then the charge in one colour (#) and another (o). */
export const ARMS = {
  green: { field: ['#2c6a3a', '#1f4d2c'], by: 'pale', ink: ['#d8ffb0', '#c08a48'], charge: [ // Elderwood: the hall that is a tree
    '..###..', '.#####.', '#######', '.#####.', '...o...', '...o...', '..ooo..'] },
  blue: { field: ['#2c4fa8', '#23407c'], by: 'fess', ink: ['#f2f6ff', '#9fc0ff'], charge: [ // Lakemere: a castle on the water
    '#.#.#.#', '#######', '.##.##.', '.##.##.', '.......', 'oo..oo.', '..oo..o'] },
  orange: { field: ['#c8541c', '#8f3a1c'], by: 'chevron', ink: ['#ffd878', '#fff6dc'], charge: [ // Harrowfield: a sheaf of wheat
    '.#.#.#.', '##.#.##', '.#####.', '..ooo..', '...#...', '..###..', '.#.#.#.'] },
  gold: { field: ['#e0a02c', '#f4cc68'], by: 'quarter', ink: ['#7a2430', '#fff3c0'], charge: [ // Sunreach: the sun
    '...#...', '.#...#.', '..###..', '#.###.#', '..###..', '.#...#.', '...#...'] },
  teal: { field: ['#148a80', '#0c5a58'], by: 'base', ink: ['#f0fffa', '#a0f5ea'], charge: [ // Tidewatch: an anchor
    '..###..', '..#.#..', '.#####.', '...#...', '#..#..#', '##.#.##', '.#####.'] },
  pink: { field: ['#fff0f6', '#f8c4dc'], by: 'bend', ink: ['#d0387c', '#ffd060'], charge: [ // Rosecliff: a rose
    '..#.#..', '.#####.', '##ooo##', '.#ooo#.', '##ooo##', '.#####.', '..#.#..'] },
  red: { field: ['#7a1a1e', '#3a1218'], by: 'base', ink: ['#ff7a2c', '#ffe08a'], charge: [ // Cinderfell: fire
    '...#...', '..##...', '..##.#.', '.#####.', '.##o##.', '.#ooo#.', '..#o#..'] },
  violet: { field: ['#5a2f96', '#7a48c0'], by: 'pale', ink: ['#ffe08a', '#e8d4ff'], charge: [ // Highcrown: the high tower, with its flag out
    '...#oo.', '.#.#.#.', '.#####.', '..###..', '..#.#..', '..###..', '.##.##.'] },
  black: { field: ['#b9bdcc', '#8c90a4'], by: 'pale', ink: ['#17171f', '#ff5a4a'], charge: [ // Gravenmoor: a raven
    '.##....', '#o##...', '..####.', '..#####', '...##.#', '...##..', '..#.#..'] },
  silver: { field: ['#e8eefa', '#a8c4e8'], by: 'fess', ink: ['#2a4a80', '#2a4a80'], charge: [ // Frostmark: a snowflake
    '...#...', '.#.#.#.', '..###..', '#######', '..###..', '.#.#.#.', '...#...'] },
  rust: { field: ['#5a3a30', '#8a5a40'], by: 'chevron', ink: ['#dfe4ec', '#ffd8a0'], charge: [ // Ironpass: two hammers
    '##...##', '##o.o##', '..ooo..', '...o...', '..o.o..', '.o...o.', 'o.....o'] },
};
export const WIDE = 11, TALL = 13, FRAMES = 4; // no bigger than somebody would hold up
const TRIM = '#e8c468', EDGE = '#1c1420';

/** Whether (x, y) of the cloth is in its second colour. */
const crosses = { pale: (x) => x > WIDE / 2, fess: (x, y) => y >= 4 && y < 8, base: (x, y) => y >= 7, bend: (x, y) => Math.abs(x - y) < 2, chevron: (x, y) => { const d = y - 3 - Math.abs(x - 5) * 0.6; return d > 0 && d < 3; }, quarter: (x, y) => (x > WIDE / 2) !== (y >= 6) };

/** One pixel of it, hanging still: a colour, or null past its edge. The foot of it is cut in two tails. */
export function cloth(key, x, y) {
  const { field, by, ink, charge } = ARMS[key], foot = TALL - 1 - Math.max(0, 2 - Math.abs(x - (WIDE - 1) / 2));
  if (x < 0 || y < 0 || x >= WIDE || y > foot) return null;
  if (y === 0 || y === foot) return y ? EDGE : TRIM;
  if (x === 0 || x === WIDE - 1) return EDGE;
  const c = charge[y - 2]?.[x - 2];
  return c === '#' ? ink[0] : c === 'o' ? ink[1] : field[Number(crosses[by](x, y))];
}

/** The same charges, drawn large: for the banner a realm hangs in its own streets. */
export const GRAND = {
  green: ['....###....', '..#######..', '.#########.', '###########', '.#########.', '###########', '..#######..', '....#o#....', '.....o.....', '....ooo....', '...ooooo...'],
  blue: ['..#.#.#.#..', '..#######..', '...#####...', '...##.##...', '...##.##...', '...........', '.oo...oo...', 'o..o.o..o.o', '....o....o.', '.oo...oo...', 'o..o.o..o.o'],
  orange: ['.#..#.#..#.', '###.#.#.###', '.#.##.##.#.', '###.###.###', '.##.###.##.', '..#######..', '...ooooo...', '....###....', '...#####...', '..##.#.##..', '.##..#..##.'],
  gold: ['.....#.....', '.#...#...#.', '..#.....#..', '....###....', '...#####...', '##.#####.##', '...#####...', '....###....', '..#.....#..', '.#...#...#.', '.....#.....'],
  teal: ['....###....', '....#.#....', '....###....', '..#######..', '.....#.....', '.....#.....', '#....#....#', '##...#...##', '.##..#..##.', '..#######..', '....###....'],
  pink: ['....###....', '.##.###.##.', '####.#.####', '####ooo####', '.##ooooo##.', '...ooooo...', '.##ooooo##.', '####ooo####', '####.#.####', '.##.###.##.', '....###....'],
  red: ['.....#.....', '....##.....', '....###.#..', '..#.####...', '..#######..', '.####o####.', '.###ooo###.', '.###ooo###.', '..##ooo##..', '...#####...', '...........'],
  violet: ['.....#oo...', '.....#oo...', '..#.###.#..', '..#######..', '...#####...', '...##.##...', '...#####...', '...#####...', '...##.##...', '..###.###..', '..###.###..'],
  black: ['...###.....', '..#o###....', '####.###...', '.....####..', '....######.', '...########', '...######.#', '....####...', '.....##....', '....#.#....', '...##.##...'],
  silver: ['.....#.....', '...#.#.#...', '.#..###..#.', '..#..#..#..', '...#.#.#...', '###########', '...#.#.#...', '..#..#..#..', '.#..###..#.', '...#.#.#...', '.....#.....'],
  rust: ['###.....###', '####...####', '.###o.o###.', '..#.ooo.#..', '....ooo....', '...oo.oo...', '..oo...oo..', '.oo.....oo.', 'oo.......oo', 'o.........o', '...........'],
};
export const BROAD = 26, DEEP = 19;
const across = { pale: (x) => x >= BROAD / 2, fess: (x, y) => y >= 5 && y < 12, base: (x, y) => y >= 11, bend: (x, y) => Math.abs(x * 0.62 - y) < 4, chevron: (x, y) => { const d = y - 3 - Math.abs(x - BROAD / 2 + 0.5) * 0.55; return d > 0 && d < 5; }, quarter: (x, y) => (x >= BROAD / 2) !== (y >= 8) };

/** One pixel of the large one, hanging still. */
export function hanging(key, x, y) {
  const { field, by, ink } = ARMS[key], half = Math.abs(x - (BROAD - 1) / 2), foot = DEEP - 1 - Math.max(0, Math.round(4 - Math.abs(half - 7) * 0.9)) - (half < 3 ? 1 : 0);
  if (x < 0 || y < 0 || x >= BROAD || y > foot) return null;
  if (y === 0 || y === foot) return y ? EDGE : TRIM;
  if (x === 0 || x === BROAD - 1) return EDGE;
  const c = GRAND[key][y - 2]?.[x - ((BROAD - 11) >> 1)];
  return c === '#' ? ink[0] : c === 'o' ? ink[1] : field[Number(across[by](x, y))];
}

/** All of its frames, in every wind. It is tied to a pole at either side, so it does not stream: it fills, and ripples. */
export function paintHanging(scene, name, key) {
  const canvas = document.createElement('canvas'), h = DEEP + 3;
  Object.assign(canvas, { width: BROAD * FRAMES * BLOWS.length, height: h });
  const c = canvas.getContext('2d');
  [0.4, 0.8, 1.3, 1.9].forEach((much, s) => {
    for (let f = 0; f < FRAMES; f++) for (let x = 0; x < BROAD; x++) {
      const slack = Math.sin((x / (BROAD - 1)) * Math.PI), wave = Math.sin(x * 0.42 - (f * Math.PI) / 2), left = (s * FRAMES + f) * BROAD + x;
      for (let y = 0; y < DEEP; y++) {
        const color = hanging(key, x, y);
        if (!color) continue;
        const at = y + Math.round(slack * (0.8 + wave * much * (0.4 + (0.6 * y) / DEEP)));
        c.fillStyle = color;
        c.fillRect(left, Math.max(0, at), 1, 1);
        if (y && wave < -0.55 && s) { c.fillStyle = '#00000030'; c.fillRect(left, Math.max(0, at), 1, 1); } // the folds
      }
    }
  });
  scene.textures.addSpriteSheet(name, canvas, { frameWidth: BROAD, frameHeight: h });
}

/** How hard it blows, from hanging still to nearly level: how far the foot of the cloth is carried, how much it ripples, and how far it lifts. */
export const BLOWS = [[0, 0.5, 0], [2, 1, 0], [4.5, 1.3, 1], [8, 1.5, 4]];
export const LEE = 11, LUFF = 2;     // room in a picture for it to stream to the right, and to swing back

/** One pixel of it at frame `f` of a wind of `strength`. It hangs from a bar, so the foot goes furthest. */
export function flown(key, x, y, f, strength) {
  const [far, ripple, lift] = BLOWS[strength], at = Math.round((y * (TALL - 1)) / (TALL - 1 - lift)), down = at / (TALL - 1);
  return cloth(key, x - Math.round(far * down ** 1.4 + Math.sin(at * 0.55 - (f * Math.PI) / 2) * ripple * down), at);
}

/** All of its frames, in every wind: FRAMES of each. */
export function paintBanner(scene, name, key) {
  const canvas = document.createElement('canvas'), w = WIDE + LUFF + LEE;
  Object.assign(canvas, { width: w * FRAMES * BLOWS.length, height: TALL });
  const c = canvas.getContext('2d');
  BLOWS.forEach((_, s) => {
    for (let f = 0; f < FRAMES; f++) for (let y = 0; y < TALL; y++) for (let x = -LUFF; x < WIDE + LEE; x++) {
      const color = flown(key, x, y, f, s);
      if (!color) continue;
      c.fillStyle = color;
      c.fillRect((s * FRAMES + f) * w + x + LUFF, y, 1, 1);
    }
  });
  scene.textures.addSpriteSheet(name, canvas, { frameWidth: w, frameHeight: TALL });
}
