import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CRIES, REMARKS, cry, pick, remark } from '../src/banter.js';

test('every line can be written in the game font, and is short enough to read mid-fight', () => {
  const font = readFileSync(new URL('../public/assets/font.xml', import.meta.url), 'utf8');
  const known = new Set([...font.matchAll(/char id="(\d+)"/g)].map((m) => String.fromCharCode(m[1])));
  for (const line of [...Object.values(CRIES).flat(), ...Object.values(REMARKS).flatMap(([, lines]) => lines)]) {
    assert.ok(line.length <= 20, line);
    assert.ok([...line].every((c) => known.has(c)), line);
  }
});

test('no line is said twice running', () => {
  let before;
  for (let i = 0; i < 200; i++) { const line = pick(CRIES.grunt, (i * 0.37) % 1); assert.notEqual(line, before); before = line; }
});

test('a wounded knight cries out about the right wound, or just cries out', () => {
  const heard = { grunt: 0, words: 0 };
  for (let i = 0; i < 600; i++) for (const [kind, crippled, list] of [['low', false, 'low'], ['low', true, 'crippled'], ['mid', true, 'mid']]) {
    const line = cry({ x: 100 + i / 8, who: i % 2, kind, crippled });
    assert.ok(CRIES.grunt.includes(line) || CRIES[list].includes(line), line);
    heard[CRIES.grunt.includes(line) ? 'grunt' : 'words']++;
  }
  assert.ok(heard.grunt > 600 && heard.grunt < 1000, JSON.stringify(heard));
});

test('the crowd mostly keeps its mouth shut', () => {
  let n = 0;
  for (let i = 0; i < 1000; i++) n += remark({ type: 'wound' }) !== null;
  assert.ok(n > 140 && n < 310, `${n}`);
  assert.equal(remark({ type: 'windup' }), null);
});
