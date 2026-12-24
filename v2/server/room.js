// One room: two seats and a relay. It never runs the duel; both players do.
// Used by the Cloudflare Worker and by the local Node server.

import { claim } from '../src/livery.js';
import { CHECK as TALK, hears } from '../src/online/chat.js';

const GRACE = 15000;      // how long a dropped player can take to come back
const LOBBY_GRACE = 60000; // longer before the fight: phones drop the page while a link is being sent
const MAX_BYTES = 40000;
export const MAX_INPUT = 2047; // as in src/online/rollback.js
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

export const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels, no accidental words
export const newCode = () => {
  const n = crypto.getRandomValues(new Uint32Array(4));
  return [...n].map((x) => LETTERS[x % LETTERS.length]).join('');
};
export const isCode = (s) => typeof s === 'string' && s.length === 4 && [...s].every((c) => LETTERS.includes(c));

export const isInt = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
const CHECK = {
  i: (m) => isInt(m.m, 1e6) && isInt(m.s, 1e7) && Array.isArray(m.v) && m.v.length <= 8000 && m.v.every((x) => isInt(x, MAX_INPUT)) && Number.isFinite(m.a),
  h: (m) => isInt(m.m, 1e6) && isInt(m.k, 1e7) && isInt(m.h, 0xffffffff),
  p: (m) => Number.isFinite(m.c),
  q: (m) => Number.isFinite(m.c),
  have: (m) => isInt(m.m, 1e6) && isInt(m.n, 1e7),
  again: () => true,
  bye: () => true,
  ...TALK,
};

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

export class Room {
  kind = 'duel';

  constructor(code, wounds, onEmpty = () => {}) {
    Object.assign(this, { code, wounds, onEmpty });
    this.seats = [null, null];
    this.match = 0;
    this.again = [false, false];
  }

  send(seat, msg) {
    const s = this.seats[seat];
    if (!s?.sock) return;
    try { s.sock.send(typeof msg === 'string' ? msg : JSON.stringify(msg)); } catch { /* closing */ }
  }

  get empty() { return this.seats.every((s) => !s); }

  // Returns the seat number, or null when the room is full.
  join(sock, token, name, livery) {
    let seat = this.seats.findIndex((s) => s && s.token === token);
    const back = seat >= 0;
    if (!back) {
      seat = this.seats.findIndex((s) => !s);
      if (seat < 0 || this.match > 0) return null;
      const other = this.seats[1 - seat];
      this.seats[seat] = { token, name: knightName(name, other ? [other.name] : []), livery: claim(livery, other ? [other.livery] : []) };
    }
    const s = this.seats[seat];
    clearTimeout(s.timer);
    const old = s.sock;
    s.sock = sock;
    if (old) try { old.close(4000, 'replaced'); } catch { /* gone */ }
    this.send(seat, { t: 'seat', seat, code: this.code, wounds: this.wounds, match: this.match });
    if (back && this.match) {
      this.send(1 - seat, { t: 'back' });
      this.send(seat, { t: this.seats[1 - seat]?.sock ? 'back' : 'gone' });
    } else if (this.match === 0 && this.seats.every((x) => x?.sock)) this.start();
    return seat;
  }

  start() {
    this.match++;
    this.again = [false, false];
    const who = this.seats.map(({ name, livery }) => ({ name, livery }));
    for (const seat of [0, 1]) this.send(seat, { t: 'start', m: this.match, who });
  }

  message(sock, data) {
    const seat = this.seats.findIndex((s) => s?.sock === sock);
    if (seat < 0) return;
    const m = parse(this.seats[seat], sock, data, CHECK);
    if (!m) return;
    if (m.t === 'bye') return this.leave(seat);
    if (m.t in TALK) {
      const out = this.match > 0 && hears(this.seats[seat], m);
      if (out) this.send(1 - seat, { ...out, from: seat });
      return;
    }
    if (m.t === 'again') {
      this.again[seat] = true;
      if (this.again.every(Boolean)) this.start();
      else this.send(1 - seat, { t: 'again' });
      return;
    }
    this.send(1 - seat, data);
  }

  closed(sock) {
    const seat = this.seats.findIndex((s) => s?.sock === sock);
    if (seat < 0) return;
    const s = this.seats[seat];
    s.sock = null;
    if (this.match) this.send(1 - seat, { t: 'gone' });
    s.timer = setTimeout(() => this.leave(seat), this.match ? GRACE : LOBBY_GRACE);
  }

  leave(seat) {
    const s = this.seats[seat];
    if (!s) return;
    clearTimeout(s.timer);
    this.seats[seat] = null;
    if (s.sock) try { s.sock.close(1000, 'bye'); } catch { /* gone */ }
    if (this.match) this.send(1 - seat, { t: 'left' });
    if (this.seats.every((x) => !x)) this.onEmpty();
  }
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
