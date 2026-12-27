import test from 'node:test';
import assert from 'node:assert/strict';
import { Attract, INVITES } from '../src/attract.js';

/** Seconds until something happens, and what; or null if nothing does in ten minutes. */
const wait = (a, page) => {
  for (let ms = 100; ms <= 600000; ms += 100) { const due = a.tick(100, page); if (due) return [due, ms / 1000]; }
  return null;
};

test('left alone, the title shows the game off, and does so again every so often', () => {
  const a = new Attract();
  assert.deepEqual(wait(a, 'title'), ['show', 20]);
  assert.deepEqual(wait(a, 'title'), ['show', 45]);
  assert.deepEqual(wait(a, 'title'), ['show', 45]);
  assert.equal(a.shows, 3);
});

test('touching anything starts the wait over', () => {
  const a = new Attract();
  for (let i = 0; i < 190; i++) a.tick(100, 'title');
  a.touched();
  assert.deepEqual(wait(a, 'title'), ['show', 20]);
});

test('a menu that was walked away from goes back to the title, but nothing worth keeping is taken away', () => {
  for (const page of ['main', 'more', 'options', 'credits', 'story', 'map', 'practice', 'fallen']) assert.deepEqual(wait(new Attract(), page), ['title', 90]);
  for (const page of ['match', 'paused', 'saved', 'help', null]) assert.equal(wait(new Attract(), page), null);
});

test('time on one screen does not count towards another', () => {
  const a = new Attract();
  for (let i = 0; i < 800; i++) a.tick(100, 'main');
  assert.deepEqual(wait(a, 'title'), ['show', 20]);
});

test('the title has words for each way of playing', () => {
  assert.deepEqual(Object.keys(INVITES), ['keys', 'pad', 'touch']);
});
