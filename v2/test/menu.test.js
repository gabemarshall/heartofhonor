import test from 'node:test';
import assert from 'node:assert/strict';
import { Finger, Menu, bands } from '../src/menu.js';
import { HELP } from '../src/help.js';
import { PLACES, panelAt } from '../src/realms/map.js';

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

/** A menu of four under a finger, the second of which turns. */
const touch = () => {
  const { did, menu } = make();
  menu.items.push({ text: 'd', go: () => did.push('d') });
  const spots = bands(menu.items), finger = new Finger(menu, spots);
  return { did, menu, finger, mid: (i) => spots[i].y + spots[i].h / 2 };
};

test('a finger gets rows a thumb can hit, all across the screen, that never overlap', () => {
  for (let n = 1; n <= 5; n++) {
    const spots = bands(Array.from({ length: n }, () => ({})));
    spots.forEach((s, i) => {
      assert.ok(s.h * 2.33 >= 44, `${n} rows of ${s.h}`); // about how much a phone magnifies the picture
      assert.ok(s.w === 320 && s.y + s.h <= 150 && (!i || s.y >= spots[i - 1].y + spots[i - 1].h));
    });
  }
  const three = bands([{ across: true }, { across: true }, { across: true }]);
  assert.ok(three[2].x > three[1].x && three[2].x + three[2].w <= 320.01);
});

test('a tap chooses what is under it, not what was lit', () => {
  const { did, menu, finger, mid } = touch();
  assert.equal(finger.down(300, mid(2), 0), 'move');
  assert.equal(menu.at, 2);
  assert.deepEqual(did, [], 'nothing until it lets go');
  assert.equal(finger.up(300, mid(2), 90), 'pick');
  assert.deepEqual(did, ['c']);
});

test('sliding to another row before letting go chooses that one, and off them all chooses nothing', () => {
  const { did, finger, mid } = touch();
  finger.down(160, mid(2), 0);
  finger.move(160, mid(3));
  finger.up(160, mid(3), 700);
  assert.deepEqual(did, ['d']);
  finger.down(160, mid(2), 0);
  finger.move(160, 20);
  assert.equal(finger.up(160, 20, 700), null);
  assert.deepEqual(did, ['d']);
});

test('a quick swipe moves the light and chooses nothing', () => {
  const { did, menu, finger, mid } = touch();
  finger.down(160, mid(2), 0);
  finger.move(160, mid(3));
  assert.equal(finger.up(160, mid(3), 120), 'move');
  assert.equal(menu.at, 1, 'one on from where it was, wherever the finger was');
  assert.deepEqual(did, []);
});

test('beside the menu a tap does nothing, and a swipe moves', () => {
  const { did, menu, finger } = touch();
  finger.down(160, 10, 0);
  assert.equal(finger.up(160, 10, 80), null);
  finger.down(160, 5, 0);
  finger.move(160, 25);
  finger.move(160, 43);
  finger.up(160, 43, 600);
  assert.equal(menu.at, 2);
  assert.deepEqual(did, []);
});

test('sideways turns what turns, and each side of it is an arrow', () => {
  const { did, finger, mid } = touch();
  finger.down(200, mid(1), 0);
  finger.move(150, mid(1));
  finger.up(150, mid(1), 400);
  assert.deepEqual(did, [1], 'pushed left, like a page');
  for (const x of [40, 280]) { finger.down(x, mid(1), 0); finger.up(x, mid(1), 80); }
  assert.deepEqual(did, [1, -1, 1]);
  finger.down(100, mid(1), 0);
  finger.up(130, mid(1), 100);
  assert.deepEqual(did, [1, -1, 1, -1], 'a short quick one counts too');
});

test('a row with a spot of its own keeps it, and leaves the room to the others', () => {
  const spot = { x: 85, y: 30, w: 75, h: 26 };
  const [mine, other] = bands([{ text: 'a', spot }, { text: 'b' }]);
  assert.deepEqual(mine, spot);
  assert.equal(other.w, 320);
});

test("the map's panel stays where a phone can show it, and never hides the castle it is about", () => {
  for (const [tall, floor] of [[68, 155], [62, 155], [52, 155], [64, 177], [52, 177]]) for (const [key, [px, py]] of Object.entries(PLACES)) {
    const { x, y } = panelAt([px, py], tall, floor), left = x - 75;
    assert.ok(y >= 4 && y + tall <= floor && left >= 0 && left + 150 <= 320, `${key} ${x} ${y}`);
    assert.ok(px + 9 < left || px - 9 > left + 150 || py + 4 <= y || py - 32 >= y + tall, `${key} is hidden at ${x} ${y}, ${tall} tall`);
  }
});
