// The online menu, drawn as page elements over the game.
import { Online, serverUrl } from './fight.js';
import { Cup, savedSeat } from './cup.js';
import { LIVERIES } from '../livery.js';

const CSS = `
#lobby{position:fixed;inset:0;display:none;place-items:center;background:#08060fcc;z-index:5;overflow:auto;
  font:16px/1.4 ui-monospace,Menlo,Consolas,monospace;color:#fff}
#lobby.open{display:grid}
#lobby form{box-sizing:border-box;width:min(400px,94vw);padding:20px 24px;background:#1e1536;border:3px solid #6a3656;margin:8px 0}
#lobby h2{margin:0 0 12px;font-size:22px;color:#ff5050}
#lobby p{margin:0 0 12px;color:#e8c9a0;overflow-wrap:anywhere}
#lobby .row{display:flex;gap:8px;margin:0 0 12px}
#lobby button,#lobby input{font:inherit;min-height:44px;box-sizing:border-box;border-radius:0;border:2px solid #6a3656;background:#2b1b42;color:#fff;padding:0 14px}
#lobby button{cursor:pointer;flex:1}
#lobby button:hover{background:#4c2852}
#lobby button.main{background:#a01616;border-color:#ff5050}
#lobby button[aria-pressed=true]{border-color:#ffe9a0;color:#ffe9a0}
#lobby input{width:130px;text-transform:uppercase;letter-spacing:.25em}
#lobby form:focus{outline:none}
#lobby button:focus-visible,#lobby input:focus-visible{outline:2px solid #ffe9a0;outline-offset:2px}
#lobby .code{font-size:44px;letter-spacing:.2em;color:#ffe9a0;margin:0 0 8px}
#lobby label{color:#e8c9a0;flex:1;display:flex;gap:10px;align-items:center}
#lobby label input{flex:1;min-width:0;text-transform:none;letter-spacing:0}
#lobby form.wide{width:min(780px,96vw);padding:14px 18px}
#lobby .bracket{display:grid;grid-template-columns:repeat(4,1fr);gap:4px 10px;margin:0 0 12px;font-size:14px}
#lobby .bracket>b{color:#e8c9a0;font-size:12px;font-weight:400;align-self:end}
#lobby .game{border:2px solid #6a3656;background:#2b1b42;align-self:center}
#lobby .game.now{border-color:#ffe9a0}
#lobby .game div{padding:3px 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-height:20px}
#lobby .game div+div{border-top:1px solid #6a3656}
#lobby .game .won{color:#ffe9a0;font-weight:700}
#lobby .game .lost{color:#a792b8;text-decoration:line-through}
#lobby .game .tbd{color:#a792b8}
#lobby .next{font-size:18px;color:#fff}
#lobby ul{margin:0 0 12px;padding:0;list-style:none}
#lobby li{padding:4px 0;color:#fff}
@media (max-width:560px){#lobby .bracket{grid-template-columns:repeat(2,1fr)}}
#netstatus{position:fixed;left:50%;bottom:max(4px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:3;pointer-events:none;
  font:12px ui-monospace,Menlo,Consolas,monospace;color:#e8c9a0;background:#08060fb0;padding:2px 8px}
#netstatus:empty{display:none}`;

const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};

export class Lobby {
  constructor(scene) {
    this.scene = scene;
    document.head.append(el('style', { textContent: CSS }));
    this.root = el('div', { id: 'lobby' });
    this.bar = el('div', { id: 'netstatus' });
    this.bar.setAttribute('role', 'status');
    document.body.append(this.root, this.bar);
    // Typing a room code must not also swing a spear.
    for (const type of ['keydown', 'keyup']) this.root.addEventListener(type, (e) => {
      e.stopPropagation();
      if (type === 'keydown' && e.code === 'Escape') this.escape?.();
    });
    const here = new URL(location.href), code = here.searchParams.get('room');
    if (code) {
      here.searchParams.delete('room');
      history.replaceState(null, '', here);
      this.menu('', code);
      return;
    }
    const seat = savedSeat();
    if (seat) this.rejoin(seat);
  }

  connect(kind, code, ui, extra) { return new (kind === 'cup' ? Cup : Online)(this.scene, code, ui, extra); }

  get available() { const { scene } = this; return !this.isOpen && !scene.online && !scene.act && ['title', 'match'].includes(scene.mode); }
  get isOpen() { return this.root.classList.contains('open'); }

  rejoin({ code, token, name }) {
    this.busy(`Rejoining ${code}...`);
    this.pending = this.connect('cup', code, this, { token, name });
  }

  panel(title, ...kids) {
    this.cupShown = null;
    const form = el('form', { onsubmit: (e) => e.preventDefault() }, el('h2', { textContent: title }), ...kids);
    this.root.replaceChildren(form);
    this.root.classList.add('open');
    (form.querySelector('[data-focus]') ?? form.querySelector('button')).focus();
  }
  button(text, onclick, main) { return el('button', { type: 'button', textContent: text, onclick, className: main ? 'main' : '' }); }
  close() { this.cupShown = null; this.root.classList.remove('open'); this.root.replaceChildren(); document.activeElement?.blur?.(); }
  status(text) { if (this.bar.textContent !== text) this.bar.textContent = text; }
  cancel(reason) { const n = this.pending; this.pending = null; n?.end(reason); }

  menu(problem = '', code = '') {
    this.escape = () => this.close();
    if (!serverUrl()) return this.panel('Play online', el('p', { textContent: 'This copy is a file on your computer. Open the game from its web address to play online.' }), el('div', { className: 'row' }, this.button('Back', () => this.close())));
    let { wounds } = this.scene;
    const modes = [['Wounds', true], ['One hit', false]].map(([label, value]) => {
      const b = this.button(label, () => { wounds = value; modes.forEach((m) => m.sync()); });
      b.sync = () => b.setAttribute('aria-pressed', String(wounds === value));
      b.sync();
      return b;
    });
    const input = el('input', { maxLength: 4, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, placeholder: 'CODE', value: code.slice(0, 4).toUpperCase() });
    input.setAttribute('aria-label', 'Room code');
    const name = el('input', { maxLength: 8, autocomplete: 'off', spellcheck: false, value: this.name });
    name.oninput = () => { this.name = name.value; };
    name.onkeydown = (e) => { if (e.key === 'Enter') e.preventDefault(); };
    const join = this.button('Join room', () => this.join(input.value), !!code);
    if (code) join.dataset.focus = '';
    input.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); this.join(input.value); } };
    const create = this.button('Create room', () => this.create(wounds, 'duel'), !code);
    const cup = this.button('Tournament', () => this.create(wounds, 'cup'));
    if (!code) create.dataset.focus = '';
    this.panel('Play online',
      ...(problem ? [el('p', { textContent: problem })] : []),
      el('div', { className: 'row' }, el('label', {}, 'Name', name)),
      el('div', { className: 'row' }, ...modes),
      el('div', { className: 'row' }, create, cup),
      el('div', { className: 'row' }, input, join),
      el('div', { className: 'row' }, this.button('Back', () => this.close())));
  }

  busy(text) {
    this.escape = () => { this.cancel(''); this.menu(); };
    this.panel('Play online', el('p', { textContent: text }), el('div', { className: 'row' }, this.button('Cancel', () => this.escape())));
  }

  get name() { try { return this.typed ?? localStorage.getItem('heart-of-honor-name') ?? ''; } catch { return this.typed ?? ''; } }
  set name(v) { this.typed = v; try { localStorage.setItem('heart-of-honor-name', v); } catch { /* private mode */ } }

  async create(wounds, kind) {
    this.busy('Opening a room...');
    const ticket = this.ticket = {};
    try {
      const r = await fetch(`${serverUrl()}/api/room?wounds=${wounds ? 1 : 0}&kind=${kind}`, { method: 'POST' });
      if (!r.ok) throw new Error(r.status);
      const { code } = await r.json();
      if (this.ticket === ticket && this.isOpen) this.pending = this.connect(kind, code, this, { name: this.name });
    } catch { if (this.ticket === ticket) this.menu('Could not reach the server.'); }
  }

  async join(text) {
    const code = text.trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(code)) return this.menu('A room code is four letters.');
    this.busy(`Joining ${code}...`);
    const ticket = this.ticket = {};
    try {
      const { kind } = await (await fetch(`${serverUrl()}/api/room/${code}`)).json();
      if (this.ticket !== ticket || !this.isOpen) return;
      if (kind) this.pending = this.connect(kind, code, this, { name: this.name });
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
    const bots = 4 - people.length;
    const start = this.button('Start', () => cup.send({ t: 'start' }), true);
    start.disabled = people.length < 2;
    this.panel('Tournament', el('p', { className: 'code', textContent: state.code }), el('p', { textContent: link }),
      el('ul', {}, ...people.map((x) => el('li', { textContent: `${x.name}${x.id === state.you ? ' (you)' : ''}${x.on ? '' : ' (away)'}` }))),
      el('p', { textContent: people.length < 2 ? 'Waiting for more knights. Up to four can play.'
        : `${bots ? `${bots} beginner bot${bots > 1 ? 's' : ''} will fill in. ` : ''}${mine ? '' : `Waiting for ${people[0].name} to start.`}` }),
      el('div', { className: 'row' }, ...(mine && people.length > 1 ? [start] : []), this.copyButton(link), leave));
  }

  cupBracket(cup, state, leave) {
    const { games, slots, now, phase } = state;
    const label = (p) => (p === undefined ? '...' : `${slots[p].name}${slots[p].id ? '' : ' (bot)'}`);
    const card = (i) => {
      const g = games[i];
      const place = (seat) => g?.[seat ? 'b' : 'a'];
      const line = (seat) => el('div', { style: g ? `border-left:8px solid #${LIVERIES[place(seat)].tint.toString(16)}` : '', textContent: label(place(seat)), className: !g ? 'tbd' : g.w === null ? '' : g.w === seat ? 'won' : 'lost' });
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
    this.root.firstChild.classList.add('wide');
    // Focus the panel, not a button: a stray Enter must not leave or restart.
    this.root.firstChild.tabIndex = -1;
    this.root.firstChild.focus();
  }

  waiting(code, wounds) {
    const link = `${serverUrl()}/?room=${code}`;
    const copy = this.copyButton(link);
    copy.className = 'main';
    this.escape = () => { this.cancel(''); this.menu(); };
    this.panel('Waiting for a challenger', el('p', { className: 'code', textContent: code }),
      el('p', { textContent: link }), el('p', { textContent: wounds ? 'Wounds, first to three' : 'One hit, first to five' }),
      el('div', { className: 'row' }, copy, this.button('Cancel', () => this.escape())));
  }

  leaving() {
    const { online } = this.scene;
    if (this.isOpen || !online) return;
    this.escape = () => this.close();
    this.panel(online.state ? 'Leave the tournament?' : 'Leave the match?', el('p', { textContent: online.state ? 'You forfeit, and a bot takes your place.' : 'The fight does not pause.' }),
      el('div', { className: 'row' }, this.button('Keep fighting', () => this.close()), this.button('Leave', () => { online.end(''); this.close(); }, true)));
  }

  ended(reason) { this.pending = null; this.ticket = null; if (reason) this.menu(reason); }
}
