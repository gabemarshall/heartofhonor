// The online menu, drawn as page elements over the game.
import { serverUrl } from './fight.js';
import { Ring } from './ring.js';
import { Cup, savedSeat } from './cup.js';
import { LIVERIES, portrait } from '../livery.js';
import { placeName } from '../realms/realms.js';
import { has, opens, tell, wordFor } from '../secret.js';
import { HALL, reads, roomIn } from './entry.js';
import { LETTERS } from '../look.js';

/** What the room was asked for, if it was anything. */
const sky = ({ forecast, venue } = {}) => (venue && venue !== 'village' ? ` Arena: ${placeName(venue)}.` : '') + (forecast && forecast !== 'none' ? ` Weather: ${forecast}.` : '');

const HALLS = 'heart-of-honor-halls', LAST = 'heart-of-honor-room', KEPT_FOR = 24 * 3600e3;

const u = (n) => `calc(var(--u)*${n})`;
const CSS = `
#lobby{position:fixed;inset:0;display:none;place-items:center;z-index:5;overflow:auto;font:${u(8)}/1.5 ${LETTERS};color:#fff;
  background:repeating-conic-gradient(#08060fe6 0 25%,#08060fb8 0 50%) 0 0/${u(2)} ${u(2)}}
#lobby.open{display:grid}
#lobby form{position:relative;box-sizing:border-box;width:min(${u(200)},94vw);padding:${u(10)} ${u(12)};margin:${u(4)} 0;clip-path:var(--n);background:#1e1536;border:${u(2)} solid #6a3656;
  box-shadow:inset 0 0 0 var(--u) #08060f,inset 0 ${u(2)} 0 var(--u) #3a2a5c}
#lobby h2{margin:0 0 ${u(7)};font-size:${u(16)};line-height:1;font-weight:400;color:#ff5050;text-shadow:${u(1)} ${u(1)} 0 #08060f}
#lobby p{margin:0 0 ${u(6)};color:#e8c9a0;overflow-wrap:anywhere}
#lobby .row{display:flex;gap:${u(4)};margin:0 0 ${u(5)}}
#lobby .row:last-child{margin-bottom:0}
#lobby button,#lobby input{font:inherit;line-height:1.05;min-height:max(${u(20)},44px);box-sizing:border-box;border:0;border-radius:0;clip-path:var(--n);color:#fff;padding:0 ${u(5)};outline:none}
/* a block that stands out of the panel, and goes in when it is pressed */
#lobby button{position:relative;cursor:pointer;flex:1;background:#3a2656;text-shadow:${u(1)} ${u(1)} 0 #08060f;padding-bottom:${u(2)};
  --lit:#5c4080;--dim:#1c1030;box-shadow:inset 0 0 0 var(--u) #08060f,inset 0 ${u(2)} 0 var(--lit),inset 0 calc(var(--u)*-3) 0 var(--dim)}
#lobby button:hover{background:#4c3270}
#lobby button.main{background:#a01616;--lit:#e04038;--dim:#560a14}
#lobby button.main:hover{background:#b82020}
#lobby button:active:not(:disabled){padding:${u(2)} ${u(5)} 0;box-shadow:inset 0 0 0 var(--u) #08060f,inset 0 ${u(3)} 0 var(--dim)}
#lobby button[aria-pressed=true]{color:#ffe9a0}
#lobby button:focus-visible{color:#ffe9a0;box-shadow:inset 0 0 0 var(--u) #ffe9a0,inset 0 ${u(2)} 0 var(--lit),inset 0 calc(var(--u)*-3) 0 var(--dim)}
#lobby .row button:focus-visible::before{content:'';position:absolute;left:${u(4)};top:50%;margin-top:${u(-4)};width:${u(7)};height:${u(6)};background:var(--heart) 0 0/100% 100%;animation:heartbeat .9s steps(1) infinite}
#lobby input{width:${u(66)};background:#0f0a1e;caret-color:#ffe9a0;text-transform:uppercase;letter-spacing:.25em;box-shadow:inset 0 0 0 var(--u) #6a3656,inset 0 ${u(2)} 0 var(--u) #08060f}
#lobby input::placeholder{color:#7a6490;opacity:1}
#lobby input:focus{box-shadow:inset 0 0 0 var(--u) #ffe9a0,inset 0 ${u(2)} 0 var(--u) #08060f}
#lobby form:focus{outline:none}
#lobby .code{font-size:${u(24)};line-height:1;letter-spacing:.125em;color:#ffe9a0;text-shadow:${u(2)} ${u(2)} 0 #08060f;margin:0 0 ${u(4)}}
#lobby .code.hall{font-size:${u(16)};letter-spacing:0;text-shadow:${u(1)} ${u(1)} 0 #08060f}
#lobby input.hall{text-transform:none;letter-spacing:0;width:auto;flex:1;min-width:0}
#lobby label{color:#e8c9a0;flex:1;display:flex;gap:${u(5)};align-items:center}
#lobby label input{flex:1;min-width:0;text-transform:none;letter-spacing:0}
#lobby .fresh{margin:0 0 ${u(3)}}
#lobby .sides{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 ${u(10)}}
#lobby .knights{display:grid;grid-template-columns:repeat(4,1fr);gap:${u(3)};margin:0 0 ${u(6)};align-content:start}
#lobby .knights button{padding:${u(2)} 0 ${u(4)};min-height:0;display:grid;justify-items:center;line-height:1;overflow:hidden;white-space:nowrap}
#lobby .knights canvas{width:${u(32)};height:${u(30)};image-rendering:pixelated}
#lobby .knights button:disabled{cursor:default}
#lobby .knights button.taken{color:#a792b8;font-size:${u(8)}}
#lobby .knights button.taken canvas{opacity:.35}
#lobby .knights button[aria-pressed=true]{background:#5c3a78;box-shadow:inset 0 0 0 var(--u) #ffe9a0,inset 0 0 0 ${u(2)} #08060f}
#lobby button.main:disabled{background:#2b1b42;--lit:#3a2656;--dim:#1c1030;color:#a792b8;cursor:default}
#lobby ul{margin:0 0 ${u(6)};padding:0;list-style:none}
#lobby li{border-left:${u(4)} solid;margin:0 0 ${u(2)};padding:${u(1)} ${u(5)};color:#fff}
#lobby li small{color:#e8c9a0;font-size:inherit}
#lobby .sir{white-space:nowrap}
#lobby .here{display:grid;grid-template-columns:repeat(auto-fill,minmax(${u(85)},1fr));gap:0 ${u(6)}}
#lobby form.wide{width:min(${u(390)},96vw)}
#lobby .bracket{display:grid;grid-template-columns:repeat(4,1fr);gap:${u(2)} ${u(5)};margin:0 0 ${u(6)}}
#lobby .bracket>b{color:#e8c9a0;font-weight:400;align-self:end}
#lobby .game{border:var(--u) solid #6a3656;background:#0f0a1e;align-self:center;clip-path:var(--n)}
#lobby .game.now{border-color:#ffe9a0}
#lobby .game div{padding:${u(1)} ${u(4)};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-height:${u(11)}}
#lobby .game div+div{border-top:var(--u) solid #6a3656}
#lobby .game .won{color:#ffe9a0}
#lobby .game .lost{color:#a792b8;text-decoration:line-through}
#lobby .game .tbd{color:#a792b8}
#lobby .next{color:#fff}
@media (max-width:620px){#lobby .sides{grid-template-columns:minmax(0,1fr);gap:${u(8)}}}
@media (max-width:560px){#lobby .bracket{grid-template-columns:repeat(2,1fr)}}
@media (max-height:480px){#lobby .fresh{display:none}#lobby .row{margin-bottom:6px}#lobby button,#lobby input{min-height:40px}#lobby .knights canvas{width:48px;height:45px}#lobby .knights{gap:4px;margin-bottom:6px}#lobby .knights button{min-height:0}
  #lobby .code{font-size:32px;margin:0 0 4px}#lobby form.wide,#lobby form{padding:10px 14px}#lobby h2{font-size:16px;margin-bottom:8px}}
#invite{position:fixed;left:50%;bottom:calc(max(4px,env(safe-area-inset-bottom)) + 28px);transform:translateX(-50%);z-index:3;height:36px;padding:0 14px 2px;border:0;clip-path:var(--n);cursor:pointer;outline:none;
  font:16px/1 ${LETTERS};color:#fff;background:#3a2656;text-shadow:2px 2px 0 #08060f;box-shadow:inset 0 0 0 2px #08060f,inset 0 4px 0 #5c4080,inset 0 -6px 0 #1c1030}
#invite:hover{background:#4c3270}
#invite:active{padding:2px 14px 0;box-shadow:inset 0 0 0 2px #08060f,inset 0 6px 0 #1c1030}
#netstatus{position:fixed;left:50%;bottom:max(4px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:3;pointer-events:none;white-space:nowrap;
  font:16px/1 ${LETTERS};color:#e8c9a0;background:#08060fd0;padding:5px 8px 3px}
#netstatus:empty{display:none}`;

const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};

const INVITE = 'Copy invite link';
/** For whoever has not said what they are called. */
const NAMELESS = ['Bramble', 'Thistle', 'Pudding', 'Turnip', 'Barley', 'Nettle', 'Crumb', 'Rook', 'Marrow', 'Clover', 'Badger', 'Parsnip', 'Acorn', 'Mustard', 'Hobnail', 'Kettle', 'Fennel', 'Bristle', 'Pickle', 'Magpie', 'Tansy', 'Button', 'Gravel', 'Dumpling'];
const codeClass = (code) => (HALL.test(code) ? 'code hall' : 'code');

export class Lobby {
  constructor(scene) {
    this.scene = scene;
    document.head.append(el('style', { textContent: CSS }));
    this.root = el('div', { id: 'lobby' });
    this.bar = el('div', { id: 'netstatus' });
    this.bar.setAttribute('role', 'status');
    this.invite = this.button(INVITE, () => this.ask());
    this.invite.id = 'invite';
    this.invite.style.display = 'none';
    document.body.append(this.root, this.bar, this.invite);
    scene.events.on('update', () => this.asking(scene.online));
    // Typing a room code must not also swing a spear.
    for (const type of ['keydown', 'keyup']) this.root.addEventListener(type, (e) => {
      e.stopPropagation();
      if (type === 'keydown' && e.code === 'Escape') this.escape?.();
      if (e.repeat && e.code === 'Enter') e.preventDefault(); // still held from choosing Play Online
    });
    const here = new URL(location.href), code = here.searchParams.get('room');
    if (code) {
      here.searchParams.delete('room');
      history.replaceState(null, '', here);
      this.join(code);
      return;
    }
    const seat = savedSeat();
    if (seat) this.rejoin(seat);
  }

  /** The last room they were in, on this device: { code, kind, token, at }. The token has their place and their name back for them, if it has not been long. */
  get last() {
    try {
      const { code, kind, token, at } = JSON.parse(localStorage.getItem(LAST)) ?? {};
      return roomIn(code) === code && typeof token === 'string' && Date.now() - at < KEPT_FOR ? { code, kind, token } : null;
    } catch { return null; }
  }
  /** They are in this one now. */
  remember({ code, token }, kind) {
    // For as long as they are in it, so that another tab does not take their place for them: see `mine`.
    this.release?.();
    navigator.locks?.request(`heart-of-honor-${token}`, () => new Promise((done) => { this.release = done; })).catch(() => {});
    try { localStorage.setItem(LAST, JSON.stringify({ code, kind, token, at: Date.now() })); } catch { /* private mode */ }
  }

  /** Who they were in this room, if it is the last one they were in and no other tab is being them just now. */
  async mine(code) {
    const { last } = this;
    if (last?.code !== code || !navigator.locks) return {};
    try { return (await navigator.locks.query()).held.some((l) => l.name === `heart-of-honor-${last.token}`) ? {} : { token: last.token }; } catch { return {}; }
  }

  /** The lasting rooms made on this device, with their keys: { code, key }. */
  get halls() { try { const all = JSON.parse(localStorage.getItem(HALLS)) ?? []; return Array.isArray(all) ? all.filter((h) => HALL.test(h?.code) && typeof h.key === 'string') : []; } catch { return []; } }
  set halls(all) { try { localStorage.setItem(HALLS, JSON.stringify(all)); } catch { /* private mode */ } }

  /** Making one, and what there is to do with each. Not for everybody yet: see secret.js. */
  hallMenu(problem = '') {
    this.escape = () => this.menu();
    const row = (...kids) => el('div', { className: 'row' }, ...kids), { halls } = this;
    const name = el('input', { className: 'hall', maxLength: 16, placeholder: "Gabe's castle", autocomplete: 'off', spellcheck: false });
    name.setAttribute('aria-label', 'Name of the room');
    name.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); this.build(name.value); } };
    this.panel('Lasting rooms', ...(problem ? [el('p', { textContent: problem })] : []),
      ...halls.flatMap(({ code, key }) => {
        const gone = this.button('Delete', () => {
          if (gone.textContent === 'Delete') { gone.textContent = 'Really?'; return; }
          this.raze(code, key);
        });
        return [el('p', { className: 'code hall', textContent: code }), row(this.button('Open', () => this.join(code), true), this.copyButton(`${serverUrl()}/?room=${code}`), gone)];
      }),
      ...(has('hall') ? [el('p', { className: 'fresh', textContent: 'A new one, with the arena and weather you have chosen. Anybody with its link can come in, for as long as somebody does every month.' }), row(name, this.button('Make it', () => this.build(name.value)))] : []),
      row(this.button('Back', () => this.menu())));
  }

  async build(name) {
    if (!name.trim()) return this.hallMenu('Give it a name first.');
    this.busy('Raising the walls...');
    const ticket = this.ticket = {};
    try {
      const r = await fetch(`${serverUrl()}/api/hall`, { method: 'POST', body: JSON.stringify({ word: wordFor('hall'), name, weather: this.scene.forecast, arena: this.scene.venue }) });
      if (!r.ok) throw new Error(r.status);
      const { code, key } = await r.json();
      this.halls = [...this.halls, { code, key }]; // whatever they have gone on to do, they have the key
      if (this.ticket === ticket && this.isOpen) this.hallMenu();
    } catch { if (this.ticket === ticket) this.hallMenu('That did not work. Try another name.'); }
  }

  /** Down it comes, for everybody. */
  async raze(code, key) {
    this.busy(`Deleting ${code}...`);
    const ticket = this.ticket = {};
    try {
      const r = await fetch(`${serverUrl()}/api/hall/${code}/close`, { method: 'POST', body: JSON.stringify({ key }) });
      const { kind } = r.ok ? {} : await (await fetch(`${serverUrl()}/api/room/${code}`)).json();
      if (kind) throw new Error('still there');
      this.halls = this.halls.filter((h) => h.code !== code);
      if (this.ticket === ticket) this.hallMenu(`${code} is gone.`);
    } catch { if (this.ticket === ticket) this.hallMenu('Could not delete it. Try again.'); }
  }

  /** Offers the way back to it on `row`, once the server says it is still there. */
  async wayBack(row, code) {
    const { last } = this;
    if (!last || code || this.halls.some((h) => h.code === last.code)) return;
    try {
      const { kind } = await (await fetch(`${serverUrl()}/api/room/${last.code}`)).json();
      if (kind !== last.kind || !row.isConnected) return;
      row.append(this.button(`Back to room ${last.code}`, async () => {
        this.busy(`Joining ${last.code}...`);
        this.pending = this.connect(kind, last.code, this, { ...await this.mine(last.code), name: this.called, livery: this.livery });
      }, true));
      row.style.display = '';
    } catch { /* they can still type it */ }
  }

  connect(kind, code, ui, extra) { return new (kind === 'cup' ? Cup : Ring)(this.scene, code, ui, extra); }

  get isOpen() { return this.root.classList.contains('open'); }

  rejoin({ code, token, name, livery }) {
    this.busy(`Rejoining ${code}...`);
    this.pending = this.connect('cup', code, this, { token, name, livery });
  }

  panel(title, ...kids) {
    this.cupShown = null;
    const form = el('form', { onsubmit: (e) => e.preventDefault() }, el('h2', { textContent: title }), ...kids);
    this.root.replaceChildren(form);
    this.root.classList.add('open');
    (form.querySelector('[data-focus]') ?? form.querySelector('button')).focus();
  }
  /** Lets a gamepad work the panel: move between its buttons, press them, go back. */
  steer({ dx, dy, ok, back }) {
    const stops = [...this.root.querySelectorAll('button:not(:disabled), input')];
    const at = stops.indexOf(document.activeElement);
    if (back) this.escape?.();
    else if (at < 0 ? dx || dy || ok : dx || dy) stops[at < 0 ? 0 : (at + (dy || dx) + stops.length) % stops.length]?.focus();
    else if (ok) stops[at].click();
  }

  /** Focus the panel itself, so a stray Enter presses nothing. */
  wide() {
    const form = this.root.firstChild;
    form.classList.add('wide');
    form.tabIndex = -1;
    form.focus();
  }

  /** Pick a knight. `holders` maps colours that are taken to who has them. */
  knights(chosen, onpick, { holders = {}, locked = false } = {}) {
    const { start, ticks } = this.scene.cache.json.get('moves').moves.idle;
    const frame = start + ticks.length; // on guard, spear level
    return el('div', { className: 'knights' }, ...LIVERIES.map((l, i) => {
      const face = portrait(this.scene, el('canvas', { width: 32, height: 30 }), i, frame, 18, 14);
      const holder = holders[i];
      const b = el('button', { type: 'button', disabled: !!holder || (locked && i !== chosen), className: holder || (locked && i !== chosen) ? 'taken' : '', onclick: () => !locked && onpick(i) }, face, holder ?? l.name);
      b.setAttribute('aria-pressed', String(i === chosen));
      b.setAttribute('aria-label', holder ? `${l.name}, taken by ${holder}` : l.name);
      return b;
    }));
  }

  button(text, onclick, main) { return el('button', { type: 'button', textContent: text, onclick, className: main ? 'main' : '' }); }
  close() { this.cupShown = null; this.root.classList.remove('open'); this.root.replaceChildren(); document.activeElement?.blur?.(); }
  status(text) { if (this.bar.textContent !== text) this.bar.textContent = text; }
  cancel(reason) { const n = this.pending; this.pending = null; n?.end(reason); }

  menu(problem = '', code = '') {
    this.escape = () => this.close();
    if (!serverUrl()) return this.panel('Play online', el('p', { textContent: 'This copy is a file on your computer. Open the game from its web address to play online.' }), el('div', { className: 'row' }, this.button('Back', () => this.close())));
    const hall = HALL.test(code.toLowerCase());
    const input = el('input', { className: hall ? 'hall' : '', maxLength: 200, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, placeholder: 'CODE', value: hall ? code.toLowerCase() : code.slice(0, 4).toUpperCase() });
    input.setAttribute('aria-label', 'Room code');
    input.setAttribute('autocorrect', 'off');
    input.oninput = () => input.classList.toggle('hall', input.value.length > 4); // more than a code: a name, or a link
    const name = el('input', { maxLength: 10, placeholder: 'Your name', autocomplete: 'off', spellcheck: false, value: this.name });
    name.oninput = () => { this.name = name.value; };
    name.onkeydown = (e) => { if (e.key === 'Enter') e.preventDefault(); };
    const join = this.button('Join room', () => this.join(input.value), !!code);
    if (code) join.dataset.focus = '';
    input.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); this.join(input.value); } };
    const create = this.button('Create room', () => this.create('duel'), !code);
    const cup = this.button('Tournament', () => this.create('cup'));
    const { scene } = this, turn = (what) => this.button('', () => { scene[what](1); label(); });
    const arena = turn('turnArena'), weather = turn('turnWeather');
    const label = () => { arena.textContent = `Arena: ${placeName(scene.venue)}`; weather.textContent = `Weather: ${scene.forecast}`; };
    label();
    if (!code) create.dataset.focus = '';
    const row = (...kids) => el('div', { className: 'row' }, ...kids);
    const back = row();
    back.style.display = 'none';
    this.wayBack(back, code);
    const shelf = el('div');
    const show = () => shelf.replaceChildren(this.knights(this.livery, (i) => { this.livery = i; show(); }));
    show();
    this.panel('Play online',
      ...(problem ? [el('p', { textContent: problem })] : []),
      el('div', { className: 'sides' },
        el('div', {}, back, row(el('label', { className: 'sir' }, 'Sir', name)), row(input, join), el('p', { className: 'fresh', textContent: 'Or a new room:' }), row(arena, weather), row(create, cup), ...(has('hall') || this.halls.length ? [row(this.button('Lasting rooms', () => this.hallMenu()))] : []), row(this.button('Back', () => this.close()))),
        el('div', {}, shelf)));
    this.root.firstChild.classList.add('wide');
  }

  busy(text) {
    this.escape = () => { this.cancel(''); this.menu(); };
    this.panel('Play online', el('p', { textContent: text }), el('div', { className: 'row' }, this.button('Cancel', () => this.escape())));
  }

  get name() { try { return this.typed ?? localStorage.getItem('heart-of-honor-name') ?? ''; } catch { return this.typed ?? ''; } }
  set name(v) { this.typed = v; try { localStorage.setItem('heart-of-honor-name', v); } catch { /* private mode */ } }

  get called() { return this.name.trim() || (this.alias ??= NAMELESS[Math.floor(Math.random() * NAMELESS.length)]); }

  /** The colours you like best. In a room, whoever got there first keeps theirs. */
  get livery() { try { return this.liked ?? Number(localStorage.getItem('heart-of-honor-livery') ?? 0); } catch { return this.liked ?? 0; } }
  set livery(i) { this.liked = i; try { localStorage.setItem('heart-of-honor-livery', i); } catch { /* private mode */ } }

  async create(kind) {
    this.busy('Opening a room...');
    const ticket = this.ticket = {};
    try {
      const r = await fetch(`${serverUrl()}/api/room?wounds=1&kind=${kind}&weather=${this.scene.forecast}&arena=${this.scene.venue}`, { method: 'POST' });
      if (!r.ok) throw new Error(r.status);
      const { code } = await r.json();
      if (this.ticket === ticket && this.isOpen) this.pending = this.connect(kind, code, this, { name: this.called, livery: this.livery });
    } catch { if (this.ticket === ticket) this.menu('Could not reach the server.'); }
  }

  async join(text) {
    const { room: code, word } = reads(text, opens), what = word && tell(word);
    if (!code && what === 'hall') return this.hallMenu();
    if (!code && what === 'master') { this.close(); this.scene.meetMaster(); return; }
    if (!code) return this.menu('A room code is four letters.');
    this.busy(`Joining ${code}...`);
    const ticket = this.ticket = {};
    try {
      const { kind } = await (await fetch(`${serverUrl()}/api/room/${code}`)).json(), who = await this.mine(code);
      if (this.ticket !== ticket || !this.isOpen) return;
      if (kind) this.pending = this.connect(kind, code, this, { ...who, name: this.called, livery: this.livery });
      else this.menu('No room with that code.');
    } catch { if (this.ticket === ticket) this.menu('Could not reach the server.'); }
  }

  copyButton(link) {
    const copy = this.button('Copy link', async () => {
      try { await navigator.clipboard.writeText(link); copy.textContent = 'Copied'; } catch { copy.textContent = 'Copy it from above'; }
    });
    return copy;
  }

  // Tournament screens: who is here, then the bracket between fights.
  cup(cup, state) {
    const key = JSON.stringify(state);
    if (this.isOpen && this.cupShown === key) return;
    this.pending = cup;
    this.escape = null;
    const leave = this.button('Leave', () => { cup.end(''); this.close(); });
    if (state.phase === 'lobby') this.cupLobby(cup, state, leave);
    else this.cupBracket(cup, state, leave);
    this.cupShown = key;
  }

  cupLobby(cup, state, leave) {
    const link = `${serverUrl()}/?room=${state.code}`, { people } = state, mine = state.you === state.host;
    const me = people.find((x) => x.id === state.you), others = people.filter((x) => x !== me), bots = 4 - people.length;
    const waiting = people.filter((x) => x.on && !x.locked);
    const start = this.button('Start', () => cup.send({ t: 'start' }), true);
    start.disabled = people.length < 2 || waiting.length > 0;
    const lock = this.button(me.locked ? 'Change colors' : 'Lock in', () => cup.send({ t: 'lock', on: !me.locked }), !me.locked);
    const row = (...kids) => el('div', { className: 'row' }, ...kids);
    const news = people.length < 2 ? 'Waiting for more knights. Up to four can play.'
      : waiting.length ? `Not locked in: ${waiting.map((x) => (x === me ? 'you' : x.name)).join(', ')}.`
        : `${bots ? `${bots} beginner bot${bots > 1 ? 's' : ''} will fill in. ` : ''}${mine ? 'Everyone is ready.' : `Waiting for ${people[0].name} to start.`}`;
    this.panel('Tournament', el('div', { className: 'sides' },
      el('div', {}, el('p', { className: 'code', textContent: state.code }), el('p', { textContent: link }),
        el('ul', {}, ...people.map((x) => el('li', { style: `border-color:#${LIVERIES[x.livery].tint.toString(16)}` },
          `${x.name}${x === me ? ' (you)' : ''} `, el('small', { textContent: !x.on ? 'away' : x.locked ? 'locked in' : 'choosing' })))),
        el('p', { textContent: news + sky(state) }),
        row(...(mine && people.length > 1 ? [start] : []), this.copyButton(link), leave)),
      el('div', {}, this.knights(me.livery, (i) => { this.livery = i; cup.send({ t: 'pick', c: i }); },
        { holders: Object.fromEntries(others.map((x) => [x.livery, x.name])), locked: me.locked }), row(lock))));
    this.wide();
  }

  cupBracket(cup, state, leave) {
    const { games, slots, now, phase } = state;
    const label = (p) => (p === undefined ? '...' : `${slots[p].name}${slots[p].id ? '' : ' (bot)'}`);
    const card = (i) => {
      const g = games[i];
      const place = (seat) => g?.[seat ? 'b' : 'a'];
      const line = (seat) => el('div', { style: g ? `border-left:8px solid #${LIVERIES[slots[place(seat)].livery].tint.toString(16)}` : '', textContent: label(place(seat)), className: !g ? 'tbd' : g.w === null ? '' : g.w === seat ? 'won' : 'lost' });
      return el('div', { className: `game${phase === 'ready' && i === now ? ' now' : ''}` }, line(0), line(1));
    };
    const head = (t) => el('b', { textContent: t });
    const bracket = el('div', { className: 'bracket' },
      head('Round 1'), head('Winners'), head('Last chance'), head('Championship'), card(0), card(2), card(4), card(5),
      head('Round 1'), head('Losers'), head(''), head(''), card(1), card(3));
    const row = [];
    let title, text;
    if (phase === 'done') {
      const g = games[5], champion = slots[g.w ? g.b : g.a];
      title = `${champion.name} is the champion`;
      text = 'Honor is satisfied.';
      row.push(this.button('New tournament', () => cup.send({ t: 'again' }), true));
    } else {
      const g = games[now], pair = [slots[g.a], slots[g.b]], seat = pair.findIndex((s) => s.id === state.you);
      title = ['Round 1', 'Round 1', "Winners' final", "Losers' bracket", 'Last chance', 'The championship'][now];
      text = `${label(g.a)} against ${label(g.b)}. `;
      if (seat < 0) text += 'You will watch this one.';
      else if (state.ready[seat]) text += `Waiting for ${pair[1 - seat].name}.`;
      else {
        text += 'You are up!';
        const go = this.button('Ready', () => cup.send({ t: 'ready', m: state.m }), true);
        row.push(go);
      }
    }
    this.panel(title, ...(state.note ? [el('p', { textContent: state.note })] : []), el('p', { className: 'next', textContent: text }), bracket,
      el('div', { className: 'row' }, ...row, leave));
    this.wide();
  }

  /** In an open room with no fight on: the link, who is here, and the way out. Only when it is asked for. */
  waiting(ring) {
    const { state, code } = ring, { people, seats, you } = state, others = people.filter((x) => x.id !== you), close = () => this.close();
    this.escape = close;
    const act = (text, t, main) => this.button(text, () => { ring.send({ t }); close(); }, main);
    const step = ring.placed ? (others.length ? [act('Just watch', 'down')] : []) : [act('Step in', 'up', true)];
    this.panel(others.length ? 'In this room' : 'Nobody here yet', el('p', { className: codeClass(code), textContent: code }), el('p', { textContent: `${serverUrl()}/?room=${code}` }),
      ...(others.length ? [el('ul', { className: 'here' }, ...people.map((x) => el('li', { style: `border-color:#${LIVERIES[x.livery].tint.toString(16)}` },
        `${x.name}${x.id === you ? ' (you)' : ''} `, el('small', { textContent: !x.on ? 'away' : seats.includes(x.id) ? 'ready to fight' : 'watching' }))))] : []),
      el('div', { className: 'row' }, this.copyButton(`${serverUrl()}/?room=${code}`), ...step),
      el('div', { className: 'row' }, this.button('Keep practicing', close, !step.length || ring.placed), this.button('Leave', () => { ring.end(''); close(); })));
  }

  /** The way to ask somebody in, for as long as there is nobody to fight. It is beside the game and never in front of it. */
  asking(ring) {
    const show = ring?.kind === 'yard' && !this.isOpen && !this.scene.talker?.isOpen;
    if (show === this.asks) return;
    this.asks = show;
    this.invite.style.display = show ? '' : 'none';
  }

  async ask() {
    const { online } = this.scene, link = `${serverUrl()}/?room=${online?.code}`;
    this.invite.blur();
    if (matchMedia('(pointer: coarse)').matches && navigator.share) { try { await navigator.share({ title: 'Heart of Honor', text: 'I challenge you!', url: link }); } catch { /* they thought better of it */ } return; }
    let said = 'Link copied!';
    try { await navigator.clipboard.writeText(link); } catch { this.waiting(online); return; }
    this.invite.textContent = said;
    setTimeout(() => { this.invite.textContent = INVITE; }, 1800);
  }

  leaving() {
    const { online } = this.scene;
    if (this.isOpen || !online) return;
    if (online.kind === 'yard') return this.waiting(online);
    this.escape = () => this.close();
    const cup = online instanceof Cup, watching = online.kind === 'watch', link = `${serverUrl()}/?room=${online.code}`;
    this.panel(cup ? 'Leave the tournament?' : watching ? 'Leave the room?' : 'Leave the match?',
      el('p', { textContent: cup ? 'You forfeit, and a bot takes your place.' : watching ? 'You can come back with the same code.' : 'The fight does not pause.' }),
      ...(cup ? [] : [el('p', { className: codeClass(online.code), textContent: online.code }), el('div', { className: 'row' }, this.copyButton(link))]),
      ...(watching && online.coin ? [el('div', { className: 'row' }, this.button(online.inLine < 0 ? 'Put a coin down to be next' : 'Take my coin back', () => { online.coin(); this.close(); }))] : []),
      ...(cup || watching ? [] : [el('div', { className: 'row' }, this.button('Give up my place and watch', () => { online.send({ t: 'down' }); this.close(); }))]),
      el('div', { className: 'row' }, this.button(watching ? 'Keep watching' : 'Keep fighting', () => this.close()), this.button('Leave', () => { online.end(''); this.close(); }, true)),
      el('div', { className: 'row' }, this.button(this.scene.chatty ? 'Mute the others' : 'Hear the others', () => { this.scene.toggleChat(); this.close(); })));
  }

  ended(reason) { this.release?.(); this.pending = null; this.ticket = null; if (reason) this.menu(reason); }
}
