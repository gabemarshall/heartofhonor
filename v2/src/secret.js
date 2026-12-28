// Things that are here but not for everybody yet. Whoever opens the game with the right word on its address (`?yard=`) has them until they close that tab.
// The word itself is not in here, only its hash. That keeps it out of sight and no more: this code is public, and anybody who wants to can go round it.
const WORDS = { 1792738879: 'master' };
const KEY = 'heart-of-honor-yard';

/** FNV-1a, 32 bits. */
export const hash = (word) => [...word].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261 | 0) >>> 0;
export const opens = (word) => WORDS[hash(word.trim().toLowerCase())] ?? null;

let open = null;
/** Looks at the address, and takes the word off it so that it is not passed on by accident. */
export function knock() {
  try {
    const here = new URL(location.href), word = here.searchParams.get('yard');
    if (word !== null) {
      here.searchParams.delete('yard');
      history.replaceState(history.state, '', here);
      if (opens(word)) sessionStorage.setItem(KEY, opens(word));
    }
    open = sessionStorage.getItem(KEY);
  } catch { /* no storage: then not today */ }
}
export const has = (what) => open === what;
