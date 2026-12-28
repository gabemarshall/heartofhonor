// Where the old master lives, and gives lessons: a cottage and its garden, up in the hills on a fine morning, and nobody there to watch. It is not one of the
// realms and nobody can choose it: it comes with the master. `day` and `lonely` are its own: no lamps are lit, and no one has come. See garden.js for what lives there.
const STREET = 137, FOOT = 154;

export const YARD = {
  day: true, lonely: true,
  clouds: ['#c4d6e6', '#dce8f2', '#f0f6fa', '#ffffff'],
  name: 'The hills', arena: "The Old Master's garden", land: 'Hills', air: 'seeds', wall: 0xf4ecd8, track: ['#d8c090', '#c2a674', '#a88c5e', '#8a7048', '#7ca04c'],
  rail: ['#a08058', '#6c5238', '#b89868'], moon: ['#fffbe4', '#fffbe4'], dusk: [0.96, 0.94, 0.93],
  sky(b) { b.bands(['#5a94cc', '#6ca2d4', '#80b0dc', '#96c0e2', '#accfe8', '#c2dcec', '#d6e6ea', '#e6ecdc']); },
  far(b) {
    b.ridge('#a4bccc', 92, 7, 0.021, 0.6, { crest: '#b8ccd6' });
    b.ridge('#8cacac', 102, 6, 0.03, 2.4, { crest: '#a4c0b8' });
    // a church down in the valley, where everybody else is
    b.box('#c8bca4', 262, 98, 5, 12); b.box('#a89c88', 265, 98, 2, 12); for (let i = 0; i < 9; i++) b.box('#7c8088', 262 + i * 0.28, 97 - i, 5 - i * 0.56, 1); b.box('#c8bca4', 267, 104, 11, 6); for (let i = 0; i < 4; i++) b.box('#8c6c58', 266 + i, 103 - i, 13 - i * 2, 1);
    for (const x of [282, 290, 250]) { b.box('#d0c4ac', x, 106, 6, 4); for (let i = 0; i < 3; i++) b.box('#94705a', x - 1 + i, 105 - i, 8 - i * 2, 1); }
    b.ridge('#7ca078', 111, 5, 0.036, 4.1, { crest: '#94b488' });
    for (let i = 0; i < 26; i++) b.blob(['#4c7454', '#648c60', '#80a870'], b.left + b.rnd() * b.width, 112 + b.rnd() * 5, 3 + b.int(0, 2), 0.7);
    b.ridge('#6c9460', 122, 4, 0.027, 1.2, { crest: '#88ac6c' });
    // sheep, and the path that comes up from the valley
    for (let y = 112; y < 146; y++) { const k = (y - 112) / 34, x = 246 - k * 46 + Math.sin(k * 6) * 12, w = 1.5 + k * k * 13; b.box('#c8b48c', x - w / 2, y, w, 1); }
    for (const [x, y] of [[64, 126], [71, 128], [84, 125], [306, 127], [316, 129], [-24, 127], [372, 126]]) { b.box('#f0ece0', x, y, 4, 3); b.box('#c8c4b8', x, y + 2, 4, 1); b.box('#4a4444', x + 4, y, 1, 2); b.box('#4a4444', x, y + 3); b.box('#4a4444', x + 3, y + 3); }
  },
  town(b) {
    const leaf = ['#3c6a40', '#548a4c', '#78aa5c'], bark = '#5a4434';
    // a wall of loose stones round the back of it
    for (let x = b.left; x < b.right; x += 6) { const h = 11 + b.int(0, 2); b.box('#8c8478', x, STREET - h, 6, h); for (let y = STREET - h; y < STREET; y += 3) { b.box(['#a89e8e', '#988e80', '#b4aa98'][b.int(0, 2)], x + ((y >> 1) % 2), y, 5, 2); } if (b.rnd() < 0.3) b.box('#6c9058', x, STREET - h, 4, 1); }
    // an orchard beyond either end of it
    for (const [x, t] of [[-196, 58], [-160, 52], [-124, 60], [-86, 50], [-48, 56], [340, 54], [378, 60], [418, 52], [456, 58], [496, 54], [532, 60]]) {
      b.tree(x, STREET, t, leaf, bark, t * 0.27);
      for (let i = 0; i < 9; i++) b.box('#d85040', x + (b.rnd() - 0.5) * t * 0.6, STREET - t * (0.45 + b.rnd() * 0.45), 2, 2);
    }
    // the cottage: thatch, and roses round the door
    const s = { wall: '#dccdae', beam: '#6a5040', roof: ['#94783e', '#b8984e', '#d6b868'], kind: 'straw', pane: '#54707c', timbers: 12, wood: '#5c7c78', chimney: '#a08c80' };
    b.house(s, 14, 111, 58, 20, STREET, { door: 0.45, smoke: 0.78, panes: [0.1, 0.76] });
    for (let i = 0; i < 46; i++) { const side = i % 2 ? 38 : 50, y = STREET - b.rnd() * 20; b.box(b.rnd() < 0.3 ? '#e87888' : '#5c8850', side + (b.rnd() - 0.5) * 5, y, 2, 1); }
    // his vegetables, in rows, and a scarecrow that has seen better days
    for (let k = 0; k < 7; k++) { b.box('#7c6244', 82 + k * 6, 134, 5, 3); b.box(['#5c9048', '#74a450', '#4c8050'][k % 3], 82 + k * 6, 131 - (k % 2), 4, 3); if (k % 3 === 0) b.box('#e8904c', 83 + k * 6, 133, 2, 1); }
    b.box('#6a5040', 107, 110, 1, 24); b.box('#6a5040', 101, 116, 13, 1); b.box('#8c7460', 104, 115, 7, 9); b.box('#74604e', 109, 115, 2, 9); b.box('#d6b868', 105, 109, 5, 5); b.box('#94783e', 103, 109, 9, 1); b.box('#94783e', 105, 107, 5, 2); b.box('#d6b868', 100, 116, 1, 3); b.box('#d6b868', 114, 116, 1, 3);
    // the well
    b.box('#9c9284', 134, 125, 16, 12); b.box('#b8ae9c', 134, 125, 16, 2); for (let i = 0; i < 9; i++) b.box('#80776c', 135 + b.rnd() * 12, 128 + b.rnd() * 8, 3, 1); b.box(bark, 135, 109, 2, 16); b.box(bark, 147, 109, 2, 16); for (let i = 0; i < 5; i++) b.box(i % 2 ? '#94604c' : '#a87058', 131 + i * 2, 109 - i, 22 - i * 4, 1); b.box('#6a5040', 137, 114, 10, 1); b.box('#c8b48c', 142, 115, 1, 6); b.box('#7c6244', 140, 120, 4, 4);
    // an apple tree older than he is, with a bench under it
    b.tree(196, STREET, 74, leaf, bark, 24); b.box(bark, 193, 108, 6, 29); b.box('#75594a', 193, 108, 2, 29);
    for (let i = 0; i < 16; i++) b.box('#d85040', 174 + b.rnd() * 44, 66 + b.rnd() * 36, 2, 2);
    b.box('#94744e', 206, 130, 20, 2); b.box('#6a5040', 208, 132, 2, 5); b.box('#6a5040', 222, 132, 2, 5);
    // a lean-to, with the sticks he has worn out leaning on it, and firewood
    b.box('#94785a', 250, 113, 34, 24); for (let x = 250; x < 284; x += 5) b.box('#7c6248', x, 113, 1, 24); b.box('#5c4838', 262, 118, 16, 19); for (let i = 0; i < 7; i++) b.box(i % 2 ? '#b8984e' : '#d6b868', 247 + i, 113 - i, 40 - i * 2, 1);
    for (const [x, l] of [[241, 27], [244, 30], [247, 25]]) for (let i = 0; i < l; i++) b.box('#c89a5e', x + i * 0.22, STREET - i, 1, 1);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - r; i++) { b.box('#8a6a4a', 289 + i * 5 + r * 2.5, 133 - r * 4, 4, 4); b.box('#d8b888', 290 + i * 5 + r * 2.5, 134 - r * 4, 2, 2); }
    // washing on a line
    b.box(bark, -34, 112, 2, 25); b.box(bark, 4, 112, 2, 25); b.box('#e8e0cc', -32, 114, 36, 1); b.box('#e8e4d8', -26, 115, 8, 10); b.box('#ccc8bc', -20, 115, 2, 10); b.box('#8a9cac', -14, 115, 7, 8); b.box('#c0a888', -4, 115, 6, 11);
    // and grass, with flowers in it
    b.box('#6c9450', b.left, STREET, b.width, FOOT - STREET); b.box('#88b05c', b.left, STREET, b.width, 1);
    for (let i = 0; i < 620; i++) b.box(['#7ca458', '#5c8448', '#94b864', '#648c4c'][b.int(0, 3)], b.left + b.rnd() * b.width, STREET + 1 + b.rnd() * 14, 1 + b.int(0, 2), 1);
    for (let i = 0; i < 110; i++) b.box(['#f4f0e0', '#f0d060', '#e08898', '#a8a0dc'][b.int(0, 3)], b.left + b.rnd() * b.width, STREET + 2 + b.rnd() * 11);
    b.windows.length = 0; // nobody lights a lamp in the morning
  },
};
