import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AGAINST, FOR, Shouts } from '../src/online/cheer.js';
import { CHAT, clean } from '../src/online/chat.js';

test('a cheer is for the knight on the button or against the other one, and always fits in a message', () => {
  const font = readFileSync(new URL('../public/assets/font.xml', import.meta.url), 'utf8');
  const known = new Set([...font.matchAll(/char id="(\d+)"/g)].map((m) => String.fromCharCode(m[1])));
  for (const [mine, other] of [['Sir Bo', 'Sir Al'], ['Sir Abcdefghij', 'Sir Zyxwvutsrq'], ['Sir $& $1', 'Sir @@']]) {
    const shouts = new Shouts(), lines = Array.from({ length: 600 }, () => shouts.line(mine, other));
    let kind = 0;
    lines.forEach((l, i) => {
      assert.ok(l.length <= CHAT.most && clean(l) === l && [...l].every((c) => known.has(c)), l);
      assert.ok(l.includes(mine) !== l.includes(other), l);
      assert.ok(!lines.slice(Math.max(0, i - 8), i).includes(l), `${l} again so soon`);
      kind += l.includes(mine);
    });
    assert.ok(kind > 260 && kind < 400, `${kind} of 600 were kind`);
    assert.ok(new Set(lines).size > 25);
  }
  for (const l of [...FOR, ...AGAINST]) assert.ok(l.includes('@') && l.length - 1 + 6 <= CHAT.most, `${l} would never be said`);
});
