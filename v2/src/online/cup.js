// The player's side of a tournament. A fight is one of three things here:
//   duel   against a person, over rollback
//   bot    against a stand-in that runs on this machine, with no lag at all
//   watch  someone else's fight, replayed from both players' buttons
import { Online, TICK } from './fight.js';
import { STAND_INS, atLevel, makeBot } from '../bots.js';
import { decode, encode } from './rollback.js';

/** A stand-in for a missing player. */
function beginner(side) {
  const style = STAND_INS[Math.floor(Math.random() * STAND_INS.length)];
  const bot = makeBot(side, 1 + Math.floor(Math.random() * 1e6), style, { ...atLevel(style, 'beginner'), throws: 0 });
  return (duel) => encode(bot(duel));
}

const KEY = 'heart-of-honor-cup';
const LINGER = 3500; // time to enjoy the ending before the bracket comes up
const BUFFER = 8;    // ticks a watcher stays behind, to hide uneven arrival

const store = (value) => { try { if (value) sessionStorage.setItem(KEY, JSON.stringify(value)); else sessionStorage.removeItem(KEY); } catch { /* private mode */ } };
export const savedSeat = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } };

export class Cup extends Online {
  constructor(scene, code, ui, extra) {
    super(scene, code, ui, { patience: 120000, ...extra });
  }

  receive(m) {
    switch (m.t) {
      case 'cup':
        this.state = m;
        this.lostAt = null;
        if (!this.seated) { this.seated = true; store({ code: this.code, token: this.token, name: this.name, livery: this.livery }); }
        this.sync();
        break;
      case 'i':
        if (m.m === this.match && this.kind) this.feed(m);
        break;
      case 'have':
        if (m.m !== this.match || !this.kind || this.kind === 'watch') return;
        this.sent = Math.min(this.sent, m.n);
        this.flush();
        break;
      case 'h': case 'q': case 'said': case 'typing': super.receive(m); break;
    }
  }

  // Bring the screen in line with the server, but let an ending play out first.
  sync() {
    const { state } = this;
    if (state.phase === 'fight') {
      if (state.m !== this.match) this.enter();
      return;
    }
    if (this.kind) {
      const watchingOn = this.kind === 'watch' && !this.over && !/forfeit|again/.test(state.note) && this.tick < this.ready;
      if (watchingOn || (this.over && performance.now() < this.until)) return;
      this.kind = null;
      this.scene.talker.close();
      this.scene.online = null;
      this.scene.sub.setTint(0xffffff);
      this.scene.toTitle();
      this.ui.status('');
    }
    if (state.phase === 'lobby') this.match = 0;
    this.ui.cup(this, state);
  }

  enter() {
    const { state } = this, g = state.games[state.now], places = [g.a, g.b];
    this.places = places;
    this.wounds = state.wounds;
    this.names = places.map((p) => state.slots[p].name);
    const seat = places.findIndex((p) => state.slots[p].id === state.you);
    this.seat = seat < 0 ? null : seat;
    this.kind = seat < 0 ? 'watch' : state.slots[places[1 - seat]].id === 0 ? 'bot' : 'duel';
    this.stage(state.m);
    this.feeds = [[], []];
    this.tick = 0;
    this.quiet = false;
    this.bot = null;
    this.awaiting = this.seat !== null && state.so?.[this.seat] > 0;
    this.idleSince = performance.now();
    if (this.kind === 'bot') this.session = null;
    const { scene } = this;
    this.result = null;
    const worn = (p) => state.slots[p].livery;
    scene.dress(places.map(worn), this.names, [0, 1, 2, 3].filter((p) => !places.includes(p)).map(worn));
    this.greet();
    if (!this.awaiting) this.flush();
  }

  /** People go by their numbers. A fighter is in the ring; the rest stand in the street, in the order dress() was given them. */
  whereIs(id) {
    if (!this.kind) return null;
    const place = this.state.slots.findIndex((s) => s.id === id);
    const side = this.places.indexOf(place);
    if (place < 0 || side >= 0) return place < 0 ? null : { side };
    const by = this.scene.crowd.people[[0, 1, 2, 3].filter((p) => !this.places.includes(p)).indexOf(place)];
    return by ? { by } : null;
  }
  get me() { return this.state.you; }

  get ready() { return Math.min(this.feeds[0].length, this.feeds[1].length); }

  feed(m) {
    const add = (seat, v) => {
      const f = this.feeds[seat];
      if (m.s > f.length) return false;
      for (let i = f.length - m.s; i < v.length; i++) f.push(v[i]);
      return true;
    };
    let whole;
    if (m.seat === this.seat) this.awaiting = false;
    if (this.kind === 'duel') {
      if (m.seat === this.seat) { this.session.recall(m.s, m.v); this.sent = Math.max(this.sent, Math.min(m.s + m.v.length, this.session.local.length)); return; }
      whole = this.session.receive(m.s, m.v);
      this.theirLead = m.a;
    } else {
      whole = add(m.seat, m.v);
      if (m.w) whole = add(1 - m.seat, m.w) && whole;
      if (this.kind === 'bot') this.sent = Math.max(this.sent, this.ready);
    }
    if (!whole && performance.now() - (this.askedAt ?? -1e9) > 250) { this.askedAt = performance.now(); this.send({ t: 'have', m: this.match }); }
  }

  flush() {
    if (this.kind === 'duel') return super.flush();
    if (this.kind !== 'bot' || this.ws?.readyState !== 1) return;
    const mine = this.feeds[this.seat], theirs = this.feeds[1 - this.seat];
    // Nobody is racing these, so send them in small batches.
    while (mine.length - this.sent >= 4 || (this.over && mine.length > this.sent)) {
      const end = Math.min(mine.length, this.sent + 8000);
      this.send({ t: 'i', m: this.match, s: this.sent, v: mine.slice(this.sent, end), w: theirs.slice(this.sent, end), a: 0 });
      this.sent = end;
    }
  }

  play(dt) {
    if (this.awaiting) { this.buttons(); return 0; }
    if (this.kind === 'duel') {
      // Back from a reload: run through what we already did.
      this.quiet = this.session.behind;
      for (let n = 0; this.session.behind && this.session.canAdvance && !this.over && n < 600; n++) {
        this.session.advance();
        this.session.settle().forEach((e) => this.show(e));
      }
      this.quiet = false;
      return super.play(dt);
    }
    return this.kind === 'bot' ? this.playBot(dt) : this.watch(dt);
  }

  step() {
    const { duel } = this.scene, t = this.tick++;
    const drawn = duel.freeze === 0 ? 1 : 0;
    for (const e of duel.step(decode(this.feeds[0][t]), decode(this.feeds[1][t]))) this.show(e);
    return drawn;
  }

  playBot(dt) {
    let drawn = 0;
    this.quiet = this.tick < this.ready;
    while (this.tick < this.ready && !this.over) this.step();
    this.quiet = false;
    for (this.acc += Math.min(dt, 100); this.acc >= TICK && !this.over; this.acc -= TICK) {
      const { duel } = this.scene;
      if (duel.phase === 'ready') this.bot = null;
      this.bot ??= beginner(1 - this.seat);
      this.feeds[this.seat].push(encode(this.buttons()));
      this.feeds[1 - this.seat].push(duel.phase === 'fight' ? this.bot(duel) : 0);
      drawn += this.step();
    }
    this.flush();
    return drawn;
  }

  watch(dt) {
    this.scene.controls.take(0); this.scene.controls.take(1);
    let drawn = 0;
    const behind = this.ready - this.tick;
    if (behind > 180) { // just arrived: catch up in silence
      this.quiet = true;
      for (let n = 0; n < 2000 && this.ready - this.tick > BUFFER && !this.over; n++) this.step();
      this.quiet = false;
      this.acc = 0;
      return 1;
    }
    this.acc += Math.min(dt, 100) * (behind > 45 ? 1.5 : behind > BUFFER * 2 ? 1.08 : behind < BUFFER / 2 && this.state.phase === 'fight' ? 0.92 : 1);
    while (this.acc >= TICK && !this.over) {
      if (this.tick >= this.ready) { this.acc = 0; break; }
      this.acc -= TICK;
      this.idleSince = performance.now();
      drawn += this.step();
    }
    if (this.state.phase !== 'fight' && performance.now() - this.idleSince > 1000) this.sync();
    return drawn;
  }

  show(e) {
    if (this.over) return;
    if (!this.quiet || ['match', 'ready'].includes(e.type)) super.show(e);
    if (!this.over) return;
    this.scene.big.setText(`${this.names[e.who]} wins`);
    this.scene.sub.setText(`${this.names[1 - e.who]}, thou hast died...`);
    this.until = performance.now() + LINGER;
    if (this.kind === 'watch') return;
    this.flush();
    this.result = { t: 'result', m: this.match, w: e.who };
    this.send(this.result);
  }

  epilogue(dt) {
    this.buttons();
    if (performance.now() > this.until) {
      if (this.state.phase !== 'fight') { this.sync(); return 0; }
      // The server has not moved on. Perhaps our report was lost with the connection.
      if (this.result?.m === this.match) { this.flush(); this.send(this.result); }
      this.until = performance.now() + 2000;
    }
    return this.idle(dt);
  }

  desynced() { this.send({ t: 'desync', m: this.match }); }
  promptText() { return ''; }

  statusText() {
    if (this.lostAt != null) return 'Connection lost. Reconnecting...';
    const { state } = this, g = state.games[state.now];
    if (!this.over && g && state.m === this.match) {
      const out = [g.a, g.b].map((p) => state.people.find((x) => x.id === state.slots[p].id)).find((x) => x && !x.on);
      if (out) return `${out.name} lost connection. Waiting...`;
    }
    if (this.kind === 'watch') return `Watching${this.hint}`;
    return this.stalled > 500 ? `Waiting for ${this.names[1 - this.seat]}...` : this.ping === undefined ? '' : `${this.ping} ms${this.hint}`;
  }

  end(reason) {
    this.kind = null;
    store(null);
    super.end(reason);
  }
}
