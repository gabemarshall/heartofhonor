// The player's side of an open room: two fight, the rest watch from the street. See server/ring.js.
import { TICK } from './fight.js';
import { Table } from './table.js';
import { FAREWELL, KEPT } from './halt.js';
import { Arrival } from './arrival.js';
import { LIVERIES } from '../livery.js';
import { ASIDE, STILL, WAITING, pick } from '../banter.js';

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
        if (!this.seated) this.ui.remember(this, 'duel');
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
    if (this.kind === 'yard') { this.mingle(); return; }
    if (this.kind && (this.over ? state.next || performance.now() < this.until : this.parting())) return;
    this.practise();
  }

  // ---- with nobody to fight ----

  /** Whether they have a place on the field. Somebody without one may take it, with Enter or a button. */
  get placed() { return this.state.seats.includes(this.state.you); }
  get mayStep() { return this.kind === 'yard' && !this.placed; }

  /** Something to do until there is a fight: the yard, and a straw dummy where the other will stand. Everybody has their own, with the others looking on. */
  practise() {
    if (this.ended) return;
    const { scene, state } = this, me = this.person(state.you);
    this.seat = Math.max(0, state.seats.indexOf(state.you));
    this.kind = 'yard';
    this.left = false;
    this.arrival = null;
    this.names = this.seat ? ['', me.name] : [me.name, ''];
    this.wounds = state.wounds;
    this.stage(this.match);
    this.session = null; // there is nobody to agree with
    this.blank();
    scene.dress([me.livery, me.livery], this.names, this.street());
    scene.setYard(this.seat);
    scene.big.setText('');
    this.coins();
    this.was = this.placed;
    // What has just happened, if it was somebody else's doing, and then he comes over.
    const news = state.note && !state.note.startsWith(`${me.name} `) ? state.note : '';
    scene.sub.setText(news).setTint(0xe8c9a0);
    this.stays = 0;
    this.back = news ? 170 : 1;
    this.met = false;
  }

  /** Others come and go while they are at it. */
  mingle() {
    const seat = this.state.seats.indexOf(this.state.you);
    if (seat >= 0 && seat !== this.seat) { this.practise(); return; } // on the other side now
    this.scene.crowd.seat(this.street(), true);
    if (this.was && !this.placed && this.met) this.host(ASIDE);
    this.was = this.placed;
  }

  /** The marshal, by the dummy, with one of `lines` to say. */
  host(lines) {
    const { scene } = this, { dummy } = scene.duel, line = pick(lines, Math.random()), tall = line.includes('\n');
    scene.marshal.attend(dummy.x - dummy.dir * 24);
    scene.speech.forEach((s) => { if (s.on) s.t = 9999; });
    scene.say(line, { on: { get x() { return scene.marshal.x; }, lift: tall ? 14 : 4 }, wait: 40, lasts: tall ? 330 : 190 });
    Object.assign(this, { stays: tall ? 420 : 280, back: 2700 + Math.random() * 1500 });
  }

  /** ...who has other things to see to, and looks in again now and then. */
  look(ticks) {
    if (this.stays > 0 && (this.stays -= ticks) <= 0) this.scene.marshal.leave();
    if ((this.back -= ticks) > 0) return;
    this.scene.sub.setText('');
    this.host(!this.placed ? ASIDE : this.met ? STILL : WAITING);
    this.met = true;
  }

  drill(dt) {
    const { scene } = this;
    let drawn = 0;
    scene.slow = 0;
    for (this.acc += Math.min(dt, 100); this.acc >= TICK; this.acc -= TICK) {
      if (scene.duel.freeze === 0) drawn++;
      for (const e of scene.duel.drill(this.buttons())) scene.react(e);
    }
    this.look(Math.min(dt, 100) / TICK);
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
    this.scene.speech.forEach((s) => { if (s.on) s.t = 9999; }); // whatever the marshal was saying by the dummy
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
    if (!this.state.fresh || this.kind !== 'duel') { scene.dummy.dismiss(); return; }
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
  pressed(keys) { if ((this.kind === 'watch' || this.mayStep) && keys.has('start')) this.coin(); }

  /** Once a fight is decided: how many that makes. */
  boast() {
    const { won, streak } = this.state;
    if (this.over && won !== null && streak > 1) this.scene.sub.setText(`${this.names[won]}: ${streak} in a row`);
  }

  /** What the street wears, spot by spot. Nobody shuffles along when somebody else comes or goes. */
  street() {
    const field = this.kind === 'yard' ? [this.state.you] : this.state.seats;
    const here = this.state.people.filter((x) => !field.includes(x.id) && (x.on || this.kind !== 'yard')).map((x) => x.id);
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
    const side = this.kind === 'yard' ? (id === this.state.you ? this.seat : -1) : this.state.seats.indexOf(id);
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
    if (this.kind === 'yard') {
      const keys = this.scene.controls.device === 'keys', company = this.state.people.filter((x) => x.on).length > 1;
      return `Room ${this.code} · ${this.placed ? 'Waiting for a challenger' : keys ? 'Enter to step in' : 'A place is open'}${company ? this.hint : ''}`;
    }
    if (!this.live) return this.state.note;
    const out = this.missing();
    if (out) return this.absence(out, KEPT);
    if (this.kind === 'watch') {
      const at = this.inLine, keys = this.hint !== '';
      return `Room ${this.code} · ${at < 0 ? (keys ? 'Enter to put a coin down' : 'Watching') : at ? `You are ${NTH[at]} in line` : 'You are next'}${this.hint}`;
    }
    return super.statusText();
  }
}
