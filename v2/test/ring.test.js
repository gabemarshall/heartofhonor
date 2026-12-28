// Open rooms, with no browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOST, Ring, TURN } from '../server/ring.js';
import { admit } from '../server/room.js';

const rooms = [];
const open = () => { const r = new Ring('BCDF', true, () => { r.shut = true; }); rooms.push(r); return r; };
let n = 0;
const person = (room, name, want = 0) => {
  const p = { token: `${name}${++n}`.padEnd(16, 'x'), got: [] };
  const sock = () => ({ send: (d) => p.got.push(JSON.parse(d)), close: (c) => { p.closed = c; } });
  p.come = () => { p.sock = sock(); p.id = room.join(p.sock, p.token, name, want); return p; };
  p.say = (m) => room.message(p.sock, JSON.stringify(m));
  p.drop = () => room.closed(p.sock);
  p.heard = (...t) => p.got.filter((m) => t.includes(m.t));
  Object.defineProperty(p, 'state', { get: () => p.heard('ring').at(-1) });
  return p.come();
};
const crowd = (count) => { const room = open(); return [room, Array.from({ length: count }, (_, i) => person(room, 'ABCDEFGHIJKL'[i]))]; };
test.after(() => rooms.forEach((r) => { r.hush(); r.members.forEach((x) => clearTimeout(x.timer)); }));

test('the first two fight, in their own names and colours, and everyone after them watches', () => {
  const [room, all] = crowd(MOST);
  assert.ok(room.live && room.m === 1);
  assert.deepEqual(room.seats, [all[0].id, all[1].id]);
  assert.equal(new Set(room.members.map((x) => x.livery)).size, MOST, 'all wanted red');
  assert.equal(all[4].state.people.length, MOST);
  assert.equal(person(room, 'L').id, null, 'full');
});

test('someone who arrives in mid fight gets all of it, and what comes after', () => {
  const [room, [a, b]] = crowd(2);
  a.say({ t: 'i', m: 1, s: 0, v: [0, 0, 5], a: 0 });
  b.say({ t: 'i', m: 1, s: 0, v: [0, 0, 6], a: 0 });
  const c = person(room, 'C');
  assert.deepEqual(c.heard('i').map((m) => [m.seat, m.v]), [[0, [0, 0, 5]], [1, [0, 0, 6]]]);
  a.say({ t: 'i', m: 1, s: 2, v: [5, 7], a: 0 }); // overlapping what was sent before
  assert.deepEqual(room.log[0], [0, 0, 5, 7]);
  assert.equal(c.heard('i').length, 3);
  assert.equal(b.heard('i').length, 2);
  a.say({ t: 'i', m: 1, s: 9, v: [1], a: 0 });
  assert.deepEqual(a.got.at(-1), { t: 'have', m: 1, n: 4 }, 'a gap is asked for');
  c.say({ t: 'i', m: 1, s: 0, v: [1], a: 0 });
  c.say({ t: 'again', m: 1 });
  assert.deepEqual([room.log[0].length, room.again], [4, [false, false]], 'a watcher touches nothing');
});

test('a rematch takes both, and the watchers come along', () => {
  const [room, [a, b, c]] = crowd(3);
  a.say({ t: 'again', m: 1 });
  assert.deepEqual([room.m, c.state.again], [1, [true, false]]);
  b.say({ t: 'again', m: 1 });
  assert.ok(room.m === 2 && c.state.m === 2 && room.log[0].length === 0);
  b.say({ t: 'again', m: 1 });
  assert.deepEqual(room.again, [false, false], 'a late press for the last fight');
});

test('when a fighter leaves or steps down, the first to step in has the place, and nobody else can take it', () => {
  const [room, [a, b, c, d]] = crowd(4);
  b.say({ t: 'bye' });
  assert.ok(!room.live && /B has left/.test(c.state.note));
  const e = person(room, 'E');
  assert.ok(!room.live, 'a newcomer does not walk past those already waiting');
  d.say({ t: 'up' }); c.say({ t: 'up' });
  assert.deepEqual([room.seats, room.live, room.m], [[a.id, d.id], true, 2]);
  c.say({ t: 'pass' }); // too late for that place, so it had become a coin
  a.say({ t: 'down' });
  assert.ok(!room.live && room.member(a.id) && room.seats[0] === null);
  a.say({ t: 'up' });
  assert.ok(room.live, 'they can change their mind');
  assert.equal(e.state.m, 3);
});

test('left alone, you wait, and the next to come is your opponent', () => {
  const [room, [a, b]] = crowd(2);
  a.say({ t: 'bye' });
  assert.deepEqual([room.live, room.seats], [false, [null, b.id]]);
  const c = person(room, 'C');
  assert.deepEqual([room.live, room.seats, room.m], [true, [c.id, b.id], 2]);
});

test('a dropped fighter keeps their place for a while, a dropped watcher disturbs nobody, and the last one out shuts the door', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const [room, [a, b, c]] = crowd(3);
  a.say({ t: 'i', m: 1, s: 0, v: [0, 3], a: 0 });
  a.drop();
  assert.ok(room.live && b.state.people[0].on === false);
  t.mock.timers.tick(10000);
  a.got = []; a.come();
  assert.ok(room.live && room.m === 1);
  assert.deepEqual(a.heard('i', 'have'), [{ t: 'i', m: 1, seat: 0, s: 0, v: [0, 3], a: 0 }, { t: 'have', m: 1, n: 2 }]);
  t.mock.timers.tick(60000);
  assert.ok(room.live, 'the clock stopped when they came back');
  c.drop(); t.mock.timers.tick(61000);
  assert.ok(room.live && room.members.length === 2);
  a.drop(); t.mock.timers.tick(16000);
  assert.ok(!room.live && room.members.length === 1);
  b.say({ t: 'bye' });
  assert.ok(room.empty && room.shut);
});

test('everyone hears everyone; pings and checks stay between the fighters; nonsense is shown the door', () => {
  const [, [a, b, c]] = crowd(3);
  for (const s of ['Boo!', 'Boo!']) c.say({ t: 'say', s });
  b.say({ t: 'typing', on: true });
  assert.deepEqual(a.heard('said', 'typing'), [{ t: 'said', s: 'Boo!', from: c.id }, { t: 'typing', on: true, from: b.id }]);
  a.say({ t: 'p', c: 5 }); b.say({ t: 'q', c: 5 }); a.say({ t: 'h', m: 1, k: 60, h: 9 }); c.say({ t: 'p', c: 7 });
  assert.deepEqual([a.heard('q').length, b.heard('p', 'h').length, c.heard('p', 'h', 'q').length], [1, 2, 1]);
  c.say({ t: 'say', s: 7 });
  assert.equal(c.closed, 4007);
});

const win = (pair, m, w) => pair.forEach((p) => p.say({ t: 'result', m, w }));

test('coins: the winner stays on, the loser makes way, and the line moves up', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const [room, [a, b, c, d, e]] = crowd(5);
  d.say({ t: 'up' }); c.say({ t: 'up' }); d.say({ t: 'up' }); a.say({ t: 'up' });
  assert.deepEqual([room.seats, a.state.line], [[a.id, b.id], [d.id, c.id]], 'one coin each, and fighters have no need of one');
  t.mock.timers.tick(60000);
  assert.equal(room.m, 1, 'nobody is hurried');
  win([a, b], 1, 0);
  assert.deepEqual([e.state.won, e.state.next, e.state.streak, room.live], [0, d.id, 1, true]);
  a.say({ t: 'again', m: 1 }); b.say({ t: 'again', m: 1 });
  assert.equal(room.m, 1, 'no rematch with others waiting');
  t.mock.timers.tick(TURN.won);
  assert.deepEqual([room.seats, room.line, room.m, room.live], [[a.id, d.id], [c.id], 2, true]);
  win([a, d], 2, 0);
  assert.equal(e.state.streak, 2);
  b.say({ t: 'up' }); // back of the line with you
  t.mock.timers.tick(TURN.won);
  assert.deepEqual([room.seats, room.line], [[a.id, c.id], [b.id]]);
  win([a, c], 3, 1);
  assert.deepEqual([e.state.won, e.state.streak], [1, 1]);
  t.mock.timers.tick(TURN.won);
  assert.deepEqual(room.seats, [b.id, c.id], 'they stay on whichever side they won');
});

test('coins: taken back, put down late, or belonging to someone who has gone', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const [room, [a, b, c, d]] = crowd(4);
  c.say({ t: 'up' }); c.say({ t: 'pass' });
  win([a, b], 1, 1);
  t.mock.timers.tick(60000);
  assert.equal(room.m, 1);
  a.say({ t: 'again', m: 1 }); b.say({ t: 'again', m: 1 });
  assert.equal(room.m, 2, 'with nobody in line they may go again');
  win([a, b], 2, 1);
  c.say({ t: 'up' }); d.say({ t: 'up' });
  c.drop();
  assert.equal(d.state.next, d.id, 'passed over while away');
  t.mock.timers.tick(TURN.late);
  assert.deepEqual([room.seats, room.line], [[d.id, b.id], [c.id]], 'but not forgotten');
  t.mock.timers.tick(61000);
  assert.deepEqual(room.line, []);
});

test('coins: when a fighter leaves, whoever is next steps in after a moment, before anyone else can', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const [room, [a, b, c, d]] = crowd(4);
  c.say({ t: 'up' });
  a.say({ t: 'down' });
  assert.deepEqual([room.live, d.state.next, d.state.seats], [false, c.id, [null, b.id]]);
  d.say({ t: 'up' });
  assert.deepEqual(room.line, [c.id, d.id], 'no pushing in');
  t.mock.timers.tick(TURN.left);
  assert.deepEqual([room.seats, room.live, room.line], [[c.id, b.id], true, [d.id]]);
  b.say({ t: 'bye' }); c.say({ t: 'bye' });
  t.mock.timers.tick(TURN.left);
  assert.deepEqual([room.seats.filter(Boolean), room.live], [[d.id], false], 'the last one waits for company');
});

test('one report of a win is enough if the other never comes, and an old one counts for nothing', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const [room, [a, b, c]] = crowd(3);
  c.say({ t: 'result', m: 1, w: 0 });
  a.say({ t: 'result', m: 1, w: 0 });
  assert.equal(room.won, null);
  t.mock.timers.tick(TURN.report);
  assert.equal(room.won, 0);
  a.say({ t: 'again', m: 1 }); b.say({ t: 'again', m: 1 });
  b.say({ t: 'result', m: 1, w: 1 });
  t.mock.timers.tick(TURN.report);
  assert.deepEqual([room.m, room.won], [2, null]);
});

test('a fight that starts because somebody came or stepped in is marked as such; a rematch is not', () => {
  const [room, [a, b]] = crowd(2);
  assert.ok(a.state.fresh && b.state.fresh);
  a.say({ t: 'again', m: 1 }); b.say({ t: 'again', m: 1 });
  assert.deepEqual([room.m, a.state.fresh], [2, false]);
  b.say({ t: 'bye' });
  const c = person(room, 'C');
  assert.ok(room.m === 3 && a.state.fresh && c.state.fresh);
  const d = person(room, 'D');
  c.say({ t: 'bye' });
  d.say({ t: 'up' });
  assert.deepEqual([room.m, room.live, a.state.fresh], [4, true, true]);
});

test('a room that everybody has left can be gone back to, by whichever version of the game', () => {
  let emptied = 0;
  const room = new Ring('BCDF', true, () => { emptied++; }), sock = () => ({ got: [], send(d) { this.got.push(JSON.parse(d)); }, close(c) { this.shut = c; } });
  const query = (k, b) => new URLSearchParams({ k: k.repeat(16), n: k, c: '0', b });
  const a = sock(), b = sock();
  assert.ok(admit(room, a, query('a', 'old')) && admit(room, b, query('b', 'old')));
  room.message(a, '{"t":"bye"}'); room.message(b, '{"t":"bye"}');
  assert.deepEqual([emptied, room.empty], [1, true]);
  const back = sock();
  assert.ok(admit(room, back, query('a', 'new')));
  assert.deepEqual([back.got[0].people.length, back.got[0].note, back.got[0].live], [1, '', false]);
});

test('with no fight on, nobody who has gone away keeps a place, and whoever comes in has it', () => {
  const room = open(), a = person(room, 'A');
  a.drop();
  const b = person(room, 'B');
  assert.deepEqual([room.seats, room.live], [[b.id, null], false]);
  a.come();
  assert.ok(room.live && room.seats.includes(a.id), 'and they are back in time to fight');
  b.say({ t: 'down' });
  assert.ok(!room.live);
  const c = person(room, 'C');
  assert.deepEqual([room.live, room.seats.includes(c.id), room.seats.includes(b.id)], [true, true, false], 'whoever would rather watch is not waiting for a place');
});
