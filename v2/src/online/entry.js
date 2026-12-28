// What can be put in the box for a room's code: the code, a lasting room's name, or a link with either in it, however much was copied along with it. A game opened
// from a phone's Home Screen has no address bar, so whatever can be said on the address can be said here as well.
const CODE = /^[A-Z]{4}$/;
export const HALL = /^[a-z0-9]+(-[a-z0-9]+)*-[a-z]{4}$/; // as in server/hall.js

/** A code or a lasting room's name as the server knows it, or null. */
export function roomIn(text) {
  const t = String(text ?? '').trim();
  return HALL.test(t.toLowerCase()) ? t.toLowerCase() : CODE.test(t.toUpperCase()) ? t.toUpperCase() : null;
}

/** { room, word }: the room it names, and a word for secret.js, each if there is one. `known(word)` says whether a word is one. */
export function reads(text, known = () => false) {
  const t = String(text ?? '').trim(), on = (key) => t.match(new RegExp(`[?&]${key}=([A-Za-z0-9-]+)`))?.[1];
  const said = on('yard') ?? (known(t) ? t : null);
  return { room: roomIn(on('room') ?? t), word: said && known(said) ? said : null };
}
