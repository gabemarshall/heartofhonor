// A fight that others can watch. The server passes on both players' buttons, each marked with whose they are (`seat`), and
// a watcher replays them. Used by open rooms (ring.js) and tournaments (cup.js). `kind` is 'duel' or 'watch', or null between fights.
import { Online, TICK } from './fight.js';
import { LATE, decode } from './rollback.js';

const BUFFER = 18;   // ticks a watcher stays behind, to hide uneven arrival. They have nothing to press, so it costs them nothing

export class Table extends Online {
  /** Whether the server still has this fight on. */
  get live() { return true; }

  /** Clear the record for a new fight. */
  blank() {
    this.feeds = [[], []];
    this.tick = 0;
    this.quiet = false;
    this.idleSince = performance.now();
  }

  get ready() { return Math.min(this.feeds[0].length, this.feeds[1].length); }

  get starved() { return this.kind === 'watch' ? this.live && this.tick >= this.ready && this.ready > 0 : this.kind === 'duel' && super.starved; }

  record(seat, s, v) {
    const f = this.feeds[seat];
    if (s > f.length) return false;
    for (let i = f.length - s; i < v.length; i++) f.push(v[i]);
    return true;
  }

  ask() {
    if (performance.now() - (this.askedAt ?? -1e9) <= 250) return;
    this.askedAt = performance.now();
    this.send({ t: 'have', m: this.match });
  }

  feed(m) {
    if (this.kind !== 'duel') { if (!this.record(m.seat, m.s, m.v)) this.ask(); return; }
    if (m.seat === this.seat) { this.session.recall(m.s, m.v); this.sent = Math.max(this.sent, Math.min(m.s + m.v.length, this.session.local.length)); return; }
    if (!this.session.receive(m.s, m.v)) this.ask();
    this.theirLead = m.a;
  }

  play(dt) {
    if (this.kind === 'watch') return this.watch(dt);
    // Back from a reload: run through what we already did.
    this.quiet = this.session.behind;
    for (let n = 0; this.session.behind && this.session.canAdvance && !this.over && n < 600; n++) {
      this.session.advance();
      this.session.settle().forEach((e) => this.show(e));
    }
    this.quiet = false;
    return super.play(dt);
  }

  step() {
    const { duel } = this.scene, t = this.tick++;
    const drawn = duel.freeze === 0 && !duel.held ? 1 : 0;
    for (const e of duel.step(decode(this.feeds[0][t]), decode(this.feeds[1][t]))) this.show(e);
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
      if (this.scene.duel.phase === 'fight') this.scene.sub.setText('').setTint(0xffffff); // the greeting, or an ending they missed
      this.scene.big.setText('');
      this.acc = 0;
      return 1;
    }
    this.acc += Math.min(dt, LATE) * (behind > BUFFER * 4 ? 1.5 : behind > BUFFER * 1.7 ? 1.05 : behind < BUFFER / 2 && this.live ? 0.95 : 1);
    while (this.acc >= TICK && !this.over) {
      if (this.tick >= this.ready) { this.acc = 0; break; }
      this.acc -= TICK;
      this.idleSince = performance.now();
      drawn += this.step();
    }
    if (!this.live && performance.now() - this.idleSince > 1000) this.sync();
    return drawn;
  }
}
