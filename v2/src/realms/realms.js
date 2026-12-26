// The eleven realms, one to a knight and near enough their colours, and the King's throne room. Each has a name, an arena, and painters for the planes behind the
// fight: `sky`, `far` (the land and its castle) and `town` (the houses, down to the street). Numbers are pixels of the old screen, 0 to 320 across;
// the planes run on to either side. Behind the fighters it stays darker and duller than they are.

const STREET = 137;            // where houses meet the street
const FOOT = 154;              // the bottom of the picture
// Where houses go along the street, with room between them, and what stands in the gaps.
const PLOTS = [[-206, 58], [-122, 40], [-60, 46], [4, 52], [108, 30], [146, 40], [288, 40], [350, 42], [410, 50], [484, 46]];
const GAPS = [-216, -138, -70, -8, 70, 90, 196, 214, 250, 270, 338, 398, 470, 536];

const street = (b, [base, edge, light, dark], stones = 340) => {
  b.box(base, b.left, STREET, b.width, FOOT - STREET);
  b.box(edge, b.left, STREET, b.width, 1);
  for (let i = 0; i < stones; i++) b.box(b.rnd() < 0.5 ? light : dark, b.left + b.rnd() * b.width, STREET + 2 + b.rnd() * 13, 2 + b.int(0, 1), 1);
};
const banner = (b, x, y, h, color, trim) => { b.box(color, x, y, 6, h); b.box(trim, x, y, 6, 1); b.box(trim, x + 2, y + h * 0.35, 2, 3); b.box(color, x, y + h, 2, 2); b.box(color, x + 4, y + h, 2, 2); };

export const REALMS = {
  // ---------------------------------------------------------------- red: a mountain on fire
  red: {
    clouds: ['#3a1218', '#54201f', '#7a3226', '#a84c30'],
    name: 'Cinderfell', arena: 'The Ember Yard', land: 'Volcano', air: 'embers', wall: 0xd8a0a0,
    ground: ['#d8582c', '#4a2c28', '#231418'], rail: ['#5a3432', '#331c22', '#7e483e'], warm: [255, 110, 50], dusk: [0.92, 0.74, 0.76], moon: ['#f0a070', '#c86a4a'],
    sky(b) { b.bands(['#12080f', '#1f0b16', '#33101b', '#4c161d', '#6b1f1e', '#8d2f20', '#ac4622', '#c66428']); b.stars(20, 40); },
    far(b) {
      b.peak(80, 140, 62, 90, ['#5a2a2c', '#46212a', '#331824']); b.peak(330, 140, 58, 80, ['#5a2a2c', '#46212a', '#331824']); b.peak(-40, 140, 50, 70, ['#4e2529', '#3f1e27', '#2e1622']);
      // the mountain itself, its mouth alight, and what runs out of it
      b.peak(150, 140, 92, 100, ['#74383a', '#542a30', '#371a24']);
      b.box('#26121c', 136, 48, 30, 8); b.box('#ffb040', 139, 54, 24, 2); b.box('#ff6a28', 137, 56, 28, 2);
      for (const [x, lean, n] of [[146, -0.42, 62], [156, 0.5, 74], [151, 0.06, 44]]) { let px = x; for (let i = 0; i < n; i++) { px += lean + (b.rnd() - 0.5) * 1.6; b.box('#8a2418', px - 1, 57 + i, 4, 1); b.box(i % 9 < 6 ? '#ff7a2c' : '#ffc050', px, 57 + i, 2, 1); } }
      b.windows.push({ x: 140, y: 53, ww: 22, wh: 4 });
      for (let i = 0; i < 150; i++) { const q = b.rnd() * b.rnd() * 1.25, y = 48 - q * 52, w = 7 + q * 26; b.disc(q < 0.12 ? '#e0602c' : q < 0.25 ? '#8e3c2c' : ['#3c1c24', '#4e262a', '#643430'][b.int(0, 2)], 150 + q * 26 + (b.rnd() - 0.5) * w, y, 2 + b.rnd() * (2 + q * 4), 0.75); }
      const k = ['#a86058', '#6e3a40', '#4c2630', '#2e1620', '#84444a', '#5a1c22', '#c8443a'];
      b.tower(214, 70, 14, 134, k, { top: 'needle', rh: 26, slits: [[6, 10], [6, 26]], pane: '#ff7a30' });
      b.tower(262, 64, 15, 134, k, { top: 'needle', rh: 30, slits: [[7, 12], [7, 28]], pane: '#ff7a30' });
      b.tower(226, 78, 38, 134, k, { top: 'spikes', slits: [[8, 12], [18, 12], [28, 12]], pane: '#ff7a30' });
      b.tower(238, 58, 14, 134, k, { top: 'needle', rh: 32, slits: [[6, 8]], pane: '#ff7a30', flag: '#c8302c' });
      b.tower(196, 98, 98, 134, k, { top: 'spikes' }); b.box('#120810', 238, 112, 14, 22); b.box('#ff6a28', 240, 126, 10, 8);
      b.ridge('#2c151e', 128, 4, 0.05, 2, { rough: 1, crest: '#5a2a2c' });
    },
    town(b) {
      const s = { wall: '#5c383a', beam: '#26131a', roof: ['#2c1820', '#46262c', '#7e4240'], kind: 'steep', pane: '#ff8a38', stone: true, chimney: '#2a1820', wood: '#3a1e1e' };
      PLOTS.forEach(([x, w], i) => b.house({ ...s, kind: i % 3 === 1 ? 'flat' : 'steep' }, x, 106 - (i % 3) * 5, w, 20 + (i % 2) * 6, STREET, { smoke: 0.2 + (i % 2) * 0.5, door: 0.42 }));
      for (const x of [-138, 72, 214, 262, 398, 470]) { for (let i = 0; i < 4; i++) { const h = 10 + b.int(0, 16); for (let j = 0; j < h; j++) b.box(j > h - 3 ? '#6a3a3c' : '#2a141d', x - 6 + i * 4, STREET - j, 4 - j / h * 3, 1); } }
      street(b, ['#2c181e', '#4a2628', '#3d2226', '#1c0f16']);
      for (let x = b.left; x < b.right; x += 1) if (Math.sin(x / 19) + Math.sin(x / 7.3) > 0.9) { b.box('#ff7a2c', x, 146 + Math.sin(x / 5) * 1.5, 1, 1); b.box('#8a2418', x, 147 + Math.sin(x / 5) * 1.5, 1, 1); }
    },
  },
  // ---------------------------------------------------------------- blue: a castle in a lake
  blue: {
    clouds: ['#142848', '#20395e', '#325478', '#54789a'],
    name: 'Lakemere', arena: 'The Mirror Lists', land: 'Lake', air: 'fireflies', wall: 0xb4c4f0,
    ground: ['#7fc0b0', '#4a5268', '#252c44'], rail: ['#4a4a60', '#2a2c42', '#5f6480'], moon: ['#e4ecf8', '#b0c0dc'],
    sky(b) { b.bands(['#070d24', '#0c1734', '#132448', '#1d355c', '#2b4b72', '#3f6388', '#587c9c', '#7494ac']); b.stars(60, 80, '#dce8ff', '#4f6a94'); },
    far(b) {
      b.peak(40, 112, 46, 70, ['#40587c', '#354a6e', '#2a3c60'], 0.25); b.peak(120, 112, 38, 60, ['#3b5276', '#32466a', '#28395c'], 0.15); b.peak(330, 112, 52, 84, ['#40587c', '#354a6e', '#2a3c60'], 0.25); b.peak(-50, 112, 40, 60, ['#3b5276', '#32466a', '#28395c']);
      b.ridge('#24344f', 107, 2, 0.05, 1); b.water(111, 154, ['#20385c', '#3f6490', '#a4c4e0'], 330);
      for (let i = 0; i < 26; i++) b.box(i % 3 ? '#7fa4c8' : '#dcecf8', 62 - b.rnd() * 9, 112 + i, 5 + b.rnd() * 13, 1); // the moon on it
      const k = ['#93a6c8', '#6f84aa', '#526690', '#3a4a70', '#8296ba', '#23407c', '#4a74c0'];
      b.mound('#2c3a54', 236, 122, 58, 0.14); b.mound('#3e5064', 230, 120, 46, 0.12);
      b.tower(196, 86, 12, 118, k, { top: 'cone', rh: 17, slits: [[5, 8]], pane: '#ffd890' }); b.tower(266, 84, 12, 118, k, { top: 'cone', rh: 17, slits: [[5, 8]], pane: '#ffd890' });
      b.tower(212, 74, 50, 118, k, { slits: [[8, 12], [20, 12], [32, 12], [42, 12], [14, 26], [34, 26]], pane: '#ffd890' });
      b.tower(208, 62, 12, 118, k, { top: 'cone', rh: 20, slits: [[5, 8]], pane: '#ffd890' }); b.tower(252, 58, 12, 118, k, { top: 'cone', rh: 22, slits: [[5, 8]], pane: '#ffd890', flag: '#4a7af0' });
      b.tower(228, 50, 16, 118, k, { top: 'cone', rh: 27, slits: [[7, 9], [7, 20]], pane: '#ffd890', flag: '#4a7af0' });
      for (let y = 0; y < 26; y++) for (const [x, w] of [[198, 8], [214, 46], [268, 8]]) if ((y * 5) % 7 < 4) b.box(y % 3 ? '#2f4c78' : '#4f719c', x + Math.sin(y) * 2, 122 + y, w, 1); // and the castle
      for (let i = 0; i < 9; i++) b.box('#4a5878', 262 + i * 14, 117, 10, 2), b.box('#33415f', 268 + i * 14, 119, 3, 5);
    },
    town(b) {
      const s = { wall: '#4c5876', beam: '#1d2338', roof: ['#1c2c52', '#2b4376', '#4a6cac'], kind: 'steep', pane: '#ffcf80', timbers: 11, chimney: '#3a4258', wood: '#3f3a4a' };
      PLOTS.forEach(([x, w], i) => b.house({ ...s, kind: i % 3 === 2 ? 'gable' : 'steep' }, x, 101 - (i % 2) * 6, w, 22 + (i % 3) * 3, STREET + 4, { stilts: 10, smoke: i % 2 ? 0.7 : 0, door: 0.42 }));
      for (const x of GAPS) for (let i = 0; i < 9; i++) { const h = 7 + b.int(0, 12), q = x - 8 + i * 2 + b.int(0, 1); b.box(i % 2 ? '#2f4a4e' : '#46686a', q, STREET + 3 - h, 1, h); if (i % 3 === 0) b.box('#6a4a3c', q, STREET + 1 - h, 1, 3); }
      const boat = (x, c) => { b.box('#2a2234', x, 134, 24, 2); b.box(c, x + 1, 132, 22, 2); b.box('#2a2234', x + 3, 136, 18, 1); b.box('#5a4a50', x + 11, 116, 1, 16); b.box('#8a94ac', x + 12, 118, 7, 10); };
      boat(200, '#5a6fa0'); boat(-96, '#6a5a5a'); boat(452, '#5a6fa0');
      b.box('#1f3352', b.left, STREET, b.width, 5); for (let i = 0; i < 90; i++) b.box('#4d729a', b.left + b.rnd() * b.width, STREET + b.rnd() * 5, 5, 1);
      b.box('#4a4458', b.left, 141, b.width, 13); b.box('#6e6880', b.left, 141, b.width, 1); // a boardwalk
      for (let x = b.left; x < b.right; x += 7) b.box('#322e44', x, 142, 1, 12);
    },
  },
  // ---------------------------------------------------------------- green: under the great trees
  green: {
    clouds: ['#0f2a22', '#183a2e', '#28503c', '#40704e'],
    name: 'Elderwood', arena: 'The Root Ring', land: 'Forest', air: 'fireflies', dusk: [0.76, 0.78, 0.74], wall: 0xa8c8a0,
    ground: ['#7fe070', '#4e4a2c', '#262818'], rail: ['#4a4030', '#2a261e', '#5e6a3a'], moon: ['#e6f0c8', '#b8cc98'],
    sky(b) { b.bands(['#06120f', '#0a1c18', '#102a22', '#183a2c', '#234c36', '#336042', '#48764e', '#5f8c5a']); b.stars(34, 60, '#e0f4d0', '#4a705c'); },
    far(b) {
      b.ridge('#2b5540', 98, 5, 0.06, 0, { rough: 3 }); b.ridge('#22463a', 106, 5, 0.045, 2, { rough: 3 });
      for (let x = b.left; x < b.right; x += 21) { const w = 5 + b.int(0, 4), q = x + b.int(0, 10); b.box('#1b382f', q, 40, w, 100); b.box('#2a5040', q, 40, 1, 100); }
      for (let x = b.left - 6; x < b.right; x += 15) b.blob(['#1a3a2c', '#255040', '#37694a'], x, 38 + Math.sin(x / 23) * 8, 14 + b.int(0, 5), 0.7);
      // the hall that is one tree
      for (let y = 52; y < 140; y++) { const flare = 13 + ((y - 52) / 88) ** 3 * 34 + (y < 62 ? (62 - y) * 0.9 : 0); b.box('#4c3c30', 238 - flare, y, flare * 2, 1); b.box('#6e5840', 238 - flare, y, flare * 0.42, 1); b.box('#2e2624', 238 + flare * 0.45, y, flare * 0.55, 1); if (y % 3 === 0) b.box('#382c28', 238 - flare * 0.4 + Math.sin(y) * 4, y, 2, 5); }
      for (const [x, y, r] of [[196, 44, 22], [282, 42, 24], [214, 26, 22], [262, 24, 23], [238, 16, 24], [238, 40, 22]]) b.blob(['#1d4a30', '#2f6a3c', '#4f8c4a'], x, y, r, 0.72);
      const p = { color: '#ffd070', frame: '#241c1c' };
      for (const [x, y] of [[230, 72], [241, 70], [234, 88], [246, 90], [228, 104], [238, 106], [250, 108]]) b.pane(x, y, 4, 5, p);
      b.box('#241c1c', 232, 120, 13, 20); b.box('#8a5a30', 234, 122, 9, 18); b.mound('#241c1c', 238, 121, 6);
      for (const [x, y, w] of [[206, 82, 64], [214, 98, 50]]) { b.box('#7a6040', x, y, w, 2); b.box('#33291f', x, y + 2, w, 1); for (let i = 0; i <= w; i += 6) b.box('#7a6040', x + i, y - 4, 1, 4); b.box('#5a4834', x, y - 4, w, 1); }
      b.tower(200, 74, 11, 82, ['#7a6448', '#5e4c3a', '#4c3c30', '#33291f', '#7a6040', '#2f5a34', '#5a8a48'], { top: 'cone', rh: 12, slits: [[4, 2]] }); b.tower(264, 74, 11, 82, ['#7a6448', '#5e4c3a', '#4c3c30', '#33291f', '#7a6040', '#2f5a34', '#5a8a48'], { top: 'cone', rh: 12, slits: [[4, 2]] });
      b.ridge('#1c3a2c', 130, 3, 0.07, 4, { rough: 2, crest: '#2f5a3c' });
    },
    town(b) {
      const s = { wall: '#4c4230', beam: '#201c18', roof: ['#24402a', '#34582f', '#5a7e3e'], kind: 'sod', pane: '#ffc860', timbers: 10, chimney: '#3f3a30', round: true, wood: '#5a3c26' };
      PLOTS.forEach(([x, w], i) => {
        if (i % 3 === 1) { // a stump with a door in it
          b.box('#4a3a2c', x + 4, 108, w - 8, 30); b.box('#66523a', x + 4, 108, 5, 30); b.box('#2e2520', x + w - 11, 108, 7, 30); b.mound('#3a6a38', x + w / 2, 109, w * 0.52, 0.55); b.mound('#5a8a46', x + w * 0.4, 107, w * 0.3, 0.5);
          b.pane(x + 9, 116, 5, 5, { color: '#ffc860' }); b.door(x + w / 2 - 2, STREET, { round: true, wood: '#5a3c26' });
        } else b.house(s, x, 113 - (i % 2) * 4, w, 16, STREET, { smoke: 0.72, door: 0.4 });
      });
      for (const [x, t] of [[-138, 80], [-72, 66], [72, 88], [94, 60], [206, 78], [264, 64], [340, 82], [400, 70], [472, 86], [540, 74], [-216, 90]]) b.tree(x, STREET, t, ['#16321f', '#234a2b', '#356238'], '#2a211c', t * 0.24);
      for (const x of [62, 84, 196, 222, 250, 330, 394, -84, -148, 462]) { b.box('#c8b898', x, 133, 2, 4); b.mound('#a8483c', x + 1, 133, 4, 0.8); b.box('#f0d8c0', x - 1, 131); b.box('#f0d8c0', x + 3, 132); }
      street(b, ['#2a3022', '#4a5a34', '#3a4a2c', '#1c2218']);
      for (let i = 0; i < 16; i++) { const x = b.left + b.rnd() * b.width; for (let j = 0; j < 18; j++) b.box('#4a3a2c', x + j, 146 - Math.sin(j / 18 * Math.PI) * 3, 1, 2); }
    },
  },
  // ---------------------------------------------------------------- gold: the desert
  gold: {
    clouds: ['#4a2440', '#743c44', '#a86048', '#dc9858'],
    name: 'Sunreach', arena: 'The Court of Dunes', land: 'Desert', air: 'sand', wall: 0xf0cc90,
    ground: ['#f0cc70', '#8a6838', '#5a4028'], rail: ['#8a6440', '#50382c', '#b08850'], moon: ['#fff0c0', '#e0c080'], dusk: [0.84, 0.76, 0.76],
    sky(b) { b.bands(['#1c1230', '#33193c', '#562742', '#803c42', '#a95a42', '#cb7e46', '#e4a452', '#f2c46c']); b.stars(26, 40, '#fff0d8', '#7a5a70'); },
    far(b) {
      const pyramid = (cx, foot, t) => { for (let i = 0; i < t; i++) { const w = i * 1.15; b.box('#c08850', cx - w, foot - t + i, w * 0.75, 1); b.box('#7a4c3a', cx - w * 0.25, foot - t + i, w * 1.25, 1); if (i % 5 === 4) b.box('#a87444', cx - w, foot - t + i, w * 0.75, 1), b.box('#6a4034', cx - w * 0.25, foot - t + i, w * 1.25, 1); } };
      b.ridge('#b0744a', 108, 5, 0.03, 0.5, { crest: '#d89a5c' }); pyramid(72, 126, 52); pyramid(118, 126, 34); pyramid(-30, 126, 40); pyramid(362, 126, 44);
      const k = ['#f2cc88', '#d8a464', '#b88050', '#8a5840', '#e8c078', '#c08a34', '#ffe08a'], o = { pane: '#7a3a30', size: [2, 4] };
      b.tower(188, 62, 8, 128, k, { top: 'onion', rh: 12, slits: [[3, 8], [3, 22]], ...o }); b.tower(282, 62, 8, 128, k, { top: 'onion', rh: 12, slits: [[3, 8], [3, 22]], ...o });
      b.tower(200, 92, 78, 128, k, { slits: [[6, 12], [14, 12], [60, 12], [68, 12]], ...o });
      b.tower(204, 80, 18, 128, k, { top: 'dome', rh: 12, slits: [[5, 6], [11, 6]], ...o }); b.tower(256, 80, 18, 128, k, { top: 'dome', rh: 12, slits: [[5, 6], [11, 6]], ...o });
      b.tower(222, 72, 34, 128, k, { top: 'onion', rh: 34, slits: [[6, 8], [13, 8], [20, 8], [27, 8]], ...o }); b.box('#5a2c30', 231, 104, 16, 24); b.mound('#5a2c30', 239, 104, 8); b.box('#ffc860', 235, 112, 8, 16); b.windows.push({ x: 235, y: 112, ww: 8, wh: 14 });
      b.ridge('#c48a52', 126, 5, 0.024, 3, { crest: '#eab870' }); b.ridge('#a06c46', 134, 4, 0.036, 1, { crest: '#c8905a' });
    },
    town(b) {
      const s = { wall: '#b08658', beam: '#5a3a34', roof: ['#6a4838', '#a07848', '#d8ac6c'], pane: '#ffd070', wood: '#6a4030', chimney: '#8a6444' };
      PLOTS.forEach(([x, w], i) => {
        b.house({ ...s, wall: ['#b08658', '#a07a54', '#ba9464'][i % 3], kind: i % 3 === 1 ? 'dome' : 'flat' }, x, 104 - (i % 2) * 9, w, 10, STREET, { floors: i % 2 ? 2 : 1, door: 0.45 });
        const c = ['#a8483c', '#c89838', '#5a6a78'][i % 3]; for (let j = 0; j < 14; j++) b.box(j % 4 < 2 ? c : '#d8c098', x + w * 0.45 - 4 + j, 119 + (j % 4 < 2 ? 0 : 0), 1, 5);
      });
      for (const [x, t, l] of [[-140, 44, 6], [-70, 34, -5], [72, 46, 6], [92, 32, -4], [200, 40, 6], [262, 48, -7], [340, 36, 5], [400, 46, -6], [472, 40, 6], [540, 44, -5]]) b.palm(x, STREET, t, ['#4a5a34', '#768848'], l);
      for (const x of [64, 192, 270, 336, 466, -150, -80]) { b.disc('#8a4c34', x, 133, 4, 1); b.box('#b0684a', x - 2, 131, 1, 4); b.box('#8a4c34', x - 2, 127, 5, 2); }
      street(b, ['#a07c50', '#c8a068', '#b48e5c', '#886644']);
    },
  },
  // ---------------------------------------------------------------- violet: the capital
  violet: {
    clouds: ['#2a1648', '#40245e', '#5c387c', '#84589c'],
    name: 'Highcrown', arena: 'Banner Square', land: 'Capital City', air: 'motes', wall: 0xc8b8e8,
    ground: ['#9a86c0', '#5c5470', '#363048'], rail: ['#6a5c84', '#3c3450', '#8a7aa8'], moon: ['#f4e8ff', '#ccb4e4'],
    sky(b) { b.bands(['#100a26', '#1c1038', '#2c184c', '#412460', '#5a3474', '#784884', '#986090', '#b87c98']); b.stars(54, 70, '#f0e4ff', '#6c569a'); },
    far(b) {
      const back = ['#5a4a78', '#4a3c68', '#40345c', '#342a4e', '#5a4a78', '#3a2c5a', '#6a4c94'];
      for (let x = b.left, i = 0; x < b.right; i++) { const w = 9 + b.int(0, 8), y = 74 + b.int(0, 26); b.tower(x, y, w, 140, back, { top: ['cone', 'needle', 'flat', 'cone'][i % 4], rh: 12 + b.int(0, 14), slits: b.rnd() < 0.6 ? [[w / 2 - 1, 8], [w / 2 - 1, 18]] : [[w / 2 - 1, 12]], pane: '#e8b878' }); x += w + b.int(0, 3); }
      const k = ['#d8ccea', '#b0a0cc', '#8c7cae', '#655888', '#c4b4dc', '#5a2f96', '#9a60dc'], g = { pane: '#ffe09a' };
      b.tower(180, 72, 13, 140, k, { top: 'cone', rh: 24, slits: [[5, 10], [5, 24]], ...g }); b.tower(284, 72, 13, 140, k, { top: 'cone', rh: 24, slits: [[5, 10], [5, 24]], ...g });
      b.tower(194, 84, 90, 140, k, { slits: [[8, 10], [18, 10], [72, 10], [82, 10]], ...g });
      b.tower(204, 58, 14, 140, k, { top: 'cone', rh: 26, slits: [[6, 9], [6, 20]], flag: '#a868ff', ...g }); b.tower(260, 58, 14, 140, k, { top: 'cone', rh: 26, slits: [[6, 9], [6, 20]], flag: '#a868ff', ...g });
      b.tower(222, 52, 34, 140, k, { slits: [[6, 26], [14, 26], [22, 26], [29, 26]], ...g }); b.tower(231, 36, 16, 140, k, { top: 'needle', rh: 34, slits: [[7, 6]], flag: '#a868ff', ...g });
      b.disc('#655888', 239, 64, 8); b.disc('#ffd890', 239, 64, 6); b.box('#655888', 238, 58, 2, 13); b.box('#655888', 233, 63, 13, 2); b.windows.push({ x: 234, y: 59, ww: 11, wh: 11 });
      b.box('#3a2c5a', 231, 114, 16, 26); b.mound('#3a2c5a', 239, 114, 8); for (const x of [210, 264]) banner(b, x, 90, 20, '#7a3cc0', '#ffd878');
    },
    town(b) {
      const s = { wall: '#6a5a80', beam: '#2a2040', roof: ['#33205a', '#4c2f82', '#7a52b8'], kind: 'steep', pane: '#ffd080', stone: true, chimney: '#54486a', wood: '#5a3a4a', jut: 1 };
      const wide = [...PLOTS, [74, 26], [-150, 22], [322, 22], [394, 16], [462, 20], [532, 14], [-18, 20]];
      wide.forEach(([x, w], i) => b.house({ ...s, wall: ['#6a5a80', '#7a6a88', '#5c5278'][i % 3], timbers: i % 2 ? 9 : 0, stone: !(i % 2), kind: i % 4 === 2 ? 'gable' : 'steep' }, x, 88 - (i % 3) * 7 + (w < 30 ? 6 : 0), w, 20 + (i % 3) * 4, STREET, { floors: 2, smoke: i % 2 ? 0.7 : 0, door: w < 24 ? 0 : 0.42, panes: w < 24 ? [0.3] : [0.12, 0.72] }));
      for (const x of [-100, 26, 160, 306, 372, 432, 506]) banner(b, x, 100, 13, '#7a3cc0', '#ffd878');
      // the square opens in the middle, round a fountain
      b.box('#7a6c94', 206, 130, 44, 7); b.box('#9a8cb4', 206, 130, 44, 1); b.box('#8a7ca4', 226, 114, 4, 16); b.box('#9a8cb4', 220, 120, 16, 2); b.box('#7a6c94', 224, 111, 8, 3);
      for (const [x, y, h] of [[222, 122, 8], [233, 122, 8], [225, 106, 5], [229, 106, 5]]) b.dust('#c8d4f4', x, y, 2, h, 0.7);
      street(b, ['#4a4060', '#7a6c94', '#5c5074', '#362e4c'], 120); for (let y = 140, r = 0; y < 154; y += 4, r++) for (let x = b.left + (r % 2) * 5; x < b.right; x += 10) { b.box('#3a3250', x, y, 9, 1); b.box('#3a3250', x, y, 1, 4); }
    },
  },
  // ---------------------------------------------------------------- black: the haunted moor
  black: {
    clouds: ['#12181e', '#1c252c', '#2c393e', '#465858'],
    name: 'Gravenmoor', arena: 'The Hollow Churchyard', land: 'Haunted Moor', air: 'wisps', wall: 0x9a9aac,
    ground: ['#5e7064', '#34343c', '#1b1b22'], rail: ['#2c2c36', '#18181f', '#4a4a56'], warm: [110, 255, 160], flame: [0x4ae08a, 0xd8ffe0], moon: ['#f2f0d8', '#c8c8a8'], dusk: [0.8, 0.86, 0.9],
    sky(b) { b.bands(['#05060a', '#0a0c12', '#10141c', '#182028', '#222e36', '#2f3f44', '#3f5252', '#506660']); b.stars(24, 50, '#c8d4d0', '#46565a'); },
    far(b) {
      b.ridge('#26323a', 106, 6, 0.04, 1); b.ridge('#1e282f', 116, 5, 0.06, 3);
      const k = ['#96a2a8', '#6c7880', '#525e68', '#363e4a', '#7c8890', '#2c323e', '#5e6a76'], g = { pane: '#8affb0' };
      // an abbey, what is left of it
      b.tower(198, 62, 16, 138, k, { top: 'needle', rh: 34, slits: [[7, 10], [7, 26]], ...g }); b.tower(266, 78, 16, 138, k, { top: 'none', slits: [[7, 14]], ...g });
      for (let i = 0; i < 16; i++) b.box(i % 2 ? '#525c66' : '#3e4650', 266 + i, 78 - ((i * 7) % 11), 1, 12);
      b.tower(214, 86, 52, 138, k, { top: 'none' }); for (let i = 0; i < 26; i++) b.box('#3e4650', 214 + i, 86 - i, 52 - i * 2, 1), b.box('#76808a', 214 + i, 86 - i);
      b.c.clearRect(249, 60, 20, 26); for (let i = 0; i < 17; i++) b.box('#525e68', 249 + i, 77 + ((i * 5) % 9), 1, 10); b.disc('#282e38', 240, 88, 9); b.disc('#8affb0', 240, 88, 7); for (const a of [0, 1, 2, 3]) b.box('#282e38', 233 + a * 0, 88, 15, 1), b.box('#282e38', 240, 81, 1, 15); b.windows.push({ x: 234, y: 82, ww: 13, wh: 13 });
      for (const x of [221, 253]) { b.box('#141820', x, 106, 8, 18); b.mound('#141820', x + 4, 106, 4, 1.4); } b.box('#141820', 233, 112, 14, 26); b.mound('#141820', 240, 112, 7, 1.2);
      for (let i = 0; i < 24; i++) { b.box('#525c66', 282 + i, 100 + Math.max(0, 14 - Math.abs(i - 12)) * -1 + 14, 2, 3); } b.box('#525c66', 282, 112, 3, 26); b.box('#525c66', 303, 116, 3, 22);
      for (const [x, t] of [[20, 60], [96, 74], [140, 52], [330, 64], [376, 70], [-50, 66]]) b.snag(x, 132, t, '#161c22');
      b.ridge('#182026', 130, 3, 0.05, 5, { crest: '#2c383c' });
    },
    town(b) {
      const s = { wall: '#4c4e5a', beam: '#191922', roof: ['#1a1b24', '#2c2e3a', '#50545f'], kind: 'steep', pane: '#8ae8a0', timbers: 8, chimney: '#2a2a34', wood: '#2a2226' };
      PLOTS.forEach(([x, w], i) => {
        if (i % 3 === 0) return b.house(s, x + 6, 100 - (i % 2) * 6, w - 12, 30, STREET, { smoke: 0.65, door: 0.4 });
        if (i % 3 === 1) { b.box('#4a4c58', x + 4, 116, 28, 21); b.box('#646876', x + 4, 116, 2, 21); b.box('#30323c', x + 27, 116, 5, 21); for (let j = 0; j < 9; j++) b.box('#565a66', x + 2 + j * 1.8, 115 - j, 32 - j * 3.6, 1); b.box('#101018', x + 13, 122, 10, 15); b.box('#5ab07a', x + 15, 128, 6, 9); b.windows.push({ x: x + 15, y: 128, ww: 6, wh: 8 }); b.box('#646876', x + 17, 100, 2, 8); b.box('#646876', x + 15, 102, 6, 2); }
      });
      for (let i = 0; i < 60; i++) { const x = b.left + b.rnd() * b.width, h = 6 + b.int(0, 6), y = 137 + b.int(-1, 2); if ([...Array(4)].some((_, q) => Math.abs(x - [30, 160, 305, 420][q]) < 18)) continue; if (i % 3) { b.box('#565a66', x, y - h, 6, h); b.box('#747a86', x, y - h, 1, h); b.box('#565a66', x + 1, y - h - 1, 4, 1); b.box('#33353f', x + 2, y - h + 2, 3, 1); } else { b.box('#565a66', x + 2, y - h - 3, 2, h + 3); b.box('#565a66', x, y - h, 6, 2); } }
      for (const [x, t] of [[-138, 62], [-68, 54], [78, 74], [204, 66], [268, 50], [342, 70], [398, 58], [474, 76]]) b.snag(x, STREET, t, '#101016');
      street(b, ['#26282e', '#3f4646', '#30363a', '#191b20']);
      for (let i = 0; i < 40; i++) b.box('#46584e', b.left + b.rnd() * b.width, 137, 3, 1);
    },
  },
  // ---------------------------------------------------------------- silver: the snowy tundra
  silver: {
    clouds: ['#122844', '#1e3a58', '#345874', '#5c8498'],
    name: 'Frostmark', arena: 'The Frozen Field', land: 'Snowy Tundra', air: 'flurry', wall: 0xc8dcff, winter: true,
    ground: ['#eef4ff', '#8494b8', '#5a688e'], rail: ['#5a6088', '#383e5c', '#b8c4e0'], moon: ['#f4fbff', '#c4d8ec'],
    sky(b) {
      b.bands(['#040a1e', '#07122c', '#0c1c3c', '#132a4e', '#1e3c60', '#305474', '#4a7088', '#6c8e9e']); b.stars(70, 80, '#e8f4ff', '#48608c');
      for (let x = b.left; x < b.right; x++) for (const [y0, amp, c, len, ph] of [[34, 9, '#4ae0a8', 26, 0], [22, 7, '#5ab4e8', 20, 2], [44, 8, '#9a7ae0', 18, 4]]) { const y = y0 + Math.sin(x / 27 + ph) * amp + Math.sin(x / 11 + ph * 2) * 3, n = len * (0.55 + 0.45 * Math.sin(x / 5.3 + ph)); b.dust(c, x, y, 1, 3, 0.55); b.dust(c, x, y + 3, 1, n * 0.5, 0.3); b.dust(c, x, y + 3 + n * 0.5, 1, n * 0.5, 0.13); }
    },
    far(b) {
      for (const [x, t, w] of [[10, 62, 60], [96, 74, 70], [160, 50, 52], [330, 72, 72], [400, 56, 60], [-60, 66, 60]]) b.peak(x, 134, t, w, ['#a4b4d4', '#8496bc', '#566890'], 0.8, ['#eef4ff', '#a0b0d4']);
      const k = ['#f0f8ff', '#c0d8f0', '#94b4d8', '#6484b0', '#dcecfc', '#7ca8d8', '#e0f4ff'], g = { pane: '#ffd898' };
      b.tower(204, 78, 12, 136, k, { top: 'needle', rh: 28, slits: [[5, 10]], ...g }); b.tower(266, 74, 12, 136, k, { top: 'needle', rh: 30, slits: [[5, 10]], ...g });
      b.tower(216, 84, 50, 136, k, { top: 'spikes', slits: [[10, 14], [24, 14], [38, 14]], ...g }); b.tower(222, 62, 11, 136, k, { top: 'needle', rh: 32, slits: [[4, 10]], ...g }); b.tower(249, 60, 11, 136, k, { top: 'needle', rh: 34, slits: [[4, 10]], ...g });
      b.tower(234, 50, 14, 136, k, { top: 'needle', rh: 42, slits: [[6, 10], [6, 24]], flag: '#dfe8ff', ...g });
      for (const [x, h] of [[194, 24], [199, 34], [280, 32], [286, 22], [291, 14], [189, 14]]) for (let i = 0; i < h; i++) { b.box('#b8d4f0', x - 4 * (i / h), 136 - h + i, 4 * (i / h) + 1, 1); b.box('#6a8cb8', x, 136 - h + i, 4 * (i / h) + 1, 1); }
      b.box('#3a4c74', 235, 114, 12, 22); b.mound('#3a4c74', 241, 114, 6);
      b.ridge('#b4c4e0', 128, 3, 0.04, 2, { crest: '#eef4ff' });
    },
    town(b) {
      const s = { wall: '#54506a', beam: '#26243a', roof: ['#6a70a0', '#a8b0d4', '#eef4ff'], kind: 'snow', pane: '#ffc468', timbers: 7, chimney: '#5a5a74', wood: '#4a3a40' };
      PLOTS.forEach(([x, w], i) => {
        if (i % 3 === 2) { const cx = x + w / 2; b.mound('#8fa4cc', cx, 137, 20, 0.95); b.mound('#d0dcf2', cx - 3, 137, 16, 1.02); for (let y = 0; y < 18; y += 5) for (let q = -18; q < 18; q += 7) if (q * q + y * y * 1.2 < 330) b.box('#90a4cc', cx + q + (y % 2) * 3, 136 - y, 5, 1), b.box('#90a4cc', cx + q + (y % 2) * 3, 136 - y, 1, 5); b.mound('#26243a', cx + 6, 137, 6, 1.3); b.mound('#ffb050', cx + 6, 137, 4, 1.4); b.windows.push({ x: Math.round(cx + 3), y: 131, ww: 6, wh: 6 }); } else b.house(s, x, 113 - (i % 2) * 5, w, 24, STREET, { smoke: 0.7, door: 0.42 });
      });
      for (const [x, t] of [[-142, 46], [-132, 34], [-72, 40], [70, 50], [84, 36], [98, 28], [196, 34], [210, 46], [262, 30], [274, 42], [338, 44], [398, 38], [472, 48], [538, 40]]) b.pine(x, STREET, t, ['#24404a', '#3a5c62'], '#e4ecfc');
      street(b, ['#7484ae', '#c8d6f0', '#8c9cc4', '#62709c']); for (const x of [-170, 60, 230, 380, 500]) { b.dust('#dcecff', x, 143, 40, 4, 0.5); b.box('#88b0dc', x + 4, 144, 32, 2); }
    },
  },
  // ---------------------------------------------------------------- orange: autumn farmland
  orange: {
    clouds: ['#38183a', '#5c2a40', '#8e4640', '#c87448'],
    name: 'Harrowfield', arena: 'The Harvest Green', land: 'Autumn Farmland', air: 'leaves', wall: 0xe8bc98,
    ground: ['#e0a040', '#6a4628', '#3a2418'], rail: ['#6a4632', '#3c2622', '#8a5c3c'], moon: ['#ffd898', '#e0a868'],
    sky(b) { b.bands(['#170f26', '#2a1530', '#451f38', '#662e3a', '#8a433a', '#ae5e3c', '#cc7e42', '#e29e50']); b.stars(34, 50, '#ffe8cc', '#745070'); },
    far(b) {
      b.ridge('#8a4c38', 106, 6, 0.03, 0); 
      for (let x = b.left; x < b.right; x++) { const y = 114 + Math.sin(x * 0.024 + 2) * 6; b.box('#a8703a', x, y, 1, 40); if ((x + Math.floor(y)) % 6 < 2) b.box('#8a5432', x, y, 1, 40); b.box('#d09a4a', x, y); }
      for (let x = b.left; x < b.right; x += 17) b.blob([['#6a2c24', '#94402a', '#c0602e'], ['#7a4420', '#aa6a28', '#d49438'], ['#5a2824', '#7e3428', '#a44c30']][b.int(0, 2)], x + b.int(0, 6), 108 + Math.sin(x * 0.03) * 5, 6 + b.int(0, 4));
      const mill = (x, y, t) => { for (let i = 0; i < t; i++) { const w = 5 + i * 0.12; b.box('#a08468', x - w, y - t + i, w * 0.7, 1); b.box('#7a5e50', x - w * 0.3, y - t + i, w * 1.3, 1); } b.mound('#6a3428', x, y - t, 7, 0.9); for (const [dx, dy] of [[1, 0.35], [-0.35, 1], [-1, -0.35], [0.35, -1]]) for (let i = 2; i < 24; i++) { b.box('#4a302c', x + dx * i, y - t - 1 + dy * i, 1, 1); if (i > 6) b.box('#d8c0a0', x + dx * i - dy * 1.5, y - t - 1 + dy * i + dx * 1.5, 2, 2); } b.pane(x - 1, y - t * 0.55, 2, 3); };
      mill(108, 122, 38); mill(334, 120, 34); mill(-40, 122, 32);
      const k = ['#b88a64', '#946a50', '#785242', '#533a36', '#a87a56', '#7a3020', '#c05830'], g = { pane: '#ffd070' };
      b.mound('#7a5234', 238, 132, 74, 0.26); b.mound('#94683a', 232, 131, 62, 0.25);
      b.tower(202, 84, 13, 124, k, { top: 'cone', rh: 16, slits: [[5, 10]], ...g }); b.tower(262, 84, 13, 124, k, { top: 'cone', rh: 16, slits: [[5, 10]], ...g });
      b.box('#785242', 214, 92, 50, 30); b.slope(210, 92, 58, 22, ['#5a2420', '#8a3a28', '#c05c34'], 'steep'); for (let x = 216; x < 262; x += 8) b.box('#4a302c', x, 92, 2, 30); for (const x of [220, 236, 252]) b.pane(x, 98, 4, 6, g);
      b.tower(231, 66, 14, 124, k, { top: 'cone', rh: 22, slits: [[6, 8]], flag: '#ff8a3c', ...g });
      for (let x = 192; x < 288; x += 5) { b.box('#6a4636', x, 116, 4, 14); b.box('#a87a56', x, 116, 1, 14); b.box('#6a4636', x + 1, 114, 2, 2); } b.box('#33201f', 233, 112, 12, 18);
      b.ridge('#6e4030', 130, 3, 0.05, 4, { crest: '#a0683a' });
    },
    town(b) {
      const s = { wall: '#7a5444', beam: '#33201f', roof: ['#6a4224', '#9a6a34', '#d0984a'], kind: 'straw', pane: '#ffc050', timbers: 12, chimney: '#6a4a42', wood: '#5a3626' };
      PLOTS.forEach(([x, w], i) => {
        if (i % 4 === 0) { b.box('#8a3a2c', x, 104, w, 33); for (let q = 0; q < w; q += 4) b.box('#6e2c26', x + q, 104, 1, 33); b.slope(x - 3, 104, w + 6, 26, ['#33242a', '#4a343a', '#6a4c4c'], 'steep'); const m = x + w / 2; b.box('#d8b898', m - 11, 114, 22, 23); b.box('#6e2c26', m - 9, 116, 18, 21); for (let q = 0; q < 18; q++) { b.box('#d8b898', m - 9 + q, 116 + q * 1.15, 1, 2); b.box('#d8b898', m + 8 - q, 116 + q * 1.15, 1, 2); } b.pane(m - 3, 92, 6, 6); } else b.house({ ...s, kind: i % 4 === 2 ? 'gable' : 'straw' }, x, 108 - (i % 2) * 6, w, 20, STREET, { smoke: 0.7, door: 0.42 });
      });
      const L = [['#7a2e20', '#aa4a26', '#e07a34'], ['#8a5020', '#c0802c', '#f0b448']];
      for (const [x, t] of [[-140, 56], [-70, 48], [76, 58], [208, 44], [264, 54], [340, 50], [400, 58], [474, 48], [540, 56]]) b.tree(x, STREET, t, L[(x + 400) % 3 ? 0 : 1], '#33221f', t * 0.27);
      const bale = (x) => { b.disc('#a87a34', x, 132, 6); b.disc('#d8a850', x - 1, 131, 4); b.disc('#a87a34', x - 1, 131, 2); }, squash = (x) => { b.disc('#a84a1c', x, 134, 4, 0.8); b.disc('#e87a2c', x - 1, 134, 3, 0.8); b.box('#a84a1c', x, 131, 1, 5); b.box('#5a6a34', x, 129, 1, 2); };
      for (const x of [66, 194, 252, 334, 462, -148, -82]) { bale(x); squash(x + 11); squash(x + 18); }
      const scare = (x) => { b.box('#4a302c', x, 112, 2, 25); b.box('#4a302c', x - 8, 118, 18, 2); b.box('#7a4a3c', x - 3, 119, 8, 9); b.disc('#d8a850', x + 1, 113, 3); b.box('#4a302c', x - 4, 109, 11, 1); b.box('#4a302c', x - 1, 106, 5, 3); }; scare(224); scare(-10); scare(520);
      street(b, ['#5a3c2c', '#8a6238', '#74502f', '#432a24']); for (let i = 0; i < 60; i++) b.box(['#e07a34', '#f0b448', '#c04a28'][i % 3], b.left + b.rnd() * b.width, 138 + b.rnd() * 14, 2, 1);
    },
  },
  // ---------------------------------------------------------------- teal: the beach
  teal: {
    clouds: ['#1a3c60', '#2c5a7a', '#4c8294', '#88b4b0'],
    name: 'Tidewatch', arena: 'The Tide Ring', land: 'Beach', air: 'spray', wall: 0xb0e0dc,
    ground: ['#f0dca0', '#a08860', '#70603f'], rail: ['#7a6450', '#4a3c38', '#d8c8a0'], moon: ['#fff4dc', '#e0d0b0'], dusk: [0.72, 0.72, 0.8],
    sky(b) { b.bands(['#0a1230', '#122248', '#1e3a62', '#2f5a7c', '#4a8092', '#74a4a0', '#a8c4a8', '#dcdcb0']); b.stars(44, 56, '#e8fcff', '#4a6e94'); },
    far(b) {
      b.water(104, 154, ['#1f6a7c', '#3f98a0', '#c8f0e4'], 420); b.box('#a8d8d0', b.left, 104, b.width, 1);
      for (let i = 0; i < 28; i++) b.box(i % 3 ? '#8cc8c4' : '#fff4dc', 62 - b.rnd() * 9, 105 + i, 5 + b.rnd() * 14, 1);
      const ship = (x, y, k, sail) => { b.box('#3a2c34', x, y, 26 * k, 4 * k); b.box('#3a2c34', x + 3 * k, y + 4 * k, 20 * k, 1); b.box('#3a2c34', x + 24 * k, y - 2 * k, 4 * k, 3 * k); for (const m of [7, 17]) { b.box('#4a3a3c', x + m * k, y - 20 * k, 1, 20 * k); for (let i = 0; i < 14 * k; i++) b.box(i % 5 ? '#e0d8c0' : sail, x + m * k - 4 * k + Math.sin(i / (14 * k) * 3) * 2, y - 18 * k + i, 9 * k, 1); } };
      ship(112, 108, 1, '#2fb0a4'); ship(28, 104, 0.6, '#d8706a'); ship(352, 107, 0.9, '#2fb0a4');
      for (let i = 0; i < 30; i++) { b.box('#5a6468', 176 - i * 0.2, 110 + i, 126 + i * 0.4, 1); if (i % 4 === 0) for (let x = 178; x < 300; x += 11) b.box('#3f484e', x + (i % 8), 110 + i, 7, 2); } b.box('#7e8c88', 176, 110, 126, 1);
      const k = ['#f0f4e8', '#c8d8cc', '#a0b8b0', '#6e8a8a', '#dce8d8', '#14786f', '#3fd0c0'], g = { pane: '#ffe098' };
      b.tower(206, 86, 58, 111, k, { slits: [[8, 8], [20, 8], [34, 8], [46, 8]], ...g }); b.tower(200, 72, 14, 111, k, { top: 'dome', rh: 11, slits: [[6, 8]], ...g }); b.tower(256, 72, 14, 111, k, { top: 'dome', rh: 11, slits: [[6, 8]], ...g }); b.tower(224, 60, 22, 111, k, { top: 'dome', rh: 17, slits: [[5, 8], [14, 8]], flag: '#2fd6c4', ...g });
      // the light at the end of the rock
      for (let i = 0; i < 52; i++) { const w = 5 + i * 0.07; b.box(Math.floor(i / 9) % 2 ? '#e8e8dc' : '#2a9a92', 288 - w, 60 + i, w * 2, 1); b.box(Math.floor(i / 9) % 2 ? '#a4b0ac' : '#1c6a68', 288 + w * 0.3, 60 + i, w * 0.7, 1); } b.box('#33424a', 281, 58, 15, 2); b.pane(284, 50, 8, 7, { color: '#fff0b0', frame: '#33424a' }); b.mound('#14786f', 288, 49, 6);
      b.ridge('#c8ac78', 134, 2, 0.03, 1, { crest: '#f0f8ec' });
    },
    town(b) {
      const s = { wall: '#8a9a94', beam: '#3a3a40', roof: ['#6a5638', '#9a8250', '#d0b878'], kind: 'straw', pane: '#ffd488', timbers: 6, wood: '#2f7a78' };
      PLOTS.forEach(([x, w], i) => b.house({ ...s, wall: ['#7f9c98', '#a89a84', '#6f949c'][i % 3], kind: i % 3 === 2 ? 'gable' : 'straw' }, x + 2, 104 - (i % 2) * 4, w - 4, 18, STREET, { stilts: 9, door: 0.42 }));
      for (const [x, t, l] of [[-140, 50, 8], [-72, 40, -6], [70, 52, 8], [92, 36, -5], [204, 42, 7], [266, 50, -8], [338, 40, 6], [400, 52, -7], [472, 44, 8], [540, 48, -6]]) b.palm(x, STREET, t, ['#24645a', '#43947a'], l);
      const boat = (x, c) => { for (let i = 0; i < 7; i++) b.box(i < 2 ? '#e8e0c8' : c, x + i, 130 + i, 26 - i * 2, 1); }; boat(212, '#2a8a86'); boat(-104, '#b0564a'); boat(440, '#2a8a86');
      for (const x of [64, 244, 332, 464]) { b.box('#7a5c48', x, 128, 9, 9); b.box('#5a4238', x, 131, 9, 1); b.box('#5a4238', x + 4, 128, 1, 9); }
      street(b, ['#b89c70', '#e8d4a0', '#ccb080', '#9a8058']); for (let i = 0; i < 26; i++) b.box(['#f0a898', '#f8f0e0', '#e88870'][i % 3], b.left + b.rnd() * b.width, 140 + b.rnd() * 10, 2, 1);
    },
  },
  // ---------------------------------------------------------------- pink: blossom on the cliffs
  pink: {
    clouds: ['#4a2c60', '#6e4274', '#a06490', '#dc98b0'],
    name: 'Rosecliff', arena: 'The Petal Terrace', land: 'Cliffs', air: 'petals', wall: 0xf0c4d8,
    ground: ['#f4a8cc', '#7a5a6a', '#4a3448'], rail: ['#a04858', '#5c2838', '#d06a78'], moon: ['#fff0f4', '#f0c4d0'], dusk: [0.74, 0.66, 0.78],
    sky(b) { b.bands(['#1c1236', '#33204e', '#523062', '#784674', '#a26084', '#c88094', '#e4a4a4', '#f4c8b8']); b.stars(40, 50, '#fff0f8', '#7a5a8a'); },
    far(b) {
      b.water(122, 154, ['#7a5a8a', '#a07ea4', '#f8d0d0'], 260); b.box('#d8a4b4', b.left, 122, b.width, 1);
      const cliff = (x, y, w, seed) => { let l = 0, r = 0; for (let j = y; j < 146; j++) { l += (Math.sin(j * 1.3 + seed) > 0.4 ? -0.5 : 0.18); r += (Math.sin(j * 1.1 + seed * 2) > 0.3 ? 0.55 : -0.16); const a = x + l, n = w - l + r; b.box('#d8c0c8', a, j, n * 0.45, 1); b.box('#b094ac', a + n * 0.45, j, n * 0.3, 1); b.box('#7e6488', a + n * 0.75, j, n * 0.25, 1); if (j % 5 === 0) for (let q = 2; q < n - 4; q += 9) b.box('#94789a', a + q + ((j * 3) % 7), j, 4, 1); } for (let i = 0; i < w; i += 5) b.blob(['#7a5a5a', '#8a9a68', '#b0bc80'], x + i, y + 1, 4, 0.6); };
      cliff(-90, 92, 64, 1); cliff(40, 98, 46, 2); cliff(108, 108, 30, 5); cliff(330, 88, 80, 3); cliff(184, 84, 108, 4);
      for (let y = 88; y < 146; y++) { b.box(y % 3 ? '#e8ecf8' : '#ffffff', 278 + Math.sin(y / 7), y, 5, 1); b.box('#c4c4e0', 281 + Math.sin(y / 7), y, 2, 1); } b.dust('#ffffff', 270, 138, 22, 8, 0.5); // a waterfall
      const w = '#f0e4e0', d = '#b89cac', pagoda = (cx, foot, tiers, wide, tall) => { for (let t = 0; t < tiers; t++) { const n = wide * (1 - t * 0.2), y = foot - t * tall; b.box(w, cx - n / 2, y - tall, n * 0.7, tall); b.box(d, cx + n * 0.2, y - tall, n * 0.3, tall); for (let q = -n / 2; q < n / 2; q += 5) b.box('#a04058', cx + q, y - tall, 1, tall); for (let q = 0; q < Math.max(1, Math.round(n / 14)); q++) b.pane(cx - n / 2 + 3 + q * 12, y - tall + 4, 4, 4, { color: '#ffe0a0', frame: '#7a3048' }); for (let i = 0; i < 6; i++) { const e = n / 2 + 5 - i * 1.4; b.box(i < 2 ? '#8a2c4c' : '#c04c74', cx - e, y - tall - i, e * 2, 1); } b.box('#e884a4', cx - n / 2 - 6, y - tall - 2, 2, 2); b.box('#e884a4', cx + n / 2 + 4, y - tall - 2, 2, 2); } b.box('#ffd070', cx, foot - tiers * tall - 13, 1, 8); };
      pagoda(212, 85, 2, 26, 11); pagoda(264, 85, 2, 26, 11); pagoda(238, 85, 4, 40, 12);
      for (const [x, y, r] of [[190, 80, 7], [286, 80, 7], [48, 94, 7], [66, 95, 6], [340, 84, 8], [360, 85, 7], [-60, 88, 8], [-40, 89, 6], [120, 104, 5]]) b.blob(['#a85078', '#dc7ca4', '#f8b0cc'], x, y, r);
    },
    town(b) {
      const s = { wall: '#c8b0b4', beam: '#6a2c40', roof: ['#6a2440', '#a03c60', '#dc6c90'], kind: 'sweep', pane: '#ffe098', timbers: 9, wood: '#8a3a4a' };
      PLOTS.forEach(([x, w], i) => b.house({ ...s, wall: ['#c8b0b4', '#b8a0ac'][i % 2] }, x, 110 - (i % 2) * 3, w, 16, STREET, { door: 0.42 }));
      for (const i of [1, 3, 5, 8]) { const [x, w] = PLOTS[i], up = { ...s }; b.house(up, x + w * 0.2, 88 - (i % 2) * 3, w * 0.6, 13, 96 - (i % 2) * 3, { door: 0, panes: [0.2, 0.6] }); }
      for (const [x, t] of [[-140, 60], [-70, 50], [74, 62], [204, 50], [264, 56], [340, 52], [400, 60], [474, 54], [540, 60]]) b.tree(x, STREET, t, ['#a04c74', '#d87ca4', '#fcbcd4'], '#4a2c38', t * 0.3);
      for (const x of [58, 190, 278, 334, 466, -84]) { b.box('#8a7a88', x, 126, 5, 11); b.box('#8a7a88', x - 2, 124, 9, 2); b.pane(x + 1, 127, 3, 4, { color: '#ffd080', frame: null, bars: false }); b.box('#6a5a6c', x - 1, 121, 7, 3); b.box('#6a5a6c', x + 1, 119, 3, 2); }
      const gate = 230; b.box('#c04050', gate - 16, 106, 3, 31); b.box('#c04050', gate + 14, 106, 3, 31); b.box('#e0606c', gate - 22, 102, 46, 3); b.box('#8a2838', gate - 24, 100, 50, 2); b.box('#c04050', gate - 16, 111, 33, 2);
      street(b, ['#8a6c80', '#d49cb4', '#a07c90', '#6a5068']); for (let i = 0; i < 90; i++) b.box(i % 3 ? '#f8b0cc' : '#fff0f4', b.left + b.rnd() * b.width, 138 + b.rnd() * 14, 2, 1);
    },
  },
  // ---------------------------------------------------------------- rust: iron out of the mountains
  rust: {
    clouds: ['#251a30', '#3c2a40', '#5c4450', '#866a64'],
    name: 'Ironpass', arena: 'The Anvil', land: 'Mountains', air: 'dust', wall: 0xd0a888,
    ground: ['#b87848', '#5a4438', '#2f2524'], rail: ['#6a4a3c', '#3a2a28', '#a06a48'], moon: ['#f8dcb8', '#d4a884'],
    sky(b) { b.bands(['#0f0d1c', '#1b152a', '#2c2036', '#432f42', '#5f434c', '#7e5a54', '#9c745c', '#b88f68']); b.stars(40, 60, '#f0e0d4', '#64587a'); },
    far(b) {
      const c = ['#8c6a5c', '#6e5250', '#4a3840'];
      for (const [x, t, w] of [[20, 84, 74], [100, 100, 84], [-60, 80, 70], [360, 96, 80], [410, 70, 60]]) b.peak(x, 138, t, w, c, 0.3, ['#f0e8e8', '#b8a8b4']);
      b.peak(238, 140, 116, 108, ['#8a6250', '#6c4a44', '#483238'], 0.2, ['#f0e8e8', '#b8a8b4']);
      // a gate cut in the living rock, with its towers
      const k = ['#c89068', '#9c6a50', '#7a5044', '#50343a', '#b07c5a', '#5a2f26', '#a05c3c'], g = { pane: '#ffb858' };
      b.box('#50343a', 206, 82, 66, 56); b.box('#7a5044', 208, 84, 62, 54); for (let y = 88; y < 138; y += 6) b.box('#5e3e3a', 208, y, 62, 1);
      b.tower(196, 72, 15, 138, k, { slits: [[6, 10], [6, 26]], ...g }); b.tower(267, 72, 15, 138, k, { slits: [[6, 10], [6, 26]], ...g }); b.tower(214, 62, 12, 138, k, { slits: [[5, 10]], flag: '#c86a3c', ...g }); b.tower(252, 62, 12, 138, k, { slits: [[5, 10]], flag: '#c86a3c', ...g });
      b.box('#b07c5a', 226, 78, 26, 4); for (const x of [228, 234, 240, 246]) b.pane(x, 86, 3, 5, { color: '#ffb858', frame: '#50343a' });
      b.box('#241820', 226, 104, 26, 34); b.mound('#241820', 239, 104, 13, 0.9); b.box('#ff9a40', 230, 118, 18, 20); b.box('#ffd070', 233, 126, 12, 12); b.windows.push({ x: 230, y: 116, ww: 18, wh: 20 }); for (let x = 228; x < 251; x += 4) b.box('#33242a', x, 104, 1, 34);
      for (const x of [180, 288]) { b.box('#9c6a50', x, 112, 8, 26); b.disc('#9c6a50', x + 4, 108, 5); b.box('#50343a', x + 2, 107, 1, 2); b.box('#50343a', x + 5, 107, 1, 2); b.box('#7a5044', x - 2, 116, 12, 8); } // two old kings in stone
      b.ridge('#43302f', 131, 3, 0.06, 4, { rough: 1, crest: '#7a5644' });
    },
    town(b) {
      const s = { wall: '#6a524c', beam: '#2a1e22', roof: ['#33262a', '#543c3a', '#8a5c48'], kind: 'steep', pane: '#ffb450', stone: true, chimney: '#4a3a3a', wood: '#5a3a2c' };
      PLOTS.forEach(([x, w], i) => b.house({ ...s, kind: i % 3 === 0 ? 'gable' : 'steep' }, x, 110 - (i % 2) * 5, w, 17, STREET, { smoke: i % 2 ? 0.2 : 0.72, door: 0.42 }));
      const head = (x) => { for (let i = 0; i < 46; i++) { b.box('#5a4038', x - 2 - i * 0.24, 91 + i, 2, 1); b.box('#33262a', x + 10 + i * 0.24, 91 + i, 2, 1); } for (const y of [100, 113, 126]) b.box('#5a4038', x - 2 - (y - 91) * 0.24, y, 14 + (y - 91) * 0.48, 2); b.disc('#8a5c48', x + 5, 89, 7); b.disc('#33262a', x + 5, 89, 5); b.box('#8a5c48', x + 5, 83, 1, 13); b.box('#8a5c48', x - 1, 89, 13, 1); b.box('#241a1e', x + 5, 96, 1, 41); }; head(74); head(-144); head(396); head(262);
      const cart = (x) => { b.box('#5a4a4c', x, 128, 15, 6); b.box('#7e6a68', x, 128, 15, 1); for (const q of [2, 6, 10]) b.disc('#a86038', x + q + 1, 127, 2); b.disc('#241a1e', x + 3, 135, 2); b.disc('#241a1e', x + 11, 135, 2); }; cart(206); cart(-88); cart(334); cart(458);
      street(b, ['#4a3634', '#7a5644', '#5c443e', '#33262a']); for (const y of [139, 143]) b.box('#8a7878', b.left, y, b.width, 1); for (let x = b.left; x < b.right; x += 9) b.box('#3a2826', x, 140, 4, 3);
    },
  },
  // ---------------------------------------------------------------- the King, indoors
  king: {
    name: 'The Crown Keep', arena: 'The Throne Room', land: 'Indoors', air: 'motes', wall: 0xe8d0b0, indoors: true,
    ground: null, rail: ['#d8a83c', '#8a2030', '#ffe08a'], moon: null, dusk: [0.74, 0.68, 0.74],
    sky(b) { b.box('#1a1220', b.left, 0, b.width, b.h); for (let y = 2, r = 0; y < 140; y += 9, r++) for (let x = b.left - (r % 2) * 9; x < b.right; x += 18) { b.box(['#2c2030', '#332638', '#281c2c'][(r * 3 + Math.round(x / 18)) & 1 ? 1 : (r % 3)], x, y, 17, 8); b.box('#40304a', x, y, 17, 1); } },
    far(b) {
      const glass = [['#c83848', '#8a2038'], ['#3c6ac8', '#28428a'], ['#e8b040', '#a87028'], ['#48a868', '#2a6a48'], ['#9a5cd0', '#643a94']];
      const window = (cx, w, top, foot, n) => { // stained glass, with a knight's shield in it
        b.box('#4a3848', cx - w / 2 - 3, top + 8, w + 6, foot - top); b.mound('#4a3848', cx, top + 9, w / 2 + 3, 1.5); b.box('#6a5464', cx - w / 2 - 3, foot + 8, w + 6, 2);
        for (let y = top; y < foot + 7; y++) { const k = y < top + 9 ? Math.sqrt(Math.max(0, 1 - ((top + 9 - y) / 13) ** 2)) : 1; for (let x = -w / 2; x < w / 2; x++) if (Math.abs(x) <= (w / 2) * k) { const g = glass[(Math.floor((x + w / 2) / 4) * 3 + Math.floor(y / 7) * 2 + n) % 5]; b.box((x + 40) % 4 === 0 || y % 7 === 0 ? '#1c1424' : g[(x + y) % 5 < 3 ? 0 : 1], cx + x, y, 1, 1); } }
        const [c, d] = glass[n % 5]; b.box('#f0d890', cx - 5, 66, 10, 10); b.box(c, cx - 4, 67, 8, 8); b.box(d, cx, 67, 4, 8); b.box('#f0d890', cx - 3, 76, 6, 2); b.box('#f0d890', cx - 1, 78, 2, 2);
        b.windows.push({ x: cx - w / 2, y: top + 8, ww: w, wh: foot - top - 2 });
      };
      for (let i = -5; i < 8; i++) window(12 + i * 48 + (i > 2 ? 2 : 0), 20, 36, 98, i + 10);
      b.box('#3a2a3c', b.left, 112, b.width, 30); b.box('#7a5a4a', b.left, 112, b.width, 2); b.box('#54404a', b.left, 114, b.width, 1); for (let x = b.left; x < b.right; x += 16) { b.box('#2c1f30', x, 118, 12, 18); b.box('#4c3848', x, 118, 12, 1); }
      for (let i = -5; i < 8; i++) { const x = 34 + i * 48; b.box('#54404c', x, 0, 9, 140); b.box('#7e6470', x, 0, 2, 140); b.box('#382838', x + 6, 0, 3, 140); b.box('#8a7060', x - 2, 24, 13, 3); b.box('#8a7060', x - 2, 108, 13, 3); for (let j = 0; j < 20; j++) { b.box('#54404c', x - j, 24 - j * 1.1, 2, 3); b.box('#54404c', x + 8 + j, 24 - j * 1.1, 2, 3); } }
    },
    town(b) {
      const pillar = (x) => { b.box('#9a8478', x, 0, 16, 137); b.box('#c4ac98', x + 1, 0, 4, 137); b.box('#6a5458', x + 11, 0, 5, 137); for (const q of [6, 9]) b.box('#7e6a66', x + q, 0, 1, 137); b.box('#d8a83c', x - 3, 20, 22, 3); b.box('#8a6428', x - 3, 23, 22, 1); b.box('#b8a090', x - 4, 129, 24, 8); b.box('#d8c4ac', x - 4, 129, 24, 1); banner2(x + 2, 34); };
      const banner2 = (x, y) => { b.box('#d8a83c', x - 2, y, 16, 1); b.box('#8a1c30', x, y + 1, 12, 46); b.box('#b02c40', x, y + 1, 4, 46); for (let i = 0; i < 6; i++) { b.box('#8a1c30', x + i, y + 47, 1, 6 - i); b.box('#8a1c30', x + 11 - i, y + 47, 1, 6 - i); } b.box('#f0c850', x, y + 1, 1, 46); b.box('#f0c850', x + 11, y + 1, 1, 46); for (const [dx, h] of [[3, 3], [5, 5], [8, 3]]) b.box('#f0c850', x + dx, y + 20 - h, 1, h); b.box('#f0c850', x + 3, y + 20, 6, 3); };
      for (const x of [-180, -92, -4, 84, 220, 308, 396, 484]) pillar(x);
      // the throne on its steps, in the middle of it all
      const m = 160; b.box('#54404c', m - 34, 131, 68, 6); b.box('#8a7060', m - 34, 131, 68, 1); b.box('#5e4854', m - 27, 125, 54, 6); b.box('#a08468', m - 27, 125, 54, 1); b.box('#6a525c', m - 20, 119, 40, 6); b.box('#b89878', m - 20, 119, 40, 1);
      b.box('#a02438', m - 9, 119, 18, 18); b.box('#c83c4c', m - 9, 119, 2, 18); b.box('#c83c4c', m - 9, 125, 18, 1); b.box('#c83c4c', m - 9, 131, 18, 1);
      b.box('#6a1828', m - 42, 28, 84, 4); b.box('#d8a83c', m - 42, 27, 84, 2); // a canopy with curtains
      for (const side of [-1, 1]) for (let y = 32; y < 119; y++) { const w = y < 80 ? 20 - (y - 32) * 0.26 : 7.5 + (y - 80) * 0.06, x0 = side < 0 ? m - 42 : m + 42 - w; b.box('#8a1c30', x0, y, w, 1); for (let q = 1; q < w; q += 4) b.box('#b02c40', x0 + q, y, 1, 1); if (Math.abs(y - 80) < 2) b.box('#f0c850', x0, y, w, 1); }
      const gold = ['#fff0a8', '#f0c850', '#c08a30', '#7a4c20'];
      b.box(gold[2], m - 14, 66, 28, 53); b.box(gold[1], m - 14, 66, 4, 53); b.box(gold[0], m - 14, 66, 1, 53); b.box(gold[3], m + 10, 66, 4, 53); b.box('#8a1c30', m - 9, 71, 18, 32); b.box('#b02c40', m - 9, 71, 5, 32); for (let y = 74; y < 102; y += 7) for (let x = m - 6; x < m + 8; x += 6) b.box('#f0c850', x + (y % 2) * 3, y);
      for (const [x, h] of [[-14, 9], [-8, 5], [-2, 12], [4, 5], [10, 9]]) { b.box(gold[1], m + x, 66 - h, 4, h); b.box(gold[0], m + x, 66 - h, 1, h); b.disc(x === -2 ? '#e83c50' : '#4a8af0', m + x + 1.5, 65 - h, 2); }
      b.box(gold[1], m - 19, 96, 7, 4); b.box(gold[1], m + 12, 96, 7, 4); b.box(gold[2], m - 18, 100, 4, 19); b.box(gold[3], m + 14, 100, 4, 19); b.box('#b02c40', m - 12, 103, 24, 5); b.box(gold[2], m - 12, 108, 24, 11);
      const armour = (x) => { b.box('#5a5664', x, 112, 10, 16); b.box('#8a8698', x, 112, 2, 16); b.disc('#7a7688', x + 5, 108, 4); b.box('#1c1824', x + 3, 107, 5, 1); b.box('#5a5664', x + 1, 128, 3, 9); b.box('#5a5664', x + 6, 128, 3, 9); b.box('#4a3830', x + 11, 90, 1, 47); b.box('#b0acc0', x + 10, 84, 3, 7); }; for (const x of [56, 116, 194, 252, -30, -130, 344, 430]) armour(x);
      const lamp = (x, y) => { b.box('#7a5a30', x, 0, 1, y); b.box('#d8a83c', x - 16, y, 33, 2); b.box('#8a6428', x - 10, y + 2, 21, 1); for (let i = -16; i <= 16; i += 8) { b.box('#f0e8d0', x + i, y - 4, 1, 4); b.box('#ffc050', x + i, y - 7, 1, 3); b.windows.push({ x: x + i, y: y - 7, ww: 1, wh: 3 }); } }; lamp(60, 46); lamp(262, 46); lamp(-46, 46); lamp(372, 46);
      b.box('#4a3a44', b.left, STREET, b.width, 17); b.box('#8a7470', b.left, STREET, b.width, 1); for (let x = b.left; x < b.right; x += 12) b.box('#382a36', x, 138, 6, 16);
    },
  },
};

/** What to call a choice from ARENAS. */
export const placeName = (key) => REALMS[key]?.name ?? { village: 'Village', random: 'Random' }[key];
