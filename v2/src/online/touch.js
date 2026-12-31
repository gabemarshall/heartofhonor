// What a phone has in place of keys: a stick for the left thumb and buttons for the right. They press the game's own keys.
// Menus are tapped directly, so all of it steps aside for those.
import { STICK, Stick } from './stick.js';
import { LETTERS } from '../look.js';

const CSS = `
#touch{position:fixed;inset:0;z-index:2;pointer-events:none;display:none;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;
  font:16px/1 ${LETTERS};color:#fff}
#touch.on{display:block}
#touch.watch>:not(.top){display:none}
#touch.away{display:none}
#touch>*{position:absolute;pointer-events:auto;box-sizing:border-box;display:grid;place-items:center;background:#2b1b4299;border:2px solid #e8c9a080;touch-action:none}
#touch .down{background:#a01616cc;border-color:#ffe9a0}
#touch .zone{left:0;top:var(--hud,0px);bottom:0;width:48%;background:none;border:0}
#touch .base,#touch .knob{pointer-events:none;border-radius:50%;left:0;top:0;transition:opacity .25s}
#touch .base{width:${STICK.reach * 2 + 34}px;height:${STICK.reach * 2 + 34}px;margin:${-STICK.reach - 17}px;background:#2b1b4255;opacity:.45}
#touch .knob{width:54px;height:54px;margin:-27px;background:#e8c9a0aa;border-color:#ffe9a0;opacity:.45}
#touch .held{opacity:1}
#touch .r{right:max(12px,env(safe-area-inset-right));border-radius:50%}
#touch .thrust{width:84px;height:84px;bottom:max(16px,env(safe-area-inset-bottom))}
#touch .beat{animation:beat .22s steps(2) infinite}
@keyframes beat{0%{background:#a01616cc;border-color:#ffe9a0;transform:scale(1.08)}100%{background:#2b1b4299;border-color:#e8c9a080;transform:none}}
#touch .dodge{width:68px;height:68px;bottom:max(16px,env(safe-area-inset-bottom));margin-right:92px}
#touch .cry{width:44px;height:44px;bottom:calc(max(16px,env(safe-area-inset-bottom)) + 96px);margin-right:20px;font-size:18px;opacity:.7}
#touch .top{top:max(8px,env(safe-area-inset-top),var(--hud,0px));height:44px;min-width:44px;padding:0 10px}
#touch .menu{right:max(12px,env(safe-area-inset-right))}
#touch .talk{right:calc(max(12px,env(safe-area-inset-right)) + 54px)}
#touch .keep{right:max(12px,env(safe-area-inset-right));margin-top:52px}
#touch .coin{right:calc(max(12px,env(safe-area-inset-right)) + 108px);color:#ffcf4a}`;

const press = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }));

export function addTouch(scene) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  const root = document.createElement('div');
  root.id = 'touch';
  document.body.append(root);

  const add = (cls, html, codes) => {
    const n = document.createElement('div');
    n.className = cls;
    n.innerHTML = html;
    root.append(n);
    if (codes) {
      const up = () => { if (n.classList.contains('down')) { n.classList.remove('down'); codes.forEach((c) => press('keyup', c)); } };
      n.addEventListener('pointerdown', (e) => { e.preventDefault(); up(); n.classList.add('down'); codes.forEach((c) => press('keydown', c)); });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) n.addEventListener(t, up);
    }
    return n;
  };

  // The stick waits, faintly, where a thumb is likely to land, and comes to wherever it does.
  const zone = add('zone', ''), base = add('base', ''), knob = add('knob', '');
  const stick = new Stick(), KEYS = { x: { '-1': 'KeyA', 1: 'KeyD' }, y: { '-1': 'KeyW', 1: 'KeyS' } };
  let thumb = null, was = stick.idle;
  const place = () => {
    const rest = { x: 92, y: window.innerHeight - 88 };
    const [c, k] = stick.on ? [{ x: stick.cx, y: stick.cy }, stick] : [rest, rest];
    base.style.transform = `translate(${c.x}px,${c.y}px)`;
    knob.style.transform = `translate(${k.x}px,${k.y}px)`;
    for (const n of [base, knob]) n.classList.toggle('held', stick.on);
  };
  const steer = (now) => {
    for (const way of ['x', 'y']) {
      if (now[way] === was[way]) continue;
      if (was[way]) press('keyup', KEYS[way][was[way]]);
      if (now[way]) press('keydown', KEYS[way][now[way]]);
      if (way === 'y' && now.y) navigator.vibrate?.(8); // a notch, where the phone can
    }
    if (now.flick) scene.controls.dash(0, now.flick);
    was = now;
    place();
  };
  const letGo = (e) => {
    if (thumb === null || (e && e.pointerId !== thumb)) return;
    thumb = null;
    steer(stick.up(e?.timeStamp ?? 0));
  };
  zone.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (thumb !== null) return;
    thumb = e.pointerId;
    try { zone.setPointerCapture(thumb); } catch { /* already gone */ }
    steer(stick.down(e.clientX, e.clientY, e.timeStamp));
  });
  zone.addEventListener('pointermove', (e) => e.pointerId === thumb && steer(stick.move(e.clientX, e.clientY, e.timeStamp)));
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(t, letGo);
  window.addEventListener('resize', place);
  place();

  const thrust = add('r thrust', 'THRUST', ['KeyC']);
  add('r dodge', 'DODGE', ['KeyV']);
  add('r cry', '!', ['KeyF']);
  const menu = add('top menu', 'II', ['Escape']);

  // Opened straight from the tap, or an iPhone will not bring up its keyboard.
  const talk = add('top talk', '...');
  talk.setAttribute('aria-label', 'Talk');
  talk.addEventListener('click', () => scene.talker.open());

  const coin = add('top coin', 'COIN');
  coin.addEventListener('click', () => scene.online?.coin?.());

  // At the end of a match online. Elsewhere it is on the menu.
  const keep = add('top keep', 'SAVE');
  keep.addEventListener('click', () => scene.keep());

  const show = () => root.classList.add('on');
  if (matchMedia('(pointer: coarse)').matches) show();
  window.addEventListener('touchstart', show, { once: true, passive: true });
  scene.events.on('update', () => {
    const idle = scene.mode === 'play' && !!scene.duel?.watched; // the whole screen is for a tap that skips it: see meeting.js
    root.classList.toggle('watch', scene.online?.seat === null || !!scene.act || idle); // nothing to steer in a replay
    root.classList.toggle('away', !!scene.page || scene.showing);
    if (scene.page || scene.talker.isOpen || idle) letGo();
    const playing = scene.mode === 'play';
    const label = playing ? 'THRUST' : 'FIGHT';
    if (thrust.textContent !== label) thrust.textContent = label;
    thrust.classList.toggle('beat', playing && !!scene.hammering);
    const word = scene.recorder ? 'STOP' : 'II';
    if (menu.textContent !== word) menu.textContent = word;
    menu.style.display = playing || scene.online ? '' : 'none';
    coin.style.display = scene.online?.coin && (scene.online.kind === 'watch' || scene.online.mayStep) && !scene.lobby.isOpen ? '' : 'none';
    const step = scene.online?.mayStep ? 'STEP IN' : 'COIN';
    if (coin.textContent !== step) coin.textContent = step;
    keep.style.display = scene.online && scene.keepable && !scene.lobby.isOpen ? '' : 'none';
    if (keep.textContent !== scene.keepLabel) keep.textContent = scene.keepLabel;
    talk.style.display = scene.online && !scene.lobby.isOpen ? '' : 'none';
  });
}
