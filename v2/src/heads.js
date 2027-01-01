// Who is under each helmet. Everybody has their own hair and face, so that two knights who have lost their helmets are
// never twins, and whoever wears a colour is always the same person.
//
// The shapes are HEADS in scripts/draw_knights.py. The colours here are hair, the darker part of it, and skin.

const MARKS = [0xff00ff, 0xcc00cc, 0x00ff00]; // what those three are in heads.png

export const HEADS = {
  red: ['beard', 0xc8501c, 0x8c3410, 0xf9d0a8],       // ginger, and plenty of it
  blue: ['bald', 0x8a5a40, 0xc08a64, 0xf0b888],
  green: ['curls', 0x3c2c28, 0x5c443a, 0x9c6240],
  gold: ['long', 0xf0c858, 0xb88a30, 0xf7c89a],
  violet: ['tail', 0x4a3a52, 0x322640, 0xd8a070],
  black: ['crest', 0x3a3a48, 0x70707e, 0xecc8b0],
  silver: ['greybeard', 0xd4d8e0, 0x9298a8, 0xe8b494],
  orange: ['curls', 0xd8682c, 0x9c4018, 0xf7c89a],
  teal: ['short', 0x34282a, 0x34282a, 0x7c4c34],
  pink: ['tail', 0x2a2630, 0x16131c, 0xe2ae7e],
  king: ['greybeard', 0xf0ece0, 0xb8b0a8, 0xe8b494],
  master: ['greybeard', 0xc8c4bc, 0x8c867e, 0xdca27c],
  rust: ['long', 0x9a948c, 0x6c665e, 0xd09468],
};

/** Puts the head of whoever wears `key` on every frame of the headless sheet drawn on `c`: `at` is where each one goes and how it is held. Returns the colours still to be changed, as
 *  [from, to], for the dyeing that comes next. */
export function putHeads(c, image, { styles, size, across, at }, key) {
  const [style, ...colours] = HEADS[key], n = styles.indexOf(style);
  at.forEach(([x, y, held]) => {
    const k = held * styles.length + n;
    c.drawImage(image, k % across * size, Math.floor(k / across) * size, size, size, x, y, size, size);
  });
  return MARKS.map((from, i) => [from, colours[i]]);
}
