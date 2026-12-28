// Talking to the other people in an online game. The words appear over your knight. While you type you are not fighting,
// and everyone can see that you are at it. The server uses the rules at the top; the rest is the box you type in.

import { LETTERS } from '../look.js';

export const CHAT = {
  most: 30,        // letters in a message
  rest: 3000,      // ms between one and the next
  slack: 400,      // the server forgives this much, as messages bunch up on the way
};

/** What is left of a message once everything the game's font cannot draw has gone. */
export const clean = (typed) => String(typed ?? '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[^ -~]/g, '').replace(/ +/g, ' ').trim().slice(0, CHAT.most).trim();

/** The server's side: what to pass on when `who` sends `m`, or null for nothing. */
export function hears(who, m, now = Date.now()) {
  if (m.t === 'typing') return { t: 'typing', on: m.on };
  const s = clean(m.s);
  if (!s || now - (who.spokeAt ?? -Infinity) < CHAT.rest - CHAT.slack) return null;
  who.spokeAt = now;
  return { t: 'said', s };
}

export const CHECK = {
  say: (m) => typeof m.s === 'string' && m.s.length <= CHAT.most * 4,
  typing: (m) => typeof m.on === 'boolean',
};

const CSS = `
#chat{position:fixed;left:50%;bottom:max(28px,calc(env(safe-area-inset-bottom) + 24px));transform:translateX(-50%);z-index:4;display:none;margin:0}
#chat.open{display:block}
#chat input{font:16px ${LETTERS};clip-path:var(--n);box-sizing:border-box;width:min(340px,86vw);height:40px;padding:0 12px;border-radius:0;border:2px solid #ffe9a0;background:#1e1536f0;color:#fff;outline:none}
#chat.wait input{border-color:#a01616}
@media (pointer:coarse){#chat{bottom:auto;top:max(12px,env(safe-area-inset-top))}}`;

export class Chat {
  constructor(scene) {
    this.scene = scene;
    this.next = 0; // when we may speak again
    const style = document.createElement('style');
    style.textContent = CSS;
    this.form = document.createElement('form');
    this.form.id = 'chat';
    this.input = Object.assign(document.createElement('input'), { maxLength: CHAT.most, autocomplete: 'off', spellcheck: false, placeholder: 'Say something', enterKeyHint: 'send' });
    this.input.setAttribute('aria-label', 'Message');
    this.form.append(this.input);
    document.head.append(style);
    document.body.append(this.form);
    // Letters must not swing a spear.
    for (const type of ['keydown', 'keyup']) this.form.addEventListener(type, (e) => {
      e.stopPropagation();
      if (type === 'keydown' && e.code === 'Escape') this.close();
      if (e.repeat && e.code === 'Enter') e.preventDefault();
    });
    this.form.addEventListener('submit', (e) => { e.preventDefault(); this.send(); });
    this.input.addEventListener('blur', () => this.close());
  }

  get isOpen() { return this.form.classList.contains('open'); }

  open() {
    const { online, lobby, controls } = this.scene;
    if (this.isOpen || !online || lobby.isOpen) return;
    controls.release(); // whatever was held down is let go
    this.input.value = '';
    this.form.classList.add('open');
    this.input.focus();
    online.typing(true);
  }

  close() {
    if (!this.isOpen) return;
    this.form.classList.remove('open', 'wait');
    this.input.blur();
    this.scene.online?.typing(false);
  }

  /** Sent too soon, it stays in the box, edged in red, to be sent again. */
  send() {
    const words = clean(this.input.value), now = performance.now();
    if (words && now < this.next) {
      this.form.classList.add('wait');
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.form.classList.remove('wait'), this.next - now);
      return;
    }
    const { online } = this.scene;
    this.close();
    if (words && online?.talk(words)) this.next = now + CHAT.rest;
  }
}
