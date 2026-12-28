// Making a phone's browser get out of the way: a bigger picture, the whole screen, and none of a web page's habits.

export const PHONE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

const WIDTH = 320, HEIGHT = 180;
// What a phone held sideways can do without: a little sky, and most of the floor, which is under your thumbs anyway.
const SKY = 4, FLOOR = 24;
/** How far up the words at the bottom move, to stay in the picture. */
export const LIFT = PHONE ? 16 : 0;

/** How big to draw, and where the top goes, in CSS pixels. A whole number of screen pixels per art pixel keeps them all the same size.
 *  `trim`: whether floor and sky may be cut to make everything larger. */
export function fit(w, h, density, trim) {
  const d = Math.max(1, density || 1);
  const zoom = Math.max(1, Math.floor(Math.min(w / WIDTH, h / (HEIGHT - (trim ? SKY + FLOOR : 0))) * d) / d);
  const spare = h - HEIGHT * zoom;
  // Room to spare goes half above and half below. Too little, and the sky gives up its share first.
  return { zoom, top: spare >= 0 ? Math.floor(spare / 2) : -Math.min(-spare, SKY * zoom) };
}

import { LETTERS } from './look.js';

const CSS = `
html,body{position:fixed;inset:0;overscroll-behavior:none;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%}
input{-webkit-user-select:text;user-select:text}
#lobby{touch-action:pan-y;overscroll-behavior:contain}
#home{display:none;position:fixed;left:50%;bottom:max(3px,calc(env(safe-area-inset-bottom) - 12px));transform:translateX(-50%);z-index:3;box-sizing:border-box;max-width:96vw;padding:7px 12px;background:#08060fd0;font:16px/1.1 ${LETTERS};color:#e8c9a0;white-space:nowrap}
#home.on{display:block}
#home b{color:#ffe9a0;font-weight:400;margin-left:10px}
#turn{display:none;position:fixed;inset:0;z-index:4;background:#08060f;place-content:center;justify-items:center;gap:26px;text-align:center;font:24px/1.3 ${LETTERS};color:#ffe9a0}
#turn i{box-sizing:border-box;width:54px;height:96px;border:4px solid #ff5050;border-bottom-width:12px;animation:turn 2.6s steps(6) infinite}
#turn small{font-size:16px;color:#e8c9a0;padding:12px}
@keyframes turn{0%,25%{transform:rotate(0)}60%,100%{transform:rotate(-90deg)}}
@media (orientation:portrait) and (pointer:coarse){#turn.ask{display:grid}}`;

/** Whether this is an iPhone's browser and not a game opened from its Home Screen, which is the only way an iPhone gives up its bars. */
export const boxedIn = (agent, alone) => /iPhone|iPod/.test(agent) && !alone;

/** One quiet line on the title screen saying so. Tapped away, it never comes back. */
export function hint(scene) {
  const KEY = 'heart-of-honor-home';
  try { if (localStorage.getItem(KEY)) return; } catch { /* private browsing: it will be back next time */ }
  const line = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'home', innerHTML: 'For full screen: tap Share, then Add to Home Screen<b>\u00d7</b>' }));
  const look = setInterval(() => line.classList.toggle('on', scene()?.page === 'title' && !scene().lobby?.isOpen), 200);
  line.addEventListener('touchend', () => {
    clearInterval(look);
    line.remove();
    try { localStorage.setItem(KEY, 'told'); } catch { /* as above */ }
  });
}

export function settle(game) {
  document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
  const scene = () => game.scene.getScene('duel');
  // It covers the game but not the online panel, where a name or a code is easier typed upright. The way past it is for
  // anyone who has locked which way up their phone is.
  const turn = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'turn', className: 'ask', innerHTML: '<i></i><div>Turn your phone<br>sideways to fight</div><small>or tap to play it small</small>' }));
  turn.addEventListener('touchend', () => turn.classList.remove('ask'));

  const resize = () => {
    const { innerWidth: w, innerHeight: h } = window;
    if (document.activeElement?.tagName === 'INPUT' && PHONE) return; // only the keyboard coming up
    const { zoom, top } = fit(w, h, window.devicePixelRatio, PHONE && w > h && !scene()?.act); // the demo has captions down there
    if (game.canvas) game.canvas.style.marginTop = `${top}px`; // first, as setZoom works out where taps land
    game.scale.setZoom(zoom);
    if (w > h) turn.classList.add('ask'); // ask again the next time it is upright
    else if (PHONE && turn.classList.contains('ask') && scene()?.mode === 'play' && !scene().online && !scene().act) scene().pause(true);
    // Buttons at the top hang below the hearts, unless they are clear of the picture.
    document.documentElement.style.setProperty('--hud', `${w > h ? Math.max(0, top + 42 * zoom) : 0}px`);
  };
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 250)); // Safari says so before it has turned
  document.addEventListener('focusout', () => setTimeout(resize, 250));
  document.addEventListener('fullscreenchange', resize);
  game.events.once('ready', () => {
    resize();
    scene().events.on('framed', resize);
  });

  // No long-press menus, dragging, pinching or swiping back to the last page.
  for (const type of ['contextmenu', 'dragstart', 'gesturestart', 'selectstart']) document.addEventListener(type, (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
  document.addEventListener('touchstart', (e) => { if (!e.target.closest?.('#lobby,#chat,#cheer,.top') && e.cancelable) e.preventDefault(); }, { passive: false });

  if (!PHONE) return;
  if (boxedIn(navigator.userAgent, navigator.standalone || matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches)) hint(scene);
  // Browsers only give up the whole screen in answer to a finger. Asked once, and again after each match has begun: anyone who
  // leaves full screen in the middle of one meant to.
  let asked = null;
  window.addEventListener('touchend', () => {
    const s = scene();
    if (!s?.fullScreen || document.fullscreenElement || !document.fullscreenEnabled || asked === s.duel) return;
    asked = s.duel;
    document.documentElement.requestFullscreen({ navigationUI: 'hide' })
      .then(() => screen.orientation?.lock?.('landscape')).catch(() => { /* not allowed here */ });
  });

  // Nobody touches the screen while watching. Do not let it go dark.
  let lock = null;
  setInterval(async () => {
    const busy = scene()?.mode === 'play' && !scene().sfx.hushed && document.visibilityState === 'visible';
    try {
      if (busy && (!lock || lock.released)) lock = await navigator.wakeLock?.request('screen');
      else if (!busy && lock) { lock.release(); lock = null; }
    } catch { /* low battery */ }
  }, 5000);
}

/** Whether there is a full screen to be had by asking. (An iPhone gives it only to a game on the Home Screen.) */
export const canFill = () => PHONE && !!document.fullscreenEnabled && !matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches;
