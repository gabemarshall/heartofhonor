// An open room, like the crowd round an arcade cabinet: two fight, and the rest stand and watch, in any numbers up to MOST.
// People come and go as they please, in the middle of a fight too. Anyone watching can put a coin down to be next: the winner
// stays on, the loser makes way. With nobody in line the same two can fight again, and a place left open is for whoever steps in first.
//
// The server runs no duel. It keeps every button press of the current fight, so anyone arriving can be brought up to date.
import { MAX_INPUT, isInt, knightName, parse } from './room.js';
import { claim } from '../src/livery.js';
import { pick } from '../src/weather.js';
import { pickArena } from '../src/realms/list.js';
import { CHECK as TALK, hears } from '../src/online/chat.js';
import { KEPT } from '../src/online/halt.js';

export const MOST = 10; // there are eleven colours, so everyone gets their own
export const GRACE = { fight: KEPT, idle: 60000 }; // how long someone who has dropped out keeps their place. Phones sleep.

export const TURN = {
  won: 5000,    // to enjoy a win before the next fighter comes on
  late: 1500,   // if they only put their coin down after that
  left: 2600,   // after a fighter has gone
  report: 4000, // one of them has said who won, the other has not
};

const inputs = (v) => Array.isArray(v) && v.length <= 8000 && v.every((x) => isInt(x, MAX_INPUT));
const match = (m) => isInt(m.m, 1e6);
const CHECK = {
  i: (m) => match(m) && isInt(m.s, 1e7) && inputs(m.v) && Number.isFinite(m.a),
  h: (m) => match(m) && isInt(m.k, 1e7) && isInt(m.h, 0xffffffff),
  p: (m) => Number.isFinite(m.c),
  q: (m) => Number.isFinite(m.c),
  have: match,
  again: match,
  up: () => true,   // put a coin down, or step straight in if there is a place
  pass: () => true, // take it back
  result: (m) => match(m) && isInt(m.w, 1),
  down: () => true, // and out, to watch
  bye: () => true,
  ...TALK,
};

export class Ring {
  kind = 'duel';

  constructor(code, wounds, onEmpty = () => {}, forecast = 'none', venue = 'village') {
    // `forecast` and `venue` are what they asked for, `weather` and `arena` what those turned out to be
    Object.assign(this, { code, wounds, onEmpty, forecast, venue, weather: pick(forecast), arena: pickArena(venue) });
    this.members = [];         // { id, token, name, livery, sock, timer }
    this.nextId = 1;
    this.seats = [null, null]; // the fighters' ids: Red's place, then Blue's
    this.m = 0;                // counts fights, never reused
    this.fresh = false;        // this fight began because somebody arrived, so they are to be seen walking in
    this.live = false;         // both places are taken and a fight is on, or has just been won
    this.log = [[], []];
    this.again = [false, false];
    this.note = '';
    this.line = [];            // ids of those with a coin down, first come first
    this.won = null;           // the winner's seat, once a fight is decided
    this.results = [null, null];
    this.streak = 0;           // fights won in a row by whoever won the last
  }

  /** Who is next: the first in line who is actually here. */
  get next() { return this.line.find((id) => this.member(id)?.sock) ?? null; }

  get empty() { return this.members.length === 0; }
  member(id) { return this.members.find((x) => x.id === id); }
  seatOf(x) { return this.seats.indexOf(x.id); }

  send(x, msg) {
    if (!x?.sock) return;
    try { x.sock.send(typeof msg === 'string' ? msg : JSON.stringify(msg)); } catch { /* closing */ }
  }

  tellAll() {
    const { code, wounds, forecast, weather, venue, arena, m, live, fresh, seats, again, note, line, next, won, streak } = this;
    const people = this.members.map((x) => ({ id: x.id, name: x.name, livery: x.livery, on: !!x.sock }));
    this.members.forEach((x) => this.send(x, { t: 'ring', you: x.id, code, wounds, forecast, weather, venue, arena, m, live, fresh, seats, again, note, line, next, won, streak, people }));
  }

  /** Returns their number, or null when there is no more room. */
  join(sock, token, name, livery) {
    let x = this.members.find((y) => y.token === token);
    if (!x) {
      if (this.members.length >= MOST) return null;
      x = { id: this.nextId++, token, name: knightName(name, this.members.map((y) => y.name)), livery: claim(livery, this.members.map((y) => y.livery)) };
      this.members.push(x);
    }
    clearTimeout(x.timer);
    const old = x.sock;
    x.sock = sock;
    if (old) try { old.close(4000, 'replaced'); } catch { /* gone */ }
    // Whoever comes in is here to fight, if there is a place. Nobody walks past those already waiting for one, but some would rather watch (`aside`).
    if (!this.live && !x.aside && !this.members.some((y) => y !== x && y.sock && !y.aside && this.seatOf(y) < 0)) this.sit(x);
    this.begin(true);
    if (!this.live || this.won !== null) this.soon(TURN.late); // the one they were waiting for may be back
    this.tellAll();
    if (this.live) this.catchUp(x);
    return x.id;
  }

  sit(x) {
    const seat = this.seats.indexOf(null);
    if (seat < 0 || this.seatOf(x) >= 0) return;
    this.seats[seat] = x.id;
    this.line = this.line.filter((id) => id !== x.id);
    this.note = '';
  }

  /** Starts a fight if two are waiting for one. */
  begin(fresh = false) {
    if (this.live || this.seats.some((id) => !this.member(id)?.sock)) return;
    this.start();
    this.fresh = fresh;
  }

  start() {
    if (this.m) Object.assign(this, { weather: pick(this.forecast), arena: pickArena(this.venue) }); // the first fight has what they practised in
    this.m++;
    this.fresh = false;
    this.live = true;
    this.log = [[], []];
    this.again = [false, false];
    this.results = [null, null];
    this.won = null;
    this.note = '';
    this.hush();
  }

  // ---- taking turns ----

  /** In `ms`, bring on whoever is next, if anyone is. */
  soon(ms) {
    if (!this.next || this.timer) return;
    this.timer = setTimeout(() => { this.timer = null; this.turn(); }, ms);
  }
  hush() { clearTimeout(this.timer); this.timer = null; }

  turn() {
    if (!this.next) return;
    if (this.live && this.won !== null) this.seats[1 - this.won] = null; // the loser makes way
    else if (this.live) return;
    this.live = false;
    while (this.next && this.seats.includes(null)) this.sit(this.member(this.next));
    this.begin();
    this.tellAll();
  }

  decide(w) {
    if (this.won !== null) return;
    this.won = w;
    const id = this.seats[w];
    this.streak = id === this.champion ? this.streak + 1 : 1;
    this.champion = id;
    this.soon(TURN.won);
    this.tellAll();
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
      case 'up':
        x.aside = false;
        if (seat < 0 && !this.line.includes(x.id)) {
          if (!this.live && !this.next && this.seats.includes(null)) { this.sit(x); this.begin(true); }
          else {
            this.line.push(x.id);
            if (this.won !== null) this.soon(TURN.late);
          }
        }
        return this.tellAll();
      case 'pass': this.line = this.line.filter((id) => id !== x.id); return this.tellAll();
      case 'down': if (seat >= 0) { x.aside = true; this.vacate(seat, `${x.name} steps down.`); this.tellAll(); } return;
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
      if (this.next) return; // they have had their turn
      this.again[seat] = true;
      if (this.again.every(Boolean)) this.start();
      this.tellAll();
    }
    if (m.t === 'result') {
      this.results[seat] = m.w;
      const [a, b] = this.results, { m: fight } = this;
      if (a !== null && a === b) this.decide(m.w);
      else setTimeout(() => { if (this.live && this.m === fight) this.decide(m.w); }, TURN.report);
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

  /** With no fight on, a place is only for somebody who is here. */
  air() { if (!this.live) this.seats = this.seats.map((id) => (this.member(id)?.sock ? id : null)); }

  vacate(seat, note) {
    this.seats[seat] = null;
    this.live = false;
    this.air();
    this.won = null;
    this.note = note;
    this.hush();
    this.soon(TURN.left);
  }

  closed(sock) {
    const x = this.members.find((y) => y.sock === sock);
    if (!x) return;
    x.sock = null;
    x.timer = setTimeout(() => this.leave(x), this.live && this.seatOf(x) >= 0 ? GRACE.fight : GRACE.idle);
    this.air();
    this.tellAll();
  }

  leave(x) {
    if (!this.members.includes(x)) return;
    clearTimeout(x.timer);
    const seat = this.seatOf(x);
    this.members = this.members.filter((y) => y !== x);
    this.line = this.line.filter((id) => id !== x.id);
    if (x.sock) try { x.sock.close(1000, 'bye'); } catch { /* gone */ }
    if (seat >= 0) this.vacate(seat, `${x.name} has left.`);
    if (this.empty) { this.hush(); this.note = ''; this.build = undefined; this.onEmpty(); } // the door stays open for a while, for whichever version of the game comes back
    else this.tellAll();
  }
}
