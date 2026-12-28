// For whoever is watching a fight and has no time to type: a button on each side, in that knight's color. It says something in
// favor of that knight, or something rude about the other one. It goes out as ordinary talk (chat.js), so the wait between one and
// the next is the same one, shared with typing, and the server holds everybody to it.
import { CHAT } from './chat.js';
import { LETTERS } from '../look.js';

/** `@` is the knight on the button. Up to 17 letters goes with any name; longer ones wait for a short name. */
export const FOR = ['Huzzah, @!', 'Go on, @!', '@! @! @!', 'My coin is on @!', 'Good old @!', 'God keep you, @!', 'For @!', '@ for king!', 'Up, @, up!', 'Strike true, @!', 'Steady, @!',
  "That's my @!", 'Onward, @!', 'A song for @!', '@ the Bold!', 'Marry me, @!', 'Ale for @!', 'Saints be with @!', "I named my goat @!", '@ fights like a bear!', 'Mother loves you, @!',
  // Not everybody is good at this.
  'Not bad, @!', 'Try harder, @!', 'I bet a pig on @!', "Don't trip, @!", '@ is no coward!', 'I have seen worse, @!', "Don't lose my coin, @!", 'You owe me, @!', 'Mind your knees, @!'];
/** ...and here `@` is the other one. */
export const AGAINST = ['Boo, @!', 'Fie, @!', 'Craven @!', '@ the Meek!', '@ smells!', 'Go home, @!', '@ is a turnip!', '@ is a milksop!', '@ kisses geese!', '@ fears hens!', 'Yield, @!', 'Knave! @!',
  'Pox on @!', '@, you churl!', '@ sleeps in hay!', 'Back to bed, @!', '@ steals eggs!', '@ waters ale!', 'A goose beats @!', '@ has fleas!', '@, you wet hen!', '@ bows to cows!',
  '@ was raised by geese!', 'Nice bucket, @!', '@ lost to a scarecrow!', '@ borrowed that spear!', 'My gran would beat @!', '@ smells of onions!', "@'s horse is ashamed!", 'Even the pigs pity @!', 'A dunghill beats you, @!'];
const RUDE = 0.45;                    // how often it is about the other one
const FRESH = 8;                      // lines that must go by before one comes round again

/** Thinks of what to shout for the first of two names. Never the same thing again soon. */
export class Shouts {
  constructor(luck = Math.random) { this.luck = luck; this.said = []; }

  line(name, other) {
    const [list, who] = this.luck() < RUDE ? [AGAINST, other] : [FOR, name];
    const fits = list.filter((l) => !this.said.includes(l) && l.replaceAll('@', () => who).length <= CHAT.most);
    const line = fits[Math.floor(this.luck() * fits.length)];
    this.said = [...this.said, line].slice(-FRESH);
    return line.replaceAll('@', () => who);
  }
}

const CSS = `
#cheer{display:none}
#cheer.on{display:block}
#cheer button{position:fixed;z-index:3;bottom:var(--foot,12px);box-sizing:border-box;min-width:112px;max-width:42vw;height:48px;padding:0 12px;display:flex;align-items:center;gap:10px;overflow:hidden;
  border:2px solid var(--dye);border-radius:0;background:#1e1536e0;color:#fff;font:16px/1 ${LETTERS};clip-path:var(--n);text-align:left;cursor:pointer;touch-action:manipulation;user-select:none;-webkit-user-select:none}
#cheer button:last-child{flex-direction:row-reverse;text-align:right}
#cheer button:first-child{left:var(--edge,12px)}
#cheer button:last-child{right:var(--edge,12px)}
#cheer button:active{background:#3a2a5cf0}
#cheer svg{flex:none;width:20px;height:24px;fill:var(--dye)}
#cheer button:last-child svg{transform:scaleX(-1)}
#cheer b{display:block;font-weight:400;margin-top:3px;color:var(--dye);white-space:nowrap}
#cheer i{position:absolute;left:0;bottom:0;height:3px;width:100%;background:var(--dye);transform-origin:left;transform:scaleX(0)}
#cheer.wait button{cursor:default}
#cheer.wait button>:not(i){opacity:.35}
@media (max-height:480px){
  #cheer button,#cheer button:last-child{width:56px;min-width:0;height:52px;padding:0;flex-direction:column;justify-content:center;gap:3px;text-align:center}
  #cheer b{display:none}
}`;
const FLAG = '<svg viewBox="0 0 10 12" shape-rendering="crispEdges" aria-hidden="true"><path fill="#a9793f" d="M0 0h1v12H0z"/><path d="M1 1h9v1H9v1H8v1H7v1h1v1h1v1H1z"/></svg>';

export function addCheer(scene) {
  document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
  const root = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'cheer' }));
  const shouts = new Shouts();
  let shown = '', pads = [];

  const ready = () => !!scene.online && scene.online.kind === 'watch' && !scene.online.over && !scene.lobby.isOpen && !scene.talker.isOpen && !scene.page;
  const cheer = (side) => {
    const now = performance.now(), { online, talker } = scene;
    if (!ready() || now < talker.next) return;
    if (online.talk(shouts.line(online.names[side], online.names[1 - side]))) talker.next = now + CHAT.rest;
  };

  const buttons = [0, 1].map((side) => {
    const n = Object.assign(document.createElement('button'), { type: 'button', innerHTML: `${FLAG}<span><span></span><b></b></span><i></i>` });
    n.addEventListener('click', () => { n.blur(); cheer(side); }); // or Enter would press it again
    root.append(n);
    return { n, word: n.querySelector('span span'), name: n.querySelector('b'), bar: n.querySelector('i') };
  });

  // Whoever is watching has no other use for the arrows.
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const side = ['ArrowLeft', 'ArrowRight'].indexOf(e.code);
    if (side >= 0) cheer(side);
  });

  // In the corners of the picture, not of a wide window. A phone on its side has no room for that, so there it is the corners of the
  // screen, and one held upright has room to spare underneath.
  const place = () => {
    const box = scene.game.canvas.getBoundingClientRect(), { innerHeight: h } = window, under = h - box.bottom, small = h <= 480;
    const edge = small ? 8 : Math.max(0, Math.round(box.left)) + 12;
    root.style.setProperty('--edge', `max(${edge}px,env(safe-area-inset-left),env(safe-area-inset-right))`);
    root.style.setProperty('--foot', `max(${small ? 8 : Math.round(under > 100 ? under - 64 : Math.max(0, under) + 12)}px,env(safe-area-inset-bottom))`);
  };
  window.addEventListener('resize', () => { shown = ''; });

  scene.events.on('update', () => {
    const on = ready();
    if (root.classList.contains('on') !== on) root.classList.toggle('on', on);
    const was = pads;
    pads = ['left', 'right'].map((k) => scene.controls.padState.some((p) => p[k]));
    if (!on) return;
    pads.forEach((down, side) => { if (down && !was[side]) cheer(side); });
    const { names } = scene.online, keys = scene.controls.device === 'keys', now = [...names, ...scene.colors, keys].join();
    if (now !== shown) {
      shown = now;
      place();
      buttons.forEach(({ n, word, name }, side) => {
        n.style.setProperty('--dye', `#${scene.colors[side].toString(16).padStart(6, '0')}`);
        word.textContent = !keys ? 'CHEER' : side ? 'CHEER \u25b6' : '\u25c0 CHEER';
        name.textContent = names[side];
        n.setAttribute('aria-label', `Cheer for ${names[side]}`);
      });
    }
    const left = Math.max(0, scene.talker.next - performance.now()) / CHAT.rest;
    if (root.classList.contains('wait') !== left > 0) root.classList.toggle('wait', left > 0);
    if (left > 0 || buttons[0].bar.style.transform !== 'scaleX(0)') buttons.forEach(({ bar }) => { bar.style.transform = `scaleX(${left ? left.toFixed(3) : 0})`; });
  });
}
