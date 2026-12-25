// The player's side of an open room: two fight, the rest watch from the street. See server/ring.js.
import { TICK } from './fight.js';
import { Table } from './table.js';
import { FAREWELL, KEPT } from './halt.js';
import { Practice } from '../practice.js';
import { Arrival } from './arrival.js';
import { LIVERIES } from '../livery.js';

const NTH = ['next', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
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
    this.coins();
    if (state.live) {
      if (state.m !== this.match || !this.kind) this.enter();
      else {
        this.theyWant = this.seat === null ? state.again.some(Boolean) : state.again[1 - this.seat];
        this.scene.crowd.seat(this.street(), true);
        this.boast();
      }
      return;
    }
    if (this.kind === 'yard') {
      if (state.people.length === 1) return;
      this.vacate();
    }
    if (this.kind) {
      if (this.over ? this.state.next || performance.now() < this.until : this.parting()) return;
      this.vacate();
    }
    this.ui.ring(this, state);
  }

  /** Back to the title screen, with the room still open behind it. */
  vacate() {
    this.kind = null;
    this.scene.talker.close();
    this.scene.online = null;
    this.scene.sub.setTint(0xffffff);
    this.scene.toTitle();
    this.ui.status('');
  }

  // ---- practice ----

  /** Something to do until somebody comes: the yard, and a straw dummy where they will stand. */
  practise() {
    if (this.kind || this.ended || this.state.people.length > 1) return;
    const { scene, state } = this, me = this.person(state.you);
    this.seat = Math.max(0, state.seats.indexOf(state.you));
    this.kind = 'yard';
    this.names = this.seat ? ['', me.name] : [me.name, ''];
    this.wounds = state.wounds;
    this.stage(this.match);
    this.session = null; // there is nobody to agree with
    this.blank();
    const yard = scene.duel = new Practice(this.seat);
    scene.dress([me.livery, me.livery], this.names);
    scene.dummy.stand(yard.dummy.x, yard.dummy.dir);
    scene.show();
    scene.big.setText('Practice').setTint(0xffffff);
    scene.time.delayedCall(900, () => scene.duel === yard && scene.big.setText(''));
  }

  drill(dt) {
    const { scene } = this;
    let drawn = 0;
    scene.slow = 0;
    for (this.acc += Math.min(dt, 100); this.acc >= TICK; this.acc -= TICK) {
      if (scene.duel.freeze === 0) drawn++;
      for (const e of scene.duel.drill(this.buttons())) scene.react(e);
    }
    return drawn;
  }

  /** What to do about the walk in, if it is still going on. */
  arrive(dt) {
    const { scene, arrival } = this;
    let drawn = 0;
    this.buttons(); // nobody has any say in it
    for (this.acc += Math.min(dt, 100); this.acc >= TICK && !arrival.done; this.acc -= TICK) {
      const before = arrival.duel.fighters.map((f) => f.x);
      arrival.step();
      scene.tread(arrival.t, arrival.duel.fighters.filter((f, i) => f.x !== before[i]));
      drawn++;
    }
    if (arrival.done) {
      this.arrival = null;
      scene.duel = scene.shown = this.session.duel; // they stand exactly where they stood
      scene.big.setText('');
      this.greet();
    }
    return drawn;
  }

  play(dt) { return this.kind === 'yard' ? this.drill(dt) : this.arrival ? this.arrive(dt) : super.play(dt); }

  /** Someone has gone in the middle of a fight. The marshal sees to it before the room comes up. */
  parting() {
    if (!this.left) {
      this.left = true;
      this.halt.farewell(this.nextName);
    }
    if (!this.state.next) this.halt.gone = Math.min(this.halt.gone, FAREWELL); // they thought better of it
    return this.halt.gone > 0;
  }

  update(dt) {
    super.update(dt);
    if (this.left && this.kind && this.halt.gone <= 0) this.sync();
  }

  enter() {
    this.left = false;
    const yard = this.kind === 'yard' ? this.scene.duel : null; // they were practising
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
    this.coins();
    this.welcome(yard);
  }

  /** Somebody has just come in answer to a challenge. `yard`: what the one who was waiting was up to, if it was practice. */
  welcome(yard) {
    const { scene, seat } = this;
    this.arrival = null;
    if (!yard) scene.dummy.dismiss();
    if (!this.state.fresh || this.kind !== 'duel') return;
    const { you } = this.state, host = this.state.people[0].id === you;
    this.arrival = new Arrival(seat, host ? (yard?.fighters[seat] ?? scene.duel.fighters[seat]).x : null);
    scene.duel = this.arrival.duel;
    if (yard) {
      scene.shown = scene.duel; // the picture does not jump
      scene.dummy.drag();
    }
    scene.sfx.arrive();
    scene.big.setText(host ? 'A challenger!' : 'To the lists!').setTint(0xffffff);
    if (host) scene.sub.setText(`${this.names[1 - seat]} has come to fight`).setTint(scene.colors[1 - seat]);
  }

  // ---- the line ----

  get nextName() { return this.person(this.state.next)?.name; }

  /** Show the line as coins. A new one is heard to drop. */
  coins() {
    if (this.scene.online !== this) return;
    const { line, you } = this.state;
    const more = line.some((id) => !this.lined?.includes(id)) && this.lined;
    this.lined = line;
    if (more) this.scene.sfx.coin();
    this.scene.showLine(line.map((id) => ({ id, tint: LIVERIES[this.person(id).livery].tint })), you);
  }

  get inLine() { return this.state.line.indexOf(this.state.you); }

  /** Put a coin down to be next, or take it back. */
  coin() { this.send({ t: this.inLine < 0 ? 'up' : 'pass' }); }
  pressed(keys) { if (this.kind === 'watch' && keys.has('start')) this.coin(); }

  /** Once a fight is decided: how many that makes. */
  boast() {
    const { won, streak } = this.state;
    if (this.over && won !== null && streak > 1) this.scene.sub.setText(`${this.names[won]}: ${streak} in a row`);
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
    if (this.kind === 'duel') {
      this.flush();
      this.send({ t: 'result', m: this.match, w: e.who });
      return;
    }
    this.scene.big.setText(`${this.names[e.who]} wins`);
    this.scene.sub.setText(`${this.names[1 - e.who]}, thou hast died...`);
  }

  epilogue(dt, keys) {
    if (!this.live && performance.now() > this.until) { this.sync(); return 0; }
    if (this.kind === 'duel' && !this.state.next) return super.epilogue(dt, keys);
    this.buttons();
    return this.idle(dt);
  }

  missing() { return this.state.live ? this.state.seats.map((id) => this.person(id)).find((x) => x && !x.on && x.id !== this.state.you) ?? null : null; }

  promptText() {
    if (this.state.next) return this.state.next === this.me ? 'You are next!' : `${this.nextName} is next`;
    return this.kind === 'duel' ? super.promptText() : this.theyWant ? 'A rematch is offered' : '';
  }

  statusText() {
    if (this.lostAt != null) return 'Connection lost. Reconnecting...';
    if (this.kind === 'yard') return `Room ${this.state.code} · ${this.scene.controls.device === 'keys' ? 'Esc for the link' : 'Waiting for a challenger'}`;
    if (!this.live) return this.state.note;
    const out = this.missing();
    if (out) return this.absence(out, KEPT);
    if (this.kind === 'watch') {
      const at = this.inLine, keys = this.hint !== '';
      return `${at < 0 ? (keys ? 'Enter to put a coin down' : 'Watching') : at ? `You are ${NTH[at]} in line` : 'You are next'}${this.hint}`;
    }
    return super.statusText();
  }
}
