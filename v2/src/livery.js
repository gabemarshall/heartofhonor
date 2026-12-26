// The knights' colours. There is one drawing of a knight; the others are the
// red one with five colours changed: plume (two shades), eyes, tunic and cross.
//
// The match is exact, so the art must not carry a colour profile.
//
// To add a knight, add a line at the end, and one to HEADS in heads.js for who is under the helmet. `tint` colours their name and score.
// The server uses this list too, to keep two people out of the same colours.

import { putHeads } from './heads.js';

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

const rgb = (hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Makes `green_dyed`, `green_moves_dyed` and so on: every livery, facing right. */
export function dyeKnights(scene) {
  dye(scene, 'red', LIVERIES, 32, 32);
  dye(scene, 'red_moves', LIVERIES, 64, 44);
}

const KEEP = 4; // big sheets, so only the last few colours fought in are kept
const bare = [];

/** The sheet for a livery with its helmet knocked off, facing right. Made when a fighter puts it on, not in the middle of a fight. */
export function bareheaded(scene, livery) {
  const { key } = LIVERIES[livery], name = `${key}_moves_bare_dyed`;
  if (bare.includes(name)) bare.splice(bare.indexOf(name), 1);
  else dye(scene, 'red_moves_bare', [LIVERIES[livery]], 64, 44);
  bare.push(name);
  if (bare.length > KEEP) scene.textures.remove(bare.shift());
  return name;
}

function dye(scene, sheet, liveries, frameWidth, frameHeight) {
  const image = scene.textures.get(sheet).getSourceImage();
  for (const { key, dye } of liveries) {
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const c = canvas.getContext('2d', { willReadFrequently: true });
    c.drawImage(image, 0, 0);
    const heads = sheet === 'red_moves_bare' ? putHeads(c, scene.textures.get('heads').getSourceImage(), scene.cache.json.get('moves').heads, key, frameWidth, frameHeight) : [];
    const pixels = c.getImageData(0, 0, canvas.width, canvas.height);
    const to = new Map([...RED.map((hex, i) => [parseInt(hex, 16), rgb(dye[i])]), ...heads.map(([from, n]) => [from, [n >> 16, (n >> 8) & 255, n & 255]])]);
    const d = pixels.data;
    for (let i = 0; i < d.length; i += 4) {
      const next = d[i + 3] === 255 && to.get((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
      if (next) [d[i], d[i + 1], d[i + 2]] = next;
    }
    c.putImageData(pixels, 0, 0);
    scene.textures.addSpriteSheet(`${sheet.replace('red', key)}_dyed`, canvas, { frameWidth, frameHeight });
  }
}

/** Which sheets to use for a livery on a side, and whether they need turning round.
 *  Red on the left and Blue on the right are the original art, untouched. */
export function outfit(livery, side) {
  const { key } = LIVERIES[livery];
  if (livery === side) return { walk: key, moves: `${key}_moves`, flip: false };
  return { walk: `${key}_dyed`, moves: `${key}_moves_dyed`, flip: side === 1 };
}

/** The livery someone gets: the one they want if it is free, or else the first that is. */
export function claim(want, taken) {
  if (LIVERIES[want] && !taken.includes(want)) return want;
  return LIVERIES.findIndex((_, i) => !taken.includes(i));
}
