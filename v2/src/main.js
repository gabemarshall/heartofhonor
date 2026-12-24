import Phaser from 'phaser';
import { DuelScene } from './scene.js';

const WIDTH = 320;
const HEIGHT = 180;

// A whole number of screen pixels per art pixel keeps them all the same size.
const fitZoom = () => {
  const density = Math.max(1, window.devicePixelRatio || 1);
  return Math.max(1, Math.floor(Math.min(window.innerWidth / WIDTH, window.innerHeight / HEIGHT) * density) / density);
};

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: WIDTH,
  height: HEIGHT,
  pixelArt: true,
  roundPixels: true,
  backgroundColor: '#0d0b1e',
  scale: { mode: Phaser.Scale.NONE, zoom: fitZoom() },
  fps: { smoothStep: false }, // raw frame times, or fights run slow when the frame rate dips
  scene: [DuelScene],
});

window.addEventListener('resize', () => game.scale.setZoom(fitZoom()));

if (import.meta.env.DEV || new URLSearchParams(location.search).has('debug')) window.game = game; // handy in the console

// ?speed shows how it is running, for phones with no console: frames a second, our own work per frame, and the longest wait between two.
if (new URLSearchParams(location.search).has('speed')) {
  const box = document.body.appendChild(document.createElement('div'));
  box.style.cssText = 'position:fixed;left:50%;top:0;transform:translateX(-50%);z-index:9;font:12px monospace;color:#fff;background:#000a;padding:2px 6px;pointer-events:none';
  let frames = 0, work = 0, worst = 0, began = 0, last = 0, since = performance.now();
  game.events.on('prestep', () => {
    began = performance.now();
    worst = Math.max(worst, last && began - last);
    last = began;
  });
  game.events.on('postrender', () => {
    const now = performance.now();
    work += now - began;
    frames++;
    if (now - since < 1000) return;
    box.textContent = `${Math.round(frames * 1000 / (now - since))} fps  work ${(work / frames).toFixed(1)} ms  worst wait ${Math.round(worst)} ms`;
    frames = work = worst = 0;
    since = now;
  });
}
