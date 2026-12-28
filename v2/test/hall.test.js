// Lasting rooms: server/hall.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { digest, hallName, isHall, mayBuild, newKey, said, shut } from '../server/hall.js';
import { Ring } from '../server/ring.js';
import { admit, isCode } from '../server/room.js';

test('what is typed becomes a name for the address, with four letters nobody would guess', () => {
  for (const [typed, start] of [["Gabe's Castle", 'gabes-castle-'], ['  THE  pit!! ', 'the-pit-'], ['a'.repeat(60), `${'a'.repeat(16)}-`], ['Zürich 9', 'z-rich-9-']]) {
    const name = hallName(typed);
    assert.ok(name.startsWith(start) && isHall(name) && name.length === start.length + 4, name);
  }
  for (const nothing of ['', '!!!', null, undefined]) assert.equal(hallName(nothing), null);
  assert.notEqual(hallName('pit'), hallName('pit'));
  for (const bad of ['BCDF', 'castle', '../x-abcd', 'a--b-abcd', 'x'.repeat(40) + '-abcd', 5]) assert.ok(!isHall(bad), String(bad));
  assert.ok(!isCode('gabes-castle-bcdf'));
});

test('not everybody can make one, and nonsense is only refused', async () => {
  for (const word of ['', 'hall', 'x'.repeat(5000), null, {}]) assert.equal(await mayBuild(word), false);
  assert.deepEqual(await said({ text: async () => 'not json' }), {});
  assert.notEqual(newKey(), newKey());
  assert.match(await digest('x'), /^[0-9a-f]{64}$/);
});

test('when it is closed everybody is told so and put out', () => {
  const room = new Ring('the-pit-bcdf', true), socks = [0, 1, 2].map(() => ({ send() {}, close(c) { this.shut = c; room.closed(this); } }));
  socks.forEach((s, i) => assert.ok(admit(room, s, new URLSearchParams({ k: String(i).repeat(16), n: 'x', c: '0', b: 'v' }))));
  shut(room);
  assert.deepEqual([socks.map((s) => s.shut), room.empty], [[4006, 4006, 4006], true]);
});
