// What every room needs: names, codes, checking messages, and the door. The rooms themselves are ring.js and cup.js.
// Used by the Cloudflare Worker and by the local Node server. Neither runs the duel; the players do.

const MAX_BYTES = 40000;
export const MAX_INPUT = 4095; // as in src/online/rollback.js
const NAME = 10; // letters after the Sir; the lobby's box allows as many
const RATE = 240, BURST = 480; // messages a second

/** Everyone here is a knight. `taken` keeps two from sharing a name. */
export function knightName(typed, taken = []) {
  const plain = String(typed ?? '').replace(/[^A-Za-z0-9 ]/g, '').replace(/ +/g, ' ').trim().replace(/^sir( |$)/i, '').trim().slice(0, NAME).trim() || 'Nobody';
  const used = taken.map((x) => x.toLowerCase());
  let name = `Sir ${plain}`;
  for (let n = 2; used.includes(name.toLowerCase()); n++) name = `Sir ${plain.slice(0, NAME - 2).trim()} ${n}`;
  return name;
}

export const KEEP = 12 * 3600e3; // ms an open room is kept once everybody has gone, so that they can come back with the same code: an evening, and then some

export const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels, no accidental words
export const newCode = () => {
  const n = crypto.getRandomValues(new Uint32Array(4));
  return [...n].map((x) => LETTERS[x % LETTERS.length]).join('');
};
export const isCode = (s) => typeof s === 'string' && s.length === 4 && [...s].every((c) => LETTERS.includes(c));

export const isInt = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;

// Rate limit and parse one message. Closes the socket and returns null if it is bad.
export function parse(who, sock, data, check) {
  const now = Date.now();
  who.tokens = Math.min(BURST, (who.tokens ?? BURST) + ((now - (who.at ?? now)) * RATE) / 1000);
  who.at = now;
  if (--who.tokens < 0 || typeof data !== 'string' || data.length > MAX_BYTES) { sock.close(4008, 'too much'); return null; }
  let m;
  try { m = JSON.parse(data); } catch { m = null; }
  if (!m || !Object.hasOwn(check, m.t) || !check[m.t](m)) { sock.close(4007, 'bad message'); return null; }
  return m;
}

/** Lets a connection into a room, or closes it with the reason. True if it got in. */
export function admit(room, sock, query) {
  const token = query.get('k') ?? '', build = (query.get('b') ?? '').slice(0, 40);
  if (!room || token.length < 16 || token.length > 64) sock.close(4004, 'no such room');
  else if ((room.build ??= build) !== build) sock.close(4005, 'different version of the game');
  else if (room.join(sock, token, query.get('n'), Number(query.get('c') ?? -1)) === null) sock.close(4003, 'room is full');
  else return true;
  return false;
}
