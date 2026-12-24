// On-screen buttons for phones. They press the game's own keys. Menus are tapped
// directly, so the buttons step aside for those.
const CSS = `
#touch{position:fixed;inset:0;z-index:2;pointer-events:none;display:none;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;
  font:bold 13px ui-monospace,Menlo,monospace;color:#fff}
#touch.on{display:block}
#touch.watch>:not(.top){display:none}
#touch.away{display:none}
#touch>*{position:absolute;pointer-events:auto;box-sizing:border-box;display:grid;place-items:center;background:#2b1b4299;border:2px solid #e8c9a080;touch-action:none}
#touch .down{background:#a01616cc;border-color:#ffe9a0}
#touch .pad{left:max(12px,env(safe-area-inset-left));bottom:max(16px,env(safe-area-inset-bottom));width:136px;height:64px;grid-template-columns:1fr 1fr;font-size:22px}
#touch .up,#touch .low{left:max(12px,env(safe-area-inset-left));width:64px;height:56px;font-size:20px}
#touch .up{bottom:calc(max(16px,env(safe-area-inset-bottom)) + 72px);margin-left:72px}
#touch .low{bottom:calc(max(16px,env(safe-area-inset-bottom)) + 72px)}
#touch .r{right:max(12px,env(safe-area-inset-right));border-radius:50%}
#touch .thrust{width:84px;height:84px;bottom:max(16px,env(safe-area-inset-bottom))}
#touch .dodge{width:68px;height:68px;bottom:max(16px,env(safe-area-inset-bottom));margin-right:92px}
#touch .cry{width:44px;height:44px;bottom:calc(max(16px,env(safe-area-inset-bottom)) + 96px);margin-right:20px;font-size:18px;opacity:.7}
#touch .top{top:max(8px,env(safe-area-inset-top),var(--hud,0px));height:44px;min-width:44px;padding:0 10px}
#touch .menu{right:max(12px,env(safe-area-inset-right))}
#touch .talk{right:calc(max(12px,env(safe-area-inset-right)) + 54px)}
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

  // Left and right share one pad, so a thumb can slide between them.
  const pad = add('pad', '<span>&#9664;</span><span>&#9654;</span>');
  let held = null;
  const hold = (code) => {
    if (code === held) return;
    if (held) press('keyup', held);
    held = code;
    if (held) press('keydown', held);
    [...pad.children].forEach((s, i) => { s.style.color = held === ['KeyA', 'KeyD'][i] ? '#ffe9a0' : ''; });
  };
  const aim = (e) => { const b = pad.getBoundingClientRect(); hold(e.clientX < b.left + b.width / 2 ? 'KeyA' : 'KeyD'); };
  pad.addEventListener('pointerdown', (e) => { e.preventDefault(); pad.setPointerCapture(e.pointerId); aim(e); });
  pad.addEventListener('pointermove', (e) => held && aim(e));
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(t, () => hold(null));

  add('low', '&#9660;', ['KeyS']);
  add('up', '&#9650;', ['KeyW']);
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

  const show = () => root.classList.add('on');
  if (matchMedia('(pointer: coarse)').matches) show();
  window.addEventListener('touchstart', show, { once: true, passive: true });
  scene.events.on('update', () => {
    root.classList.toggle('watch', scene.online?.seat === null);
    root.classList.toggle('away', !!scene.page);
    const playing = scene.mode === 'play';
    const label = playing ? 'THRUST' : 'FIGHT';
    if (thrust.textContent !== label) thrust.textContent = label;
    menu.style.display = playing || scene.online ? '' : 'none';
    coin.style.display = scene.online?.coin && scene.online.kind === 'watch' && !scene.lobby.isOpen ? '' : 'none';
    talk.style.display = scene.online && !scene.lobby.isOpen ? '' : 'none';
  });
}
