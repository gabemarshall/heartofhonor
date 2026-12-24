import test from 'node:test';
import assert from 'node:assert/strict';
import { Menu } from '../src/menu.js';
import { HELP } from '../src/help.js';

const make = (extra = {}) => {
  const did = [];
  const go = (n) => () => did.push(n);
  return { did, menu: new Menu({ items: [{ text: 'a', go: go('a') }, { text: 'b', turn: (d) => did.push(d) }, { text: 'c', go: go('c') }], ...extra }) };
};

test('the cursor goes round both ways', () => {
  const { menu } = make();
  menu.input({ dy: -1 });
  assert.equal(menu.at, 2);
  menu.input({ dy: 1 });
  assert.equal(menu.at, 0);
});

test('choosing runs the item under the cursor, or turns it', () => {
  const { menu, did } = make();
  assert.equal(menu.input({ ok: true }), 'pick');
  menu.input({ dy: 1 });
  menu.input({ ok: true });
  menu.input({ dx: -1 });
  assert.deepEqual(did, ['a', 1, -1]);
});

test('left and right turn the only thing that turns, wherever the cursor is', () => {
  const { menu, did } = make();
  menu.input({ dx: 1 });
  assert.deepEqual(did, [1]);
  const two = new Menu({ items: [{ go() {} }, { turn: () => did.push('x') }, { turn: () => did.push('y') }] });
  assert.equal(two.input({ dx: 1 }), null);
  assert.deepEqual(did, [1]);
});

test('back leaves, where there is somewhere to go', () => {
  let left = 0;
  assert.equal(make().menu.input({ back: true }), null);
  make({ back: () => left++ }).menu.input({ back: true });
  assert.equal(left, 1);
});

test('there is a help page for each way of playing', () => {
  assert.deepEqual(HELP.map((p) => p.device).filter(Boolean), ['keys', 'pad', 'touch']);
  for (const p of HELP) assert.ok(p.lines.length <= 9, `${p.name} is too long for the screen`);
});
