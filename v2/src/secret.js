// Things that are here but not for everybody yet. Whoever opens the game with the right word on its address (`?yard=`) has them until they close that tab.
// The word itself is not in here, only its hash. That keeps it out of sight and no more: this code is public, and anybody who wants to can go round it.
const WORDS = { 1792738879: 'master', 1460760359: 'hall' };
const KEY = 'heart-of-honor-doors';

/** FNV-1a, 32 bits. */
export const hash = (word) => [...word].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261 | 0) >>> 0;
export const opens = (word) => WORDS[hash(word.trim().toLowerCase())] ?? null;

let open = {}; // what there is, and the word it was opened with
/** Opens whatever `word` opens, until this tab is closed. Says what that was, or null. */
export function tell(word) {
  const what = opens(word);
  if (!what) return null;
  open = { ...open, [what]: word.trim().toLowerCase() };
  try { sessionStorage.setItem(KEY, JSON.stringify(open)); } catch { /* until the page is, then */ }
  return what;
}

/** Looks at the address, and takes the word off it so that it is not passed on by accident. Says what it opened, or null. */
export function knock() {
  try {
    open = JSON.parse(sessionStorage.getItem(KEY) ?? '{}');
    const here = new URL(location.href), word = here.searchParams.get('yard');
    if (word !== null) {
      here.searchParams.delete('yard');
      history.replaceState(history.state, '', here);
      return tell(word);
    }
  } catch { /* no storage: then not today */ }
  return null;
}
export const has = (what) => Object.hasOwn(open ?? {}, what);
/** The word itself, for the server, which wants to hear it too. */
export const wordFor = (what) => open?.[what] ?? null;
