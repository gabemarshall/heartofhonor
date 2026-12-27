// The arms of each realm, as its people carry them on a banner. No Phaser in here but for the painting, which wants a canvas.

/** field: the cloth, and what crosses it (`by` how), then the charge in one colour (#) and another (o). */
export const ARMS = {
  green: { field: ['#2c6a3a', '#1f4d2c'], by: 'pale', ink: ['#d8ffb0', '#c08a48'], charge: [ // Elderwood: the hall that is a tree
    '....###....', '..#######..', '.#########.', '###########', '.#########.', '###########', '..#######..', '....#o#....', '.....o.....', '....ooo....', '...ooooo...'] },
  blue: { field: ['#2c4fa8', '#23407c'], by: 'fess', ink: ['#f2f6ff', '#9fc0ff'], charge: [ // Lakemere: a castle on the water
    '..#.#.#.#..', '..#######..', '...#####...', '...##.##...', '...##.##...', '...........', '.oo...oo...', 'o..o.o..o.o', '....o....o.', '.oo...oo...', 'o..o.o..o.o'] },
  orange: { field: ['#c8541c', '#8f3a1c'], by: 'chevron', ink: ['#ffd878', '#fff6dc'], charge: [ // Harrowfield: a sheaf of wheat
    '.#..#.#..#.', '###.#.#.###', '.#.##.##.#.', '###.###.###', '.##.###.##.', '..#######..', '...ooooo...', '....###....', '...#####...', '..##.#.##..', '.##..#..##.'] },
  gold: { field: ['#e0a02c', '#f4cc68'], by: 'quarter', ink: ['#7a2430', '#fff3c0'], charge: [ // Sunreach: the sun
    '.....#.....', '.#...#...#.', '..#.....#..', '....###....', '...#####...', '##.#####.##', '...#####...', '....###....', '..#.....#..', '.#...#...#.', '.....#.....'] },
  teal: { field: ['#148a80', '#0c5a58'], by: 'base', ink: ['#f0fffa', '#a0f5ea'], charge: [ // Tidewatch: an anchor
    '....###....', '....#.#....', '....###....', '..#######..', '.....#.....', '.....#.....', '#....#....#', '##...#...##', '.##..#..##.', '..#######..', '....###....'] },
  pink: { field: ['#fff0f6', '#f8c4dc'], by: 'bend', ink: ['#d0387c', '#ffd060'], charge: [ // Rosecliff: a rose
    '....###....', '.##.###.##.', '####.#.####', '####ooo####', '.##ooooo##.', '...ooooo...', '.##ooooo##.', '####ooo####', '####.#.####', '.##.###.##.', '....###....'] },
  red: { field: ['#7a1a1e', '#3a1218'], by: 'base', ink: ['#ff7a2c', '#ffe08a'], charge: [ // Cinderfell: fire
    '.....#.....', '....##.....', '....###.#..', '..#.####...', '..#######..', '.####o####.', '.###ooo###.', '.###ooo###.', '..##ooo##..', '...#####...', '...........'] },
  violet: { field: ['#5a2f96', '#7a48c0'], by: 'pale', ink: ['#ffe08a', '#e8d4ff'], charge: [ // Highcrown: the high tower, with its flag out
    '.....#oo...', '.....#oo...', '..#.###.#..', '..#######..', '...#####...', '...##.##...', '...#####...', '...#####...', '...##.##...', '..###.###..', '..###.###..'] },
  black: { field: ['#b9bdcc', '#8c90a4'], by: 'pale', ink: ['#17171f', '#ff5a4a'], charge: [ // Gravenmoor: a raven
    '...###.....', '..#o###....', '####.###...', '.....####..', '....######.', '...########', '...######.#', '....####...', '.....##....', '....#.#....', '...##.##...'] },
  silver: { field: ['#e8eefa', '#a8c4e8'], by: 'fess', ink: ['#2a4a80', '#2a4a80'], charge: [ // Frostmark: a snowflake
    '.....#.....', '...#.#.#...', '.#..###..#.', '..#..#..#..', '...#.#.#...', '###########', '...#.#.#...', '..#..#..#..', '.#..###..#.', '...#.#.#...', '.....#.....'] },
  rust: { field: ['#5a3a30', '#8a5a40'], by: 'chevron', ink: ['#dfe4ec', '#ffd8a0'], charge: [ // Ironpass: two hammers
    '###.....###', '####...####', '.###o.o###.', '..#.ooo.#..', '....ooo....', '...oo.oo...', '..oo...oo..', '.oo.....oo.', 'oo.......oo', 'o.........o', '...........'] },
};
export const WIDE = 26, TALL = 19, FRAMES = 4;
const TRIM = '#e8c468', EDGE = '#1c1420';

/** Whether (x, y) of the cloth is in its second colour. */
const crosses = { pale: (x) => x >= WIDE / 2, fess: (x, y) => y >= 5 && y < 12, base: (x, y) => y >= 11, bend: (x, y) => Math.abs(x * 0.62 - y) < 4, chevron: (x, y) => { const d = y - 3 - Math.abs(x - WIDE / 2 + 0.5) * 0.55; return d > 0 && d < 5; }, quarter: (x, y) => (x >= WIDE / 2) !== (y >= 8) };

/** One pixel of it, hanging still: a colour, or null past its edge. The foot of it is cut in two tails. */
export function cloth(key, x, y) {
  const { field, by, ink, charge } = ARMS[key], half = Math.abs(x - (WIDE - 1) / 2), foot = TALL - 1 - Math.max(0, Math.round(4 - Math.abs(half - 7) * 0.9)) - (half < 3 ? 1 : 0);
  if (x < 0 || y < 0 || x >= WIDE || y > foot) return null;
  if (y === 0 || y === foot) return y ? EDGE : TRIM;
  if (x === 0 || x === WIDE - 1) return EDGE;
  const c = charge[y - 2]?.[x - ((WIDE - 11) >> 1)];
  return c === '#' ? ink[0] : c === 'o' ? ink[1] : field[Number(crosses[by](x, y))];
}

/** All of its frames, in the wind. */
export function paintBanner(scene, name, key) {
  const canvas = document.createElement('canvas'), high = TALL + 3;
  Object.assign(canvas, { width: WIDE * FRAMES, height: high });
  const c = canvas.getContext('2d');
  for (let f = 0; f < FRAMES; f++) for (let x = 0; x < WIDE; x++) {
    const slack = Math.sin((x / (WIDE - 1)) * Math.PI), wave = Math.sin(x * 0.42 - f * Math.PI / 2), drop = Math.round(slack * (0.8 + wave * 0.9)); // it is held at both ends
    for (let y = 0; y < TALL; y++) {
      const color = cloth(key, x, y);
      if (!color) continue;
      c.fillStyle = color;
      c.fillRect(f * WIDE + x, y + drop, 1, 1);
      if (wave < -0.55 && y) { c.fillStyle = '#00000030'; c.fillRect(f * WIDE + x, y + drop, 1, 1); } // the folds
    }
  }
  scene.textures.addSpriteSheet(name, canvas, { frameWidth: WIDE, frameHeight: high });
}
