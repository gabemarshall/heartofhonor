// The player's side of an open room: two fight, the rest watch from the street. See server/ring.js.
import { Table } from './table.js';
import { KEPT } from './halt.js';

const LINGER = 3500; // time to enjoy the ending before the room comes up

export class Ring extends Table {
  constructor(scene, code, ui, extra) {
    super(scene, code, ui, { patience: 60000, ...extra });
    this.spots = [];   // who stands where in the street, by id
  }

  get live() { return this.state.live; }
  person(id) { return this.state.people.find((x) => x.id === id); }

  receive(m) {
    switch (m.t) {
      case 'ring':
        this.state = m;
        this.seated = true;
        this.lostAt = null;
        this.sync();
        break;
      case 'i': if (m.m === this.match && this.kind) this.feed(m); break;
      case 'have':
        if (m.m !== this.match || this.kind !== 'duel') return;
        this.sent = Math.min(this.sent, m.n);
        this.flush();
        break;
      default: super.receive(m);
    }
  }

  /** Bring the screen in line with the room, but let an ending play out first. */
  sync() {
    const { state } = this;
    if (state.live) {
      if (state.m !== this.match || !this.kind) this.enter();
      else {
        this.theyWant = this.seat === null ? state.again.some(Boolean) : state.again[1 - this.seat];
        this.scene.crowd.seat(this.street(), true);
      }
      return;
    }
    if (this.kind) {
      if (this.over ? performance.now() < this.until : this.parting()) return;
      this.kind = null;
      this.scene.talker.close();
      this.scene.online = null;
      this.scene.sub.setTint(0xffffff);
      this.scene.toTitle();
      this.ui.status('');
    }
    this.ui.ring(this, state);
  }

  /** Someone has gone in the middle of a fight. The marshal sees to it before the room comes up. */
  parting() {
    if (!this.left) {
      this.left = true;
      this.halt.farewell();
    }
    return this.halt.gone > 0;
  }

  update(dt) {
    super.update(dt);
    if (this.left && this.kind && this.halt.gone <= 0) this.sync();
  }

  enter() {
    this.left = false;
    const { state } = this, pair = state.seats.map((id) => this.person(id));
    this.wounds = state.wounds;
    this.names = pair.map((x) => x.name);
    const seat = state.seats.indexOf(state.you);
    this.seat = seat < 0 ? null : seat;
    this.kind = seat < 0 ? 'watch' : 'duel';
    this.stage(state.m);
    this.blank();
    this.scene.dress(pair.map((x) => x.livery), this.names, this.street());
    this.greet();
    this.flush();
  }

  /** What the street wears, spot by spot. Nobody shuffles along when somebody else comes or goes. */
  street() {
    const here = this.state.people.filter((x) => !this.state.seats.includes(x.id)).map((x) => x.id);
    this.spots = this.spots.map((id) => (here.includes(id) ? id : null));
    for (const id of here) {
      if (this.spots.includes(id)) continue;
      const free = this.spots.indexOf(null);
      this.spots[free < 0 ? this.spots.length : free] = id;
    }
    return this.spots.map((id) => this.person(id)?.livery);
  }

  whereIs(id) {
    if (!this.kind) return null;
    const side = this.state.seats.indexOf(id);
    if (side >= 0) return { side };
    const by = this.scene.crowd.people[this.spots.indexOf(id)];
    return by ? { by } : null;
  }
  get me() { return this.state.you; }

  flush() { if (this.kind === 'duel') super.flush(); }

  show(e) {
    if (this.over) return;
    if (!this.quiet || ['match', 'ready'].includes(e.type)) super.show(e);
    if (!this.over) return;
    this.until = performance.now() + LINGER;
    if (this.kind === 'duel') { this.flush(); return; }
    this.scene.big.setText(`${this.names[e.who]} wins`);
    this.scene.sub.setText(`${this.names[1 - e.who]}, thou hast died...`);
  }

  epilogue(dt, keys) {
    if (!this.live && performance.now() > this.until) { this.sync(); return 0; }
    if (this.kind === 'duel') return super.epilogue(dt, keys);
    this.buttons();
    return this.idle(dt);
  }

  missing() { return this.state.live ? this.state.seats.map((id) => this.person(id)).find((x) => x && !x.on && x.id !== this.state.you) ?? null : null; }

  promptText() { return this.kind === 'duel' ? super.promptText() : this.theyWant ? 'A rematch is offered' : ''; }

  statusText() {
    if (this.lostAt != null) return 'Connection lost. Reconnecting...';
    if (!this.live) return this.state.note;
    const out = this.missing();
    if (out) return this.absence(out, KEPT);
    if (this.kind === 'watch') return `Watching${this.hint}`;
    return super.statusText();
  }
}
