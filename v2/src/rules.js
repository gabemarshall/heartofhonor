// The rules as text, to be kept beside saved fights: see saved.js.
import combat from './combat.js?raw';
import trig from './trig.js?raw';
import { bundle } from './saved.js';

export const RULES = { id: import.meta.env.VITE_RULES, code: bundle(combat, trig) };
