// What can be put in the box for a room's code: src/online/entry.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { reads, roomIn } from '../src/online/entry.js';
import { isHall } from '../server/hall.js';

const known = (w) => ['open-sesame'].includes(w.trim().toLowerCase());
const U = 'https://example.test/';

test('a code, a name, or a link with either in it, however it was copied', () => {
  for (const [text, room] of [['BCDF', 'BCDF'], [' bcdf ', 'BCDF'], ['The-Pit-BCDF', 'the-pit-bcdf'], [`${U}?room=BCDF`, 'BCDF'], [`I challenge you! ${U}?room=the-pit-bcdf`, 'the-pit-bcdf'],
    [`${U.toUpperCase()}?room=bcdf&x=1`, 'BCDF'], [`${U}?debug&room=BCDF.`, 'BCDF'], ['', null], ['hello there', null], [U, null], [`${U}?room=`, null], [null, null], ['ABCDE', null]]) assert.equal(reads(text, known).room, room, String(text));
  assert.ok(isHall(roomIn('the-pit-bcdf')));
});

test('a word, by itself or on a link, and never one that means nothing', () => {
  for (const text of ['open-sesame', ' OPEN-SESAME ', `${U}?yard=open-sesame`]) assert.ok(known(reads(text, known).word), text);
  for (const text of ['please', `${U}?yard=please`, 'BCDF', '']) assert.equal(reads(text, known).word, null, text);
  const both = reads(`${U}?yard=open-sesame&room=BCDF`, known);
  assert.deepEqual([both.word, both.room], ['open-sesame', 'BCDF']);
});
