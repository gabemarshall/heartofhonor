import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const asset = (name) => readFileSync(new URL(`../public/assets/${name}`, import.meta.url));
const { width, height, moves, spears, sheets } = JSON.parse(asset('moves.json'));
const sizeOf = (name) => { const png = asset(`${name}.png`); return [png.readUInt32BE(16), png.readUInt32BE(20)]; };

test('every frame of every move is on the sheets', () => {
  assert.equal(Object.values(moves).reduce((n, { ticks }) => n + ticks.length * 3, 0), spears.length);
  assert.equal(sheets.moves.frames.length, spears.length);
  assert.equal(sheets.bare.frames.length, spears.length);
  assert.equal(sheets.stains.frames.length, spears.length * 6, 'two kinds of wound, three stages of each');
  for (const { views, frames } of Object.values(sheets)) assert.ok(frames.every((v) => views[v]));
});

test('packed drawings fit their sheet and their frame, and never touch each other', () => {
  for (const [name, layout] of [['red_moves', 'moves'], ['blue_moves', 'moves'], ['red_moves_bare', 'bare'], ['stains', 'stains']]) {
    const [across, down] = sizeOf(name), cells = new Map();
    assert.ok(across <= 4096 && down <= 4096, `${name} is too big for some phones`);
    for (const [x, y, w, h, left, top] of sheets[layout].views) {
      assert.ok(x > 0 && y > 0 && x + w < across && y + h < down);
      assert.ok(left >= 0 && top >= 0 && left + w <= width && top + h <= height);
      cells.set(`${x},${y}`, [x, y, w, h]);
    }
    const used = new Uint8Array(across * down);
    for (const [x, y, w, h] of cells.values()) {
      for (let j = y; j <= y + h; j++) for (let i = x; i <= x + w; i++) assert.equal(used[j * across + i]++, 0, `${name}: two drawings at ${i},${j}`);
    }
  }
});
