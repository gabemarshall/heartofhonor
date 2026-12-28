// The knights' colours. There is one drawing of a knight; the others are the
// red one with five colours changed: plume (two shades), eyes, tunic and cross.
//
// The match is exact, so the art must not carry a colour profile.
//
// To add a knight, add a line at the end, and one to HEADS in heads.js for who is under the helmet. `tint` colours their name and score.
// The server uses this list too, to keep two people out of the same colours.

import { putHeads } from './heads.js';
import { copy, cut } from './sheets.js';

const RED = ['e84e48', 'ea6b67', 'a5f788', 'f1fcb4', 'e63830'];

export const LIVERIES = [
  { key: 'red', name: 'Red', tint: 0xff5050, dye: RED },
  { key: 'blue', name: 'Blue', tint: 0x6f9bff, dye: ['5f87fa', 'b3c6fc', 'b2c5fc', '3b6dfa', 'ffffff'] },
  { key: 'green', name: 'Green', tint: 0x62d26f, dye: ['3fae55', '8fe39a', 'd8ffb0', '2c7d43', 'f3efc6'] },
  { key: 'gold', name: 'Gold', tint: 0xffcf4a, dye: ['f0a92a', 'ffe08a', 'fff3c0', 'e9b52c', '3a1c12'] },
  { key: 'violet', name: 'Violet', tint: 0xc08bff, dye: ['b978ff', 'dcbcff', 'f0e0ff', '9a4ff0', 'ffe08a'] },
  { key: 'black', name: 'Black', tint: 0x9a9fb2, dye: ['4a4a58', '7c7c8c', 'ff5a4a', '14141a', 'b9bdcc'] },
  { key: 'silver', name: 'Silver', tint: 0xe4eaf8, dye: ['f4f7ff', 'c3cbdc', '9fd8ff', 'b9c3d6', '232a44'] },
  { key: 'orange', name: 'Orange', tint: 0xff8c3a, dye: ['ff8a3c', 'ffc08a', 'fff0c0', 'f0681e', 'fff0d0'] },
  { key: 'teal', name: 'Teal', tint: 0x3fe0d0, dye: ['2fd6c4', 'a0f5ea', 'e0fffa', '17a99c', '06282e'] },
  { key: 'pink', name: 'Pink', tint: 0xff93cc, dye: ['ff9ad0', 'ffd0ea', 'fff0fa', 'f06cb0', 'ffffff'] },
  { key: 'rust', name: 'Rust', tint: 0xc98a5a, dye: ['a85c34', 'd79a6a', 'ffd8a0', '7d4022', 'f0c48a'] },
];

/** The last one, whom nobody may choose to be. `more`: his armour is gold where theirs is steel. No plume: see regalia.js. */
export const KING = LIVERIES.length;
const EVERYONE = [...LIVERIES, { key: 'king', name: 'The King', tint: 0xffd84a, dye: [null, null, 'ff5a3c', 'ffc62e', 'c81e38'], more: { 262626: 'b87a1c', 434343: 'e8a82a', 535353: 'ffe070', '6d5529': 'ffe9a0', '311f08': '8a5410' } },
  // An old man in padded cloth, with no helmet: his own is on the dummy.
  { key: 'master', name: 'The Old Master', tint: 0xd8c8a8, dye: ['8a7a64', 'a89878', 'd8c8a8', '7a6a52', '5a3a2a'], more: { 262626: '2c241e', 434343: '4a3c30', 535353: '66543f' } }];
export const MASTER = KING + 1; // who gives lessons: see lesson.js
export const wearer = (i) => EVERYONE[i];

const rgb = (hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));

const PACKED = { red_moves: 'moves', red_moves_bare: 'bare' }; // what moves.json calls them
const SPARE = 3;            // big sheets kept after nobody is wearing them, in case they come back
const images = {};          // drawings only ever copied from
const made = [];            // the big sheets dyed so far, longest unused first
let worn = new Set();       // ...and those in use

/** Finds the frames in the packed drawings, and takes those that are never shown as they are out of the graphics card's memory.
 *  Call once, when everything has loaded. */
export function unpack(scene) {
  const data = scene.cache.json.get('moves'), { moves, stains } = data.sheets;
  cut(scene.textures.get('red_moves'), moves, data);
  cut(scene.textures.get('blue_moves'), moves, data, { mirror: true });
  cut(scene.textures.get('stains'), stains, data);
  for (const key of ['red_moves_bare', 'heads']) {
    images[key] = scene.textures.get(key).getSourceImage();
    scene.textures.remove(key);
  }
}

const drawing = (scene, key) => images[key] ?? scene.textures.get(key).getSourceImage();

/** Everyone is about to change clothes. Follow it with `clothe` for each of them, and then `tidy`. */
export function undress() { worn = new Set(); }

/** What a fighter wears: what `outfit` says, and the same with no helmet, made if they are not there yet.
 *  Dyeing every move takes a moment, so only the colours somebody is fighting in are ever made. */
export function clothe(scene, livery, side) {
  const o = outfit(livery, side);
  if (o.moves.endsWith('_dyed')) {
    dyed(scene, 'red', livery);
    dyed(scene, 'red_moves', livery);
  }
  o.bare = dyed(scene, 'red_moves_bare', livery);
  return o;
}

/** What an onlooker wears. They only ever use a few `frames` of the moves, so theirs is a small sheet of just those, quick to make in the
 *  middle of a fight, when somebody walks up to watch. */
export function plainclothes(scene, livery, frames) {
  const name = `${EVERYONE[livery].key}_watching`, { width: w, height: h } = scene.cache.json.get('moves');
  if (!scene.textures.exists(name)) {
    const canvas = document.createElement('canvas');
    canvas.width = w * frames.length;
    canvas.height = h;
    const c = canvas.getContext('2d', { willReadFrequently: true });
    frames.forEach((frame, i) => copy(c, scene.textures.getFrame('red_moves', frame), i * w, 0));
    dye(c, livery);
    scene.textures.addSpriteSheet(name, canvas, { frameWidth: w, frameHeight: h });
  }
  return { moves: name, walk: dyed(scene, 'red', livery) };
}

/** Lets go of what nobody has worn for a while. */
export function tidy(scene) {
  const idle = made.filter((name) => !worn.has(name));
  for (const name of idle.slice(0, Math.max(0, idle.length - SPARE))) {
    made.splice(made.indexOf(name), 1);
    scene.textures.remove(name);
  }
}

/** The name of a sheet in somebody's colours, facing right. */
function dyed(scene, sheet, livery) {
  const { key } = EVERYONE[livery], name = `${sheet.replace('red', key)}_dyed`, data = scene.cache.json.get('moves');
  if (!scene.textures.exists(name)) {
    const image = drawing(scene, sheet), canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const c = canvas.getContext('2d', { willReadFrequently: true });
    c.drawImage(image, 0, 0);
    const heads = sheet === 'red_moves_bare' ? putHeads(c, drawing(scene, 'heads'), data.heads, key) : [];
    dye(c, livery, heads);
    if (PACKED[sheet]) cut(scene.textures.create(name, canvas), data.sheets[PACKED[sheet]], data);
    else scene.textures.addSpriteSheet(name, canvas, { frameWidth: 32, frameHeight: 32 });
  }
  if (sheet !== 'red') {
    if (made.includes(name)) made.splice(made.indexOf(name), 1);
    made.push(name);
    worn.add(name);
  }
  return name;
}

/** A small picture of a knight, for choosing one: part of a frame of the moves, on `canvas`. */
export function portrait(scene, canvas, livery, frame, x, y) {
  const c = canvas.getContext('2d', { willReadFrequently: true });
  copy(c, scene.textures.getFrame('red_moves', frame), -x, -y);
  dye(c, livery);
  return canvas;
}

/** Changes the red knight's colours for a livery's, and any `more`, given as [from, to]. */
function dye(c, livery, more = []) {
  const pixels = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
  const { dye: colours, more: extra = {} } = EVERYONE[livery];
  const to = new Map([...RED.map((hex, i) => [parseInt(hex, 16), colours[i] ? rgb(colours[i]) : [0, 0, 0, 0]]), ...Object.entries(extra).map(([from, hex]) => [parseInt(from, 16), rgb(hex)]), ...more.map(([from, n]) => [from, [n >> 16, (n >> 8) & 255, n & 255]])]);
  const d = pixels.data;
  for (let i = 0; i < d.length; i += 4) {
    const next = d[i + 3] === 255 && to.get((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
    if (next) { [d[i], d[i + 1], d[i + 2]] = next; if (next.length > 3) d[i + 3] = 0; }
  }
  c.putImageData(pixels, 0, 0);
}

/** Which sheets to use for a livery on a side, and whether they need turning round.
 *  Red on the left and Blue on the right are the original art, untouched. */
export function outfit(livery, side) {
  const { key } = EVERYONE[livery];
  if (livery === side) return { walk: key, moves: `${key}_moves`, flip: false };
  return { walk: `${key}_dyed`, moves: `${key}_moves_dyed`, flip: side === 1 };
}

/** The livery someone gets: the one they want if it is free, or else the first that is. */
export function claim(want, taken) {
  if (LIVERIES[want] && !taken.includes(want)) return want;
  return LIVERIES.findIndex((_, i) => !taken.includes(i));
}
