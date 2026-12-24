// The tournament server, with no browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Cup, TIMES } from '../server/cup.js';
import { Room, knightName } from '../server/room.js';
import { LIVERIES } from '../src/livery.js';
import { CHAT, clean, hears } from '../src/online/chat.js';

const sockets = [];
const person = (cup, name, token = name.padEnd(16, 'x'), lock = true) => {
  const p = { token, name, last: null, inputs: 0, closed: null };
  p.sock = { send: (d) => { const m = JSON.parse(d); if (m.t === 'cup') p.last = m; if (m.t === 'i') p.inputs++; (p.got ??= []).push(m); }, close: (c) => { p.closed = c; } };
  p.say = (m) => cup.message(p.sock, JSON.stringify(m));
  p.id = cup.join(p.sock, token, name, 0);
  if (lock) p.say({ t: 'lock', on: true });
  sockets.push(cup);
  return p;
};
test('three thousand brackets run as drawn, whoever wins', () => {
  const count = {};
  for (let run = 0; run < 3000; run++) {
    const n = 2 + (run % 3), cup = new Cup('BCDF', true), people = ['Ann', 'Bob', 'Cy', 'Dee'].slice(0, n).map((x) => person(cup, x));
    people[1].say({ t: 'start' });
    assert.equal(cup.phase, 'lobby', 'only the host starts');
    people[0].say({ t: 'start' });
    assert.equal(cup.slots.filter((s) => s.id === 0).length, 4 - n, 'bots fill the gaps');
    let fights = 0;
    while (cup.phase !== 'done') {
      assert.equal(cup.phase, 'ready');
      const pair = [0, 1].map((s) => people.find((p) => p.id === cup.fighter(s)?.id));
      assert(pair.some(Boolean), 'nobody waits for two bots');
      const m = cup.m, w = pair[0] && pair[1] ? (Math.random() < 0.5 ? 0 : 1) : (pair[0] ? 0 : 1) ^ (Math.random() < 0.2);
      pair.forEach((p) => p?.say({ t: 'ready', m }));
      assert.equal(cup.phase, 'fight');
      const watchers = people.filter((p) => !pair.includes(p)), before = watchers.map((p) => p.inputs);
      pair.forEach((p) => p?.say({ t: 'i', m, s: 0, v: [0, 0, 1], a: 0, ...(pair[0] && pair[1] ? {} : { w: [0, 0, 2] }) }));
      watchers.forEach((p, i) => assert(p.inputs > before[i], 'watchers see every fight'));
      assert.deepEqual(cup.log.map((l) => l.length), [3, 3]);
      pair.forEach((p) => p?.say({ t: 'result', m, w }));
      fights++;
    }
    const g = cup.games, W = (i) => (g[i].w ? g[i].b : g[i].a), L = (i) => (g[i].w ? g[i].a : g[i].b);
    assert.equal(g.length, 6);
    assert.deepEqual([g[2].a, g[2].b], [W(0), W(1)]);
    assert.deepEqual([g[3].a, g[3].b], [L(0), L(1)]);
    assert.deepEqual([g[4].a, g[4].b], [L(2), W(3)], 'loser of winners meets winner of losers');
    assert.deepEqual([g[5].a, g[5].b], [W(2), W(4)], 'two straight wins skip to the final');
    const losses = [0, 1, 2, 3].map((p) => [0, 1, 2, 3, 4, 5].filter((i) => L(i) === p).length);
    assert(losses[L(3)] === 2 && losses[L(4)] === 2, 'out after two losses');
    const key = `${n} people`;
    (count[key] ??= { runs: 0, fights: 0, botChampions: 0 }).runs++;
    count[key].fights += fights;
    if (cup.isBot(W(5))) count[key].botChampions++;
    clearInterval(cup.timer);
  }
  assert.equal(count['4 people'].botChampions, 0);
});

test('silence, quarrels, lost connections and walkouts', () => {
  const cup = new Cup('BCDF', true), [a, b, c] = ['Ann', 'Ann', '<b>Zed!</b>long'].map((x, i) => person(cup, x, `token${i}`.padEnd(16, 'x')));
  assert.deepEqual(cup.members.map((x) => x.name), ['Sir Ann', 'Sir Ann 2', 'Sir bZedblong']);
  a.say({ t: 'start' });
  assert.equal(cup.join({ send() {}, close() {} }, 'late'.padEnd(16, 'x'), 'Late'), null, 'no late entries');
  const all = [a, b, c], who = (s) => all.find((p) => p.id === cup.fighter(s)?.id);
  let t = Date.now();
  // Nobody presses ready: it starts by itself.
  cup.check(t + TIMES.auto + 1000);
  assert.equal(cup.phase, 'fight');
  // Reports disagree: fight again.
  const [r, u] = [who(0), who(1)], m = cup.m;
  r.say({ t: 'result', m, w: 0 }); u.say({ t: 'result', m, w: 1 });
  assert.equal(cup.phase, 'ready'); assert.equal(cup.m, m + 1); assert.equal(cup.games[0].w, null);
  // An old message for the last fight does nothing.
  r.say({ t: 'ready', m }); assert.deepEqual(cup.ready, [false, false]);
  r.say({ t: 'ready', m: cup.m }); u.say({ t: 'ready', m: cup.m });
  // Drop and come back in mid fight: gets the whole fight.
  r.say({ t: 'i', m: cup.m, s: 0, v: [0, 0, 5, 6], a: 0 });
  r.say({ t: 'i', m: cup.m, s: 9, v: [1], a: 0 });
  assert.equal(r.got.at(-1).t, 'have', 'a gap is asked for');
  cup.closed(r.sock);
  assert.equal(cup.phase, 'fight');
  r.got = []; cup.join(r.sock, r.token, 'Ann');
  assert.deepEqual(r.got.find((x) => x.t === 'i' && x.seat === 0).v, [0, 0, 5, 6]);
  // Away too long: forfeits, and a bot takes the place.
  cup.closed(r.sock);
  cup.check(Date.now() + TIMES.absentFight + 1000);
  assert.equal(cup.games[0].w, 1); assert.match(cup.note, /forfeits/); assert.equal(cup.slots[0].id, 0);
  // Everyone leaves: the room closes.
  let shut = false; cup.onEmpty = () => { shut = true; };
  u.say({ t: 'bye' }); all.forEach((p) => p.say({ t: 'bye' }));
  assert(shut && cup.empty);
});

test('waiting players may let their phones sleep', () => {
  // A phone that sleeps between its own fights keeps its place.
  const cup = new Cup('BCDF', true), all = ['A', 'B', 'C'].map((x) => person(cup, x));
  all[0].say({ t: 'start' });
  const idle = all.find((p) => ![0, 1].some((s) => cup.fighter(s)?.id === p.id));
  cup.closed(idle.sock);
  cup.check(Date.now() + 25000);
  assert(cup.member(idle.id), 'waiting players may sleep');
  clearInterval(cup.timer);
});

test('everyone is a Sir, once', () => {
  assert.equal(knightName('Bob'), 'Sir Bob');
  assert.equal(knightName('sir bob'), 'Sir bob');
  assert.equal(knightName('Sirius'), 'Sir Sirius');
  assert.equal(knightName(' Sir '), 'Sir Nobody');
  assert.equal(knightName('Bartholomew'), 'Sir Bartholome');
  assert.equal(knightName('bob', ['Sir Bob', 'Sir bob 2']), 'Sir bob 3');
  const cup = new Cup('BCDF', true);
  assert.equal(cup.member(person(cup, 'Rust').id).name, 'Sir Rust 2', 'the bot had it first');
});

test('colours: first come, first served, and nobody starts until all are locked in', () => {
  const cup = new Cup('BCDF', true); const [a, b, c] = ['A', 'B', 'C'].map((x) => person(cup, x, undefined, false));
  const worn = () => cup.members.map((x) => x.livery);
  assert.deepEqual(worn(), [0, 1, 2], 'all wanted red');
  b.say({ t: 'pick', c: 0 }); assert.deepEqual(worn(), [0, 1, 2], 'taken');
  a.say({ t: 'pick', c: 7 }); b.say({ t: 'pick', c: 0 }); assert.deepEqual(worn(), [7, 0, 2]);
  a.say({ t: 'lock', on: true }); a.say({ t: 'pick', c: 5 }); assert.equal(worn()[0], 7, 'locked');
  a.say({ t: 'start' }); assert.equal(cup.phase, 'lobby');
  b.say({ t: 'lock', on: true }); cup.closed(c.sock); // asleep, so not waited for
  a.say({ t: 'start' }); assert.equal(cup.phase, 'ready');
  assert.equal(new Set(cup.slots.map((s) => s.livery)).size, 4, 'the bot found something else to wear');
  assert.equal(LIVERIES[cup.slots.find((s) => s.id === 0).livery].key, 'rust');
  a.say({ t: 'pick', c: LIVERIES.length }); assert.equal(a.closed, 4007);
});

test('a duel starts with two names and two colours', () => {
  const room = new Room('BCDF', true); const got = [];
  const sock = () => ({ send: (d) => got.push(JSON.parse(d)), close() {} });
  room.join(sock(), 'a'.repeat(16), 'Bob', 4); room.join(sock(), 'b'.repeat(16), 'Sir Bob', 4);
  assert.deepEqual(got.at(-1).who, [{ name: 'Sir Bob', livery: 4 }, { name: 'Sir Bob 2', livery: 0 }]);
});

test.after(() => sockets.forEach((c) => clearInterval(c.timer)));

test('messages are short, plain, and not too frequent', () => {
  assert.equal(clean('  hello   there \n friend  '), 'hello there friend');
  assert.equal(clean('\u{1F600}it\u2019s \u201cme\u201d'), 'it\'s "me"');
  assert.equal(clean('x'.repeat(200)).length, CHAT.most);
  const who = {};
  const say = (s, now) => hears(who, { t: 'say', s }, now)?.s ?? null;
  assert.equal(say('one', 0), 'one');
  assert.equal(say('two', 1000), null);
  assert.equal(say('   ', 4000), null);
  assert.equal(say('three', CHAT.rest), 'three');
});

test('in a duel the other player hears you, and floods and nonsense go nowhere', () => {
  const room = new Room('BCDF', true), got = [[], []];
  const socks = got.map((g) => ({ send: (d) => g.push(JSON.parse(d)), close(c) { this.code = c; } }));
  room.join(socks[0], 'a'.repeat(16), 'Ann', 0);
  const say = (i, m) => room.message(socks[i], JSON.stringify(m));
  say(0, { t: 'say', s: 'anyone?' });
  room.join(socks[1], 'b'.repeat(16), 'Bob', 1);
  for (const s of ['hi', 'hi', 'hi']) say(0, { t: 'say', s });
  say(1, { t: 'typing', on: true });
  const heard = (i) => got[i].filter((m) => ['said', 'typing'].includes(m.t));
  assert.deepEqual(heard(1), [{ t: 'said', s: 'hi', from: 0 }]);
  assert.deepEqual(heard(0), [{ t: 'typing', on: true, from: 1 }]);
  say(1, { t: 'say', s: 7 });
  assert.equal(socks[1].code, 4007);
});

test('in a tournament everyone hears everyone, watchers included, and a chatterbox does not spoil the fight', () => {
  const cup = new Cup('BCDF', true), people = ['Ann', 'Bob', 'Cy', 'Dee'].map((x) => person(cup, x));
  const heard = (p) => p.got.filter((m) => m.t === 'said');
  people[0].say({ t: 'say', s: 'early' });
  people[0].say({ t: 'start' });
  const m = cup.m, pair = [0, 1].map((s) => people.find((p) => p.id === cup.fighter(s).id)), out = people.filter((p) => !pair.includes(p));
  pair.forEach((p) => p.say({ t: 'ready', m }));
  out[0].say({ t: 'say', s: 'Boo!' });
  out[0].say({ t: 'say', s: 'Boo!' });
  pair[0].say({ t: 'say', s: 'Quiet!' });
  assert.deepEqual(heard(pair[1]), [{ t: 'said', s: 'Boo!', from: out[0].id }, { t: 'said', s: 'Quiet!', from: pair[0].id }]);
  assert.deepEqual(heard(out[0]), [{ t: 'said', s: 'Quiet!', from: pair[0].id }]);
  assert.equal(heard(out[1]).length, 2);
  assert.ok(cup.phase === 'fight' && cup.log.every((l) => l.length === 0));
  clearInterval(cup.timer);
});
