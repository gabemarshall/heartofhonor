// An open room, like the crowd round an arcade cabinet: two fight, and the rest stand and watch, in any numbers up to MOST.
// People come and go as they please, in the middle of a fight too. A fighter who leaves or steps down leaves a place open,
// and whoever steps in first has it.
//
// The server runs no duel. It keeps every button press of the current fight, so anyone arriving can be brought up to date.
import { MAX_INPUT, isInt, knightName, parse } from './room.js';
import { claim } from '../src/livery.js';
import { CHECK as TALK, hears } from '../src/online/chat.js';
import { KEPT } from '../src/online/halt.js';

export const MOST = 10; // there are eleven colours, so everyone gets their own
export const GRACE = { fight: KEPT, idle: 60000 }; // how long someone who has dropped out keeps their place. Phones sleep.

const inputs = (v) => Array.isArray(v) && v.length <= 8000 && v.every((x) => isInt(x, MAX_INPUT));
const match = (m) => isInt(m.m, 1e6);
const CHECK = {
  i: (m) => match(m) && isInt(m.s, 1e7) && inputs(m.v) && Number.isFinite(m.a),
  h: (m) => match(m) && isInt(m.k, 1e7) && isInt(m.h, 0xffffffff),
  p: (m) => Number.isFinite(m.c),
  q: (m) => Number.isFinite(m.c),
  have: match,
  again: match,
  up: () => true,   // step in
  down: () => true, // and out, to watch
  bye: () => true,
  ...TALK,
};

export class Ring {
  kind = 'duel';

  constructor(code, wounds, onEmpty = () => {}) {
    Object.assign(this, { code, wounds, onEmpty });
    this.members = [];         // { id, token, name, livery, sock, timer }
    this.nextId = 1;
    this.seats = [null, null]; // the fighters' ids: Red's place, then Blue's
    this.m = 0;                // counts fights, never reused
    this.live = false;         // both places are taken and a fight is on, or has just been won
    this.log = [[], []];
    this.again = [false, false];
    this.note = '';
  }

  get empty() { return this.members.length === 0; }
  member(id) { return this.members.find((x) => x.id === id); }
  seatOf(x) { return this.seats.indexOf(x.id); }

  send(x, msg) {
    if (!x?.sock) return;
    try { x.sock.send(typeof msg === 'string' ? msg : JSON.stringify(msg)); } catch { /* closing */ }
  }

  tellAll() {
    const { code, wounds, m, live, seats, again, note } = this;
    const people = this.members.map((x) => ({ id: x.id, name: x.name, livery: x.livery, on: !!x.sock }));
    this.members.forEach((x) => this.send(x, { t: 'ring', you: x.id, code, wounds, m, live, seats, again, note, people }));
  }

  /** Returns their number, or null when there is no more room. */
  join(sock, token, name, livery) {
    let x = this.members.find((y) => y.token === token);
    if (!x) {
      if (this.members.length >= MOST) return null;
      const watched = this.members.some((y) => this.seatOf(y) < 0);
      x = { id: this.nextId++, token, name: knightName(name, this.members.map((y) => y.name)), livery: claim(livery, this.members.map((y) => y.livery)) };
      this.members.push(x);
      if (!this.live && !watched) this.sit(x); // the first two are here to fight. With others waiting, nobody walks past them.
    }
    clearTimeout(x.timer);
    const old = x.sock;
    x.sock = sock;
    if (old) try { old.close(4000, 'replaced'); } catch { /* gone */ }
    this.begin();
    this.tellAll();
    if (this.live) this.catchUp(x);
    return x.id;
  }

  sit(x) {
    const seat = this.seats.indexOf(null);
    if (seat < 0 || this.seatOf(x) >= 0) return;
    this.seats[seat] = x.id;
    this.note = '';
  }

  /** Starts a fight if two are waiting for one. */
  begin() {
    if (this.live || this.seats.some((id) => !this.member(id)?.sock)) return;
    this.start();
  }

  start() {
    this.m++;
    this.live = true;
    this.log = [[], []];
    this.again = [false, false];
    this.note = '';
  }

  /** Everything pressed so far, by both. A fighter is also asked for whatever we have not had from them. */
  catchUp(x) {
    for (const s of [0, 1]) if (this.log[s].length) this.send(x, { t: 'i', m: this.m, seat: s, s: 0, v: this.log[s], a: 0 });
    const seat = this.seatOf(x);
    if (seat >= 0) this.send(x, { t: 'have', m: this.m, n: this.log[seat].length });
  }

  message(sock, data) {
    const x = this.members.find((y) => y.sock === sock);
    if (!x) return;
    const m = parse(x, sock, data, CHECK);
    if (!m) return;
    const seat = this.seatOf(x), rival = seat < 0 ? null : this.member(this.seats[1 - seat]);
    switch (m.t) {
      case 'bye': return this.leave(x);
      // Fighters time each other. Everyone else times the server.
      case 'p': return this.live && rival?.sock ? this.send(rival, data) : this.send(x, { t: 'q', c: m.c });
      case 'q': return this.send(rival, data);
      case 'up': if (!this.live) { this.sit(x); this.begin(); } return this.tellAll();
      case 'down': if (seat >= 0) { this.vacate(seat, `${x.name} steps down.`); this.tellAll(); } return;
      case 'say': case 'typing': {
        const out = hears(x, m);
        if (out) this.members.forEach((y) => y !== x && this.send(y, { ...out, from: x.id }));
        return;
      }
    }
    if (!this.live || m.m !== this.m) return;
    if (m.t === 'have') return this.catchUp(x);
    if (seat < 0) return;
    if (m.t === 'i') this.take(x, seat, m);
    if (m.t === 'h') this.send(rival, data);
    if (m.t === 'again') {
      this.again[seat] = true;
      if (this.again.every(Boolean)) this.start();
      this.tellAll();
    }
  }

  /** Store buttons, and pass them on to everybody else. */
  take(x, seat, m) {
    const log = this.log[seat];
    if (m.s > log.length) return this.send(x, { t: 'have', m: this.m, n: log.length });
    for (let i = log.length - m.s; i < m.v.length; i++) log.push(m.v[i]);
    const text = JSON.stringify({ t: 'i', m: this.m, seat, s: m.s, v: m.v, a: m.a });
    this.members.forEach((y) => y !== x && this.send(y, text));
  }

  vacate(seat, note) {
    this.seats[seat] = null;
    this.live = false;
    this.note = note;
  }

  closed(sock) {
    const x = this.members.find((y) => y.sock === sock);
    if (!x) return;
    x.sock = null;
    x.timer = setTimeout(() => this.leave(x), this.live && this.seatOf(x) >= 0 ? GRACE.fight : GRACE.idle);
    this.tellAll();
  }

  leave(x) {
    if (!this.members.includes(x)) return;
    clearTimeout(x.timer);
    const seat = this.seatOf(x);
    this.members = this.members.filter((y) => y !== x);
    if (x.sock) try { x.sock.close(1000, 'bye'); } catch { /* gone */ }
    if (seat >= 0) this.vacate(seat, `${x.name} has left.`);
    if (this.empty) this.onEmpty();
    else this.tellAll();
  }
}
