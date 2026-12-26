// The names of the places to fight, for menus and for the server, which needs none of the paint.

/** The road through the realms: the order they are fought in. The last is the King's. */
export const ORDER = ['green', 'blue', 'orange', 'gold', 'teal', 'pink', 'red', 'violet', 'rust', 'silver', 'black', 'king'];
export const ARENAS = ['village', ...ORDER, 'random'];

/** What a choice turns out to be. The village is where fights have always been. */
export const pickArena = (choice, rnd = Math.random) => (choice === 'random' ? ARENAS[Math.floor(rnd() * (ARENAS.length - 1))] : ARENAS.includes(choice) ? choice : 'village');
