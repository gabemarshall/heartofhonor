// One online fight between two people.
import { Duel } from '../combat.js';
import { Rollback } from './rollback.js';
import { clean } from './chat.js';

/** Both players must run the same rules, so the server only pairs matching builds. */
const BUILD = import.meta.env.VITE_BUILD ?? 'dev';

export const TICK = 1000 / 60;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const newToken = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

export const serverUrl = () => (import.meta.env.VITE_SERVER || (location.protocol.startsWith('http') ? location.origin : '')).replace(/\/$/, '');

export class Online {
  constructor(scene, code, ui, extra = {}) {
    Object.assign(this, { scene, code, ui, token: newToken(), patience: 15000 }, extra);
    this.match = 0;
    this.connect();
    this.pinger = setInterval(() => this.send({ t: 'p', c: Math.round(performance.now()) }), 1000);
  }

  connect() {
    const ws = this.ws = new WebSocket(`${serverUrl().replace(/^http/, 'ws')}/ws/${this.code}?k=${this.token}&n=${encodeURIComponent(this.name ?? '')}&c=${this.livery ?? -1}&b=${BUILD}`);
    ws.onmessage = (e) => this.ws === ws && this.receive(JSON.parse(e.data));
    ws.onclose = (e) => this.ws === ws && this.dropped(e.code);
  }

  send(msg) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(msg)); }

  dropped(code) {
    const now = performance.now();
    this.lostAt ??= now;
    const refused = { 4003: 'That room is full.', 4004: 'No room with that code.', 4005: 'The game has been updated. Everyone reload the page, then make a new room.' }[code];
    // Once seated, keep trying: phones drop the connection whenever the page is hidden.
    if (this.seated && !this.ended && !refused && now - this.lostAt < this.patience) {
      this.ui.status('Connection lost. Reconnecting...');
      this.retry = setTimeout(() => this.connect(), 700);
    } else this.end(refused && !this.match ? refused : this.seated ? 'The connection was lost.' : 'Could not reach the server.');
  }

  receive(m) {
    const { session } = this;
    switch (m.t) {
      case 'seat':
        this.seat = m.seat;
        this.seated = true;
        this.ui.status('');
        this.wounds = m.wounds;
        this.lostAt = null;
        if (m.match) this.resync();
        else this.ui.waiting(this.code);
        break;
      case 'start': this.begin(m.m, m.who); break;
      case 'i':
        if (m.m !== this.match || !session) return;
        if (!session.receive(m.s, m.v) && performance.now() - (this.askedAt ?? -1e9) > 250) { this.askedAt = performance.now(); this.resync(); }
        this.theirLead = m.a;
        break;
      case 'have':
        if (m.m !== this.match || !session) return;
        for (let s = m.n; s < session.local.length; s += 8000) this.send({ t: 'i', m: this.match, s, v: session.local.slice(s, s + 8000), a: 0 });
        break;
      case 'h':
        if (m.m === this.match) { this.theirHashes.set(m.k, m.h); this.compare(m.k); }
        break;
      case 'p': this.send({ t: 'q', c: m.c }); break;
      case 'q': this.ping = Math.round(performance.now() - m.c); break;
      case 'gone': this.away = true; break;
      case 'back': this.away = false; this.resync(); break;
      case 'again': this.theyWant = true; break;
      case 'said': case 'typing': this.heard(m); break;
      case 'left': this.end('Your opponent has left.'); break;
    }
  }

  // ---- talking ----

  /** Where somebody is standing, for scene.say. Here, people go by their seats. */
  whereIs(who) { return { side: who }; }
  get me() { return this.seat; }

  heard({ t, from, s, on }) {
    const { scene } = this, at = scene.online === this && scene.chatty ? this.whereIs(from) : null;
    if (!at) return;
    if (t === 'typing') scene.ponder(at, on);
    else {
      scene.chat(at, clean(s));
      scene.sfx.tick();
    }
  }

  /** Says it, here and everywhere else. False if there is no connection to say it over. */
  talk(words) {
    if (this.ws?.readyState !== 1) return false;
    this.send({ t: 'say', s: words });
    const at = this.whereIs(this.me);
    if (at) this.scene.chat(at, words);
    return true;
  }

  typing(on) {
    this.send({ t: 'typing', on });
    const at = this.whereIs(this.me);
    if (at) this.scene.ponder(at, on);
  }

  get hint() { return this.scene.controls.device === 'keys' ? ' · T to talk' : ''; }

  resync() { if (this.session) this.send({ t: 'have', m: this.match, n: this.session.remote.length }); }

  begin(match, who) {
    this.names = who.map((x) => x.name);
    this.stage(match);
    this.scene.dress(who.map((x) => x.livery), this.names);
    this.greet();
    this.flush();
  }

  greet() {
    const { scene, seat } = this;
    if (seat === null) scene.sub.setText('You are watching').setTint(0xffe9a0);
    else scene.sub.setText(`You are ${this.names[seat]}`).setTint(scene.colors[seat]);
  }

  // Set the scene for a new fight.
  stage(match) {
    const { scene } = this;
    this.match = match;
    scene.online = this;
    this.ui.close();
    this.ui.status('');
    scene.bot = null;
    scene.mode = 'play';
    scene.duel = new Duel({ wounds: this.wounds });
    this.session = this.seat === null ? null : new Rollback(scene.duel, this.seat);
    this.sent = 0;
    this.acc = this.lead = this.theirLead = this.stalled = 0;
    this.myHashes = new Map();
    this.theirHashes = new Map();
    this.over = this.want = this.theyWant = this.away = false;
    scene.slow = 0;
    scene.ground.clear();
    scene.knights.forEach((k) => k.reset());
    scene.controls.take(0); scene.controls.take(1); scene.controls.takeSystem();
    scene.playMusic('battle');
    scene.sfx.start();
    scene.show();
  }

  buttons() {
    const [a, b] = [0, 1].map((i) => this.scene.controls.take(i));
    const out = {};
    for (const k of Object.keys(a)) out[k] = k === 'attack' ? a.attack + b.attack : a[k] || b[k];
    return out;
  }

  // Send every input the other side has not been sent yet.
  flush() {
    const { local } = this.session;
    if (this.sent >= local.length || this.ws.readyState !== 1) return;
    this.send({ t: 'i', m: this.match, s: this.sent, v: local.slice(this.sent), a: Math.round(this.lead * 100) / 100 });
    this.sent = local.length;
  }

  compare(k) {
    const mine = this.myHashes.get(k), theirs = this.theirHashes.get(k);
    if (mine === undefined || theirs === undefined) return;
    this.myHashes.delete(k); this.theirHashes.delete(k);
    this.checked = k;
    if (mine !== theirs) this.desynced(k);
  }

  desynced(k) { this.end(`The two games fell out of step (tick ${k}). Match void.`); }

  update(dt) {
    const { scene } = this;
    scene.controls.pollPads();
    const keys = scene.controls.takeSystem();
    if (keys.has('mute')) scene.toggleSound();
    if (this.ui.isOpen) {
      this.ui.steer(scene.nav(keys));
      if (scene.online !== this) return; // they left
    } else if (keys.has('talk')) scene.talker.open();
    else if (keys.has('pause') || keys.has('padstart')) this.ui.leaving();
    const drawn = this.over ? this.epilogue(dt, keys) : this.play(dt);
    if (scene.online === this) this.draw(drawn);
  }

  // The match is won. Let the fallen fall, and offer a rematch.
  epilogue(dt, keys) {
    const pressed = this.buttons();
    if (!this.want && this.scene.duel.t > 60 && !this.ui.isOpen && (keys.has('start') || pressed.attack)) { this.want = true; this.send({ t: 'again' }); }
    return this.idle(dt);
  }

  idle(dt) {
    let drawn = 0;
    for (this.acc += Math.min(dt, 100); this.acc >= TICK; this.acc -= TICK) { this.scene.duel.step(); drawn++; }
    return drawn;
  }

  play(dt) {
    const { scene, session } = this;
    let drawn = 0;
    session.settle().forEach((e) => this.show(e));
    // The player who is ahead eases off, so both wait on the wire equally.
    this.lead += (session.tick - (session.remote.length - session.delay) - this.lead) * 0.05;
    const ahead = (this.lead - this.theirLead) / 2;
    this.acc += Math.min(dt, 100) * (ahead > 0.5 ? 1 - clamp(ahead * 0.03, 0, 0.15) : 1);
    while (this.acc >= TICK && !this.over) {
      if (!session.canAdvance) { this.acc = 0; session.stats.stalls++; this.stalled += dt; break; }
      this.acc -= TICK;
      this.stalled = 0;
      if (scene.duel.freeze === 0) drawn++;
      session.advance(this.buttons());
    }
    this.flush();
    session.settle().forEach((e) => this.show(e));
    for (const [k, h] of session.takeHashes()) { this.myHashes.set(k, h); this.send({ t: 'h', m: this.match, k, h }); this.compare(k); }
    return drawn;
  }

  show(e) {
    if (this.over) return;
    this.scene.react(e);
    this.scene.slow = 0;
    if (e.type === 'fight') this.scene.sub.setText('').setTint(0xffffff);
    if (e.type === 'match') this.over = true;
  }

  draw(ticks) {
    const { scene } = this;
    scene.knights.forEach((k, i) => { if (scene.duel.fighters[i].state !== 'dead') k.drop = 0; }); // a guessed death was taken back
    scene.drawFight(ticks);
    scene.tapText.forEach((t, i) => (i === this.seat ? t.setText(t.text.replace(/M/g, 'C')) : t.setVisible(false)));
    if (this.over) scene.prompt.setText(this.promptText());
    this.ui.status(this.statusText());
  }

  promptText() { return this.want ? 'Waiting for your opponent' : this.theyWant ? 'They want a rematch! Press Enter' : 'Enter for a rematch'; }

  statusText() {
    const them = this.names[1 - this.seat];
    return (this.lostAt != null ? 'Connection lost. Reconnecting...'
      : this.away ? `${them} lost connection. Waiting...`
        : this.stalled > 500 ? `Waiting for ${them}...`
          : this.ping === undefined ? '' : `${this.ping} ms${this.hint}`);
  }

  end(reason) {
    if (this.ended) return;
    this.ended = true;
    if (this.scene.online === this) this.scene.talker.close();
    clearTimeout(this.retry);
    clearInterval(this.pinger);
    const { ws } = this;
    if (ws.readyState === 1) this.send({ t: 'bye' });
    this.ws = null;
    ws.close();
    this.ui.status('');
    if (this.scene.online === this) { this.scene.online = null; this.scene.sub.setTint(0xffffff); this.scene.toTitle(); }
    this.ui.ended(reason);
  }
}
