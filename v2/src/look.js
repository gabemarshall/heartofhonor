// What the page elements have in common with the game: its lettering, and a pixel. Everything that is not drawn by Phaser is styled with these.
import FONT from './pixelfont.js';

/** The game's own letters. They are only sharp at a whole number of pixels to each of theirs, so sizes are 8 times something: see PIXEL. */
export const LETTERS = "'Heart of Honor',ui-monospace,Menlo,Consolas,monospace";

const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...']; // as in scene.js
const svg = (rows, color) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${rows[0].length} ${rows.length}' shape-rendering='crispEdges'><path fill='${color}' d='${rows.flatMap((row, y) => [...row].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : ''))).join('')}'/></svg>`)}")`;

// --u is a pixel. --n cuts one out of each corner, as there are no round ones here. --heart marks what is chosen, as in the menus.
const CSS = `
@font-face{font-family:'Heart of Honor';src:url(${FONT}) format('woff2');font-display:block}
:root{--u:2px;--n:polygon(var(--u) 0,calc(100% - var(--u)) 0,calc(100% - var(--u)) var(--u),100% var(--u),100% calc(100% - var(--u)),calc(100% - var(--u)) calc(100% - var(--u)),calc(100% - var(--u)) 100%,var(--u) 100%,var(--u) calc(100% - var(--u)),0 calc(100% - var(--u)),0 var(--u),var(--u) var(--u));
  --heart:${svg(HEART, '#ff3b3b')}}
#lobby,#chat,#cheer,#netstatus,#invite,#home,#turn,#touch{-webkit-font-smoothing:none;font-synthesis:none;font-weight:400;text-rendering:optimizeSpeed}
@keyframes heartbeat{0%,17%{transform:scale(1.3)}18%,100%{transform:none}}`;

/** As large as the panels have room to be: two of the screen's pixels to one of ours, and more on a large screen. */
export const PIXEL = (w, h) => Math.max(2, Math.min(4, Math.floor(Math.min(w / 410, h / 250))));

export function addLook() {
  document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
  const fit = () => document.documentElement.style.setProperty('--u', `${PIXEL(window.innerWidth, window.innerHeight)}px`);
  window.addEventListener('resize', fit);
  fit();
}
