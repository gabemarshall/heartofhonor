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
