// A tournament for up to four. One fight at a time; everyone else watches.
//
// Game 0, 1  first round       A v B, C v D
// Game 2     winners' final    winner 0 v winner 1
// Game 3     losers' bracket   loser 0 v loser 1
// Game 4     last chance       loser 2 v winner 3
// Game 5     championship      winner 2 v winner 4
//
// The server keeps every button press of the current fight, so a watcher or a
// dropped player can be brought up to date at any moment.
import { MAX_INPUT, isInt, knightName, parse } from './room.js';
import { LIVERIES, claim } from '../src/livery.js';
import { pick } from '../src/weather.js';
import { pickArena } from '../src/realms/list.js';
import { CHECK as TALK, hears } from '../src/online/chat.js';

const PLACES = 4;
const wearing = (key) => LIVERIES.findIndex((l) => l.key === key);
const BOTS = [{ name: 'Sir Rust', livery: wearing('rust') }, { name: 'Sir Tin', livery: wearing('silver') }]; // what they wear if nobody else is
export const TIMES = {
  auto: 30000,      // a fight starts by itself once both are connected
  absentReady: 60000, // away when their fight is called
  absentFight: 20000, // away in the middle of it
  report: 5000,     // one side reported the result, the other did not
  lobby: 60000,     // away before the tournament starts
  empty: 120000,    // nobody connected at all
};

const inputs = (v) => Array.isArray(v) && v.length <= 8000 && v.every((x) => isInt(x, MAX_INPUT));
const match = (m) => isInt(m.m, 1e6);
const CHECK = {
  i: (m) => match(m) && isInt(m.s, 1e7) && inputs(m.v) && Number.isFinite(m.a) && (m.w === undefined || (inputs(m.w) && m.w.length === m.v.length)),
  h: (m) => match(m) && isInt(m.k, 1e7) && isInt(m.h, 0xffffffff),
  p: (m) => Number.isFinite(m.c),
  have: match,
  pick: (m) => isInt(m.c, LIVERIES.length - 1),
  lock: (m) => typeof m.on === 'boolean',
  start: () => true,
  ready: match,
  result: (m) => match(m) && isInt(m.w, 1),
  desync: match,
  again: () => true,
  bye: () => true,
  ...TALK,
};

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export class Cup {
  kind = 'cup';

  constructor(code, wounds, onEmpty = () => {}, forecast = 'none', venue = 'village') {
    // `forecast` and `venue` are what they asked for, `weather` and `arena` what those turned out to be
    Object.assign(this, { code, wounds, onEmpty, forecast, venue, weather: pick(forecast), arena: pickArena(venue) });
    this.members = [];   // people: { id, name, livery, locked, token, sock, awayAt }
    this.nextId = 1;
    this.m = 0;          // counts fights, never reused
    this.reset();
  }

  reset() {
    this.phase = 'lobby'; // lobby, ready, fight, done
    this.slots = [];      // bracket places: { name, livery, id } with id 0 for a bot
    this.games = [];      // { a, b, w } as places in the bracket
    this.now = 0;
    this.note = '';
    this.members.forEach((x) => { x.locked = false; });
  }

  get empty() { return this.members.length === 0; }
  get game() { return this.games[this.now]; }
  member(id) { return this.members.find((x) => x.id === id); }
  bySock(sock) { return this.members.find((x) => x.sock === sock); }
  isBot(place) { return this.slots[place].id === 0; }
  // Red is seat 0, Blue is seat 1.
  seatOf(member) {
    if (!['ready', 'fight'].includes(this.phase)) return -1;
    return [this.game.a, this.game.b].findIndex((p) => this.slots[p].id === member.id);
  }
  fighter(seat) { return this.member(this.slots[seat ? this.game.b : this.game.a].id); }

  send(member, msg) {
    if (!member?.sock) return;
    try { member.sock.send(typeof msg === 'string' ? msg : JSON.stringify(msg)); } catch { /* closing */ }
  }

  tell(member) {
    const { code, wounds, forecast, weather, venue, arena, phase, games, now, m, ready, note } = this;
    this.send(member, {
      t: 'cup', you: member.id, host: this.members[0]?.id, code, wounds, forecast, weather, venue, arena, phase, games, now, m, ready, note,
      // Presses already on record, so a returning fighter waits for them first.
      so: phase === 'fight' ? this.log.map((l) => l.length) : null,
      people: this.members.map((x) => ({ id: x.id, name: x.name, livery: x.livery, locked: x.locked, on: !!x.sock })),
      slots: this.slots.map(({ name, livery, id }) => ({ name, livery, id })),
    });
  }
  tellAll() { this.members.forEach((x) => this.tell(x)); }

  join(sock, token, name, livery) {
    let x = this.members.find((y) => y.token === token);
    if (!x) {
      if (this.phase !== 'lobby' || this.members.length >= PLACES) return null;
      x = { id: this.nextId++, token, name: knightName(name, [...this.members, ...BOTS].map((y) => y.name)), livery: claim(livery, this.members.map((y) => y.livery)), locked: false };
      this.members.push(x);
    }
    const old = x.sock;
    x.sock = sock;
    x.awayAt = null;
    if (old) try { old.close(4000, 'replaced'); } catch { /* gone */ }
    this.timer ??= setInterval(() => this.check(), 1000);
    this.tellAll();
    if (this.phase === 'fight') this.catchUp(x);
    return x.id;
  }

  catchUp(x) {
    const seat = this.seatOf(x);
    for (const s of [0, 1]) this.send(x, { t: 'i', m: this.m, seat: s, s: 0, v: this.log[s], a: 0 });
    if (seat >= 0) this.send(x, { t: 'have', m: this.m, n: this.log[seat].length });
  }

  message(sock, data) {
    const x = this.bySock(sock);
    if (!x) return;
    const m = parse(x, sock, data, CHECK);
    if (!m) return;
    if (m.t === 'p') return this.send(x, { t: 'q', c: m.c });
    if (m.t === 'bye') return this.leave(x);
    if (m.t in TALK) { // fighters and watchers alike
      const out = this.phase !== 'lobby' && hears(x, m);
      if (out) this.members.forEach((y) => y !== x && this.send(y, { ...out, from: x.id }));
      return;
    }
    if (this.phase === 'lobby') {
      // First come, first served: a colour belongs to whoever holds it.
      if (m.t === 'pick' && !x.locked && !this.members.some((y) => y !== x && y.livery === m.c)) x.livery = m.c;
      if (m.t === 'lock') x.locked = m.on;
      if (m.t === 'start' && x === this.members[0]) this.begin();
      else this.tellAll();
      return;
    }
    if (m.t === 'again' && this.phase === 'done') { this.reset(); return this.tellAll(); }
    if (m.m !== this.m) return;
    const seat = this.seatOf(x);
    if (m.t === 'have') return this.phase === 'fight' && this.catchUp(x);
    if (seat < 0) return;
    if (m.t === 'ready' && this.phase === 'ready') {
      this.ready[seat] = true;
      if (this.ready.every(Boolean)) this.fight(); else this.tellAll();
      return;
    }
    if (this.phase !== 'fight') return;
    if (m.t === 'i') this.take(x, seat, m);
    if (m.t === 'h') this.send(this.fighter(1 - seat), data);
    if (m.t === 'desync') { this.note = 'The two games fell out of step. Fight it again.'; this.call(); }
    if (m.t === 'result') {
      this.results[seat] = m.w;
      this.reportedAt ??= Date.now();
      if (!this.fighter(1 - seat)) this.finish(m.w);
      else if (this.results.every((r) => r !== null)) {
        if (this.results[0] === this.results[1]) this.finish(m.w);
        else { this.note = 'The two games disagreed. Fight it again.'; this.call(); }
      }
    }
  }

  // Store buttons and pass them on to the opponent and the watchers.
  take(x, seat, m) {
    const add = (log, v) => {
      if (m.s > log.length) return false;
      for (let i = log.length - m.s; i < v.length; i++) log.push(v[i]);
      return true;
    };
    if (!add(this.log[seat], m.v)) return this.send(x, { t: 'have', m: this.m, n: this.log[seat].length });
    const out = { t: 'i', m: this.m, seat, s: m.s, v: m.v, a: m.a };
    if (m.w && !this.fighter(1 - seat)) { add(this.log[1 - seat], m.w); out.w = m.w; }
    const text = JSON.stringify(out);
    this.members.forEach((y) => y !== x && this.send(y, text));
  }

  begin() {
    // Someone whose phone is asleep does not hold the others up.
    if (this.members.length < 2 || this.members.some((x) => x.sock && !x.locked)) return;
    const people = shuffle([...this.members]).map(({ id, name, livery }) => ({ id, name, livery }));
    const worn = people.map((x) => x.livery);
    const bots = BOTS.map(({ name, livery }) => { const c = claim(livery, worn); worn.push(c); return { id: 0, name, livery: c }; });
    // Bots go in opposite halves, so nobody waits on bot against bot.
    this.slots = people.length === 2 ? [people[0], bots[0], people[1], bots[1]] : [...people, ...bots].slice(0, PLACES);
    this.games = [{ a: 0, b: 1, w: null }, { a: 2, b: 3, w: null }];
    this.now = 0;
    this.note = '';
    this.call();
  }

  winner(i) { const g = this.games[i]; return g.w ? g.b : g.a; }
  loser(i) { const g = this.games[i]; return g.w ? g.a : g.b; }

  // Call the current fight. Two bots settle theirs with a coin.
  call() {
    while (this.isBot(this.game.a) && this.isBot(this.game.b)) {
      this.game.w = Math.random() < 0.5 ? 0 : 1;
      this.game.coin = true;
      if (!this.advance()) return this.tellAll();
    }
    this.phase = 'ready';
    this.m++;
    this.calledAt = Date.now();
    this.ready = [this.game.a, this.game.b].map((p) => this.isBot(p));
    [0, 1].forEach((s) => { const f = this.fighter(s); if (f && !f.sock) f.awayAt = Date.now(); });
    this.tellAll();
  }

  fight() {
    this.phase = 'fight';
    this.weather = pick(this.forecast);
    this.arena = pickArena(this.venue);
    this.note = '';
    this.log = [[], []];
    this.results = [null, null];
    this.reportedAt = null;
    this.tellAll();
  }

  finish(w, note = '') {
    this.game.w = w;
    this.note = note;
    if (this.advance()) this.call(); else this.tellAll();
  }

  // Fill in the next fight. False when the championship is over.
  advance() {
    this.now++;
    const add = (a, b) => this.games.push({ a, b, w: null });
    if (this.now === 2) add(this.winner(0), this.winner(1));
    if (this.now === 3) add(this.loser(0), this.loser(1));
    if (this.now === 4) add(this.loser(2), this.winner(3));
    if (this.now === 5) add(this.winner(2), this.winner(4));
    if (this.now < 6) return true;
    this.now = 5;
    this.phase = 'done';
    return false;
  }

  closed(sock) {
    const x = this.bySock(sock);
    if (!x) return;
    x.sock = null;
    x.awayAt = Date.now();
    this.tellAll();
  }

  // Leaving gives up the current fight. A bot takes the place from then on.
  leave(x) {
    const seat = this.seatOf(x);
    this.members = this.members.filter((y) => y !== x);
    if (x.sock) try { x.sock.close(1000, 'bye'); } catch { /* gone */ }
    if (this.empty) return this.close();
    const place = this.slots.findIndex((s) => s.id === x.id);
    if (place >= 0 && this.phase !== 'done') this.slots[place] = { ...this.slots[place], id: 0 };
    if (seat >= 0) this.finish(1 - seat, `${x.name} forfeits.`); else this.tellAll();
  }

  close() { clearInterval(this.timer); this.timer = null; this.onEmpty(); }

  check(now = Date.now()) {
    if (this.members.every((x) => !x.sock)) {
      if (now - Math.max(...this.members.map((x) => x.awayAt)) > TIMES.empty) { this.members = []; this.close(); }
      return; // nobody is here to forfeit to
    }
    const away = (x, limit) => x && !x.sock && now - x.awayAt > limit;
    if (this.phase === 'lobby') { const x = this.members.find((y) => away(y, TIMES.lobby)); if (x) this.leave(x); return; }
    if (this.phase === 'done') return;
    const pair = [this.fighter(0), this.fighter(1)];
    const gone = pair.find((x) => away(x, this.phase === 'ready' ? TIMES.absentReady : TIMES.absentFight));
    if (this.phase === 'fight' && this.reportedAt && now - this.reportedAt > TIMES.report) this.finish(this.results.find((r) => r !== null));
    else if (gone) this.leave(gone);
    else if (this.phase === 'ready' && now - this.calledAt > TIMES.auto && pair.every((x) => !x || x.sock)) this.fight();
  }
}
