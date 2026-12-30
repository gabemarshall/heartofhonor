// Lasting rooms, or halls: open rooms with a name of their own, that are there whenever anybody comes by. Whoever makes one has the key to it, which is kept on
// their device and is all it takes to be rid of it. There are no accounts. Not everybody can make one yet: it takes a word, of which only the hash is here.
import { newCode } from './room.js';

export const HALL_KEEP = 30 * 24 * 3600e3; // ms a hall is kept after anybody was last in it
const WORD = '6932d92e54ed6d3690b9d489465d7ddc266de155d69f3833eedde59762d34338';
const SHAPE = /^[a-z0-9]+(-[a-z0-9]+)*-[a-z]{4}$/, MOST = 16;

/** Whether it could be the name of one: words, and four letters that nobody would guess. */
export const isHall = (s) => typeof s === 'string' && s.length <= MOST + 5 && SHAPE.test(s);
/** What `typed` is on an address, or null if nothing is left of it. */
export function hallName(typed) {
  const plain = String(typed ?? '').toLowerCase().replace(/['\u2019]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, MOST).replace(/^-+|-+$/g, '');
  return plain ? `${plain}-${newCode().toLowerCase()}` : null;
}

export async function digest(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text)));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export const mayBuild = async (word) => typeof word === 'string' && word.length < 100 && (await digest(word.trim().toLowerCase())) === WORD;
export const newKey = () => [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Everybody out, and the door shut. */
export function shut(room) {
  const all = room.members;
  room.members = []; // first, or each of them has their place kept for a while
  for (const x of all) {
    clearTimeout(x.timer);
    try { x.sock?.close(4006, 'closed'); } catch { /* gone */ }
  }
  room.hush();
}

/** What a request says, or {} if it is no sense. */
export async function said(request) { try { const text = await request.text(); return text.length < 1000 ? JSON.parse(text) ?? {} : {}; } catch { return {}; } }
