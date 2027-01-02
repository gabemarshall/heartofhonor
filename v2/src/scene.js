import Phaser from 'phaser';
import { Duel, STAYS, TUNE, aimAngle, arm, crippled, downed, heftAngle, throwVelocity } from './combat.js';
import { Controls } from './input.js';
import { Knight } from './knight.js';
import { Sfx } from './sfx.js';
import { paintHills, paintSky } from './backdrop.js';
import { VIEW as W, View, WORLD } from './view.js';
import { buildWalls, walled } from './walls.js';
import { Ground } from './gore.js';
import { Awe, DREAD, FETCHED, HEARD, HUSH, Mood, Outrage, Patience, ROTTEN, Scorn, cry, pick, plea, rearmed, remark, urge, warcry } from './banter.js';
import { Pain } from './voices.js';
import { Crowd } from './crowd.js';
import { THATCH, Village } from './village.js';
import { CHOICES, Weather, pick as pickWeather } from './weather.js';
import { Marshal } from './marshal.js';
import { Dummy } from './dummy.js';
import { Practice } from './practice.js';
import { WORDS as MASTERS } from './lesson.js';
import { LESSONS } from './drills.js';
import { has, knock } from './secret.js';
import { CartRound } from './cart.js';
import { Meeting } from './meeting.js';
import { Wagon } from './wagon.js';
import { Light } from './light.js';
import { Sky } from './sky.js';
import { REALMS, placeName } from './realms/realms.js';
import { ARENAS, ORDER, pickArena } from './realms/list.js';
import { YARD } from './realms/yard.js';
import { Garden } from './garden.js';
import { ROAD, paintTrack } from './realms/road.js';
import { Journey, LADDER, natural, road } from './story.js';
import { Company, befriend } from './following.js';
import { BACK, FORFEIT, OFFER, STAKE, put } from './wager.js';
import { Gossip } from './gossip.js';
import { Crier, MORE, bearing, calls, lasting, names as callNames } from './crier.js';
import { Brush } from './realms/brush.js';
import { Air } from './realms/air.js';
import { Regalia } from './regalia.js';
import { MOON } from './sky.js';
import { PLACES, RealmMap } from './realms/map.js';
import { KING, LIVERIES, MASTER, wearer, tidy, undress, unpack } from './livery.js';
import { ACTS, REEL, Act } from './demo.js';
import { Attract, INVITES } from './attract.js';
import { LEANS, atLevel, makeBot } from './bots.js';
import { Recorder, canShare, download } from './recorder.js';
import { MenuView } from './menu.js';
import { CREDITS, ORIGIN } from './credits.js';
import { HELP } from './help.js';
import { Lobby } from './online/lobby.js';
import { addTouch } from './online/touch.js';
import { warm } from './warm.js';
import { addCheer } from './online/cheer.js';
import { Chat } from './online/chat.js';
import { LIFT, canFill } from './phone.js';
import { decode, encode } from './online/rollback.js';
import { OFFERED, Replay, Shelf, makeFight } from './saved.js';
import { RULES } from './rules.js';

const GROUND = 150;
const TICK = 1000 / 60;
const NAMES = ['Red', 'Blue'];
// What the crowd keeps in its baskets, and what comes out of each.
const VEG = [
  { rows: ['..o..', '.xxx.', 'xoxxx', 'xxxxx', '.xxx.'], dye: { x: 0xc8402c, o: 0x7fa03a }, pulp: [0xc8402c, 0xe07848, 0x8a2a1c] },   // a tomato
  { rows: ['.xxx.', 'xoxox', 'xxoxx', 'xoxox', '.xxx.'], dye: { x: 0x7f9a4a, o: 0xb4c878 }, pulp: [0x7f9a4a, 0xb4c878, 0x55682f] },   // a cabbage
  { rows: ['...o.', '.xxo.', 'xxxx.', 'xoxx.', '.xx..'], dye: { x: 0x9a7a34, o: 0x5a4420 }, pulp: [0x9a7a34, 0xc8a85a, 0x5a4420] },   // a pear, once
  { rows: ['.xx..', 'xxxx.', 'xxoxx', 'xxxxx', '.xxx.'], dye: { x: 0xe8dcc0, o: 0xf6f0e0 }, pulp: [0xf0c040, 0xe8dcc0, 0xd89a28] },   // an egg
  { rows: ['o....', 'xo...', 'xxx..', '.xxx.', '...xx'], dye: { x: 0xd87830, o: 0x6f9a40 }, pulp: [0xd87830, 0xf0a050, 0x9a5420] },   // a carrot
  { rows: ['..o..', '.ooo.', 'xxxxx', 'xxxxx', '.xxx.'], dye: { x: 0xe0d0d8, o: 0x9a5a8a }, pulp: [0xe0d0d8, 0x9a5a8a, 0xb890a8] },   // a turnip
  { rows: ['.....', 'x.xx.', 'xxxxo', 'x.xx.', '.....'], dye: { x: 0x8aa0b0, o: 0x202830 }, pulp: [0x8aa0b0, 0xc0d0d8, 0x5a7080] },   // a fish
  { rows: ['.....', '.xxx.', 'xoxox', 'xxxxx', '.....'], dye: { x: 0xb07838, o: 0xe0b070 }, pulp: [0xb07838, 0xe0b070, 0x7a5020] },   // a stale loaf
  { rows: ['.xx..', '.xx..', '.xx..', '.xxxx', 'ooooo'], dye: { x: 0x6a4428, o: 0x3a2414 }, pulp: [0x8a6a4a, 0x6a4428, 0x3a2414] },   // somebody's boot
];

// By how far they lean that way: see LEANS in bots.js.
const MANNER = { balanced: ['a steady'], aggressive: ['a bold', 'an aggressive', 'a reckless'], defensive: ['a wary', 'a defensive', 'a stubborn'], patient: ['a careful', 'a patient'] };

/** Files packed into the page by scripts/build_single.js, if this is the single-file version. */
const PACKED = globalThis.HEART_OF_HONOR_FILES;
const file = (name) => PACKED?.[name] ?? name;
const COLORS = [...LIVERIES, wearer(KING), wearer(MASTER)].map((l) => l.tint);

// Who there is to practise on. All but the first are levels in bots.js.
const CHIPS = ['#e6cf9c', '#c89a5e', '#a87c48'];
const ELSEWHERE = { road: ROAD, yard: YARD }; // places nobody can choose: between two realms, and where the old master lives
const SPARRERS = ['Straw Dummy', 'Easy', 'Medium', 'Hard'];
const HERALD = 2600; // ms a challenger is announced for
// What to say each has to play with, by its number in seats.js.
const HOLDS = { 0: ['W A S D', 'C thrust  V dodge'], 1: ['Arrow keys', 'M thrust  N dodge'], 2: ['Gamepad', 'A thrust  B dodge'], 3: ['Gamepad', 'A thrust  B dodge'], touch: ['Touch', ''] };

const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
// On a spear's point: a star as a thrust begins, fading to a cross; later a fleck as its height locks.
const GLEAM = [
  ['...#...', '...#...', '..###..', '#######', '..###..', '...#...', '...#...'],
  ['..#..', '..#..', '#####', '..#..', '..#..'],
];
const COIN = ['..###..', '.#####.', '#######', '#######', '#######', '.#####.', '..###..'];
const GLINT = ['.#.', '###', '.#.'];

const TRUMPETS = 8 * 20 * 60 / 230; // seconds into `decider` that its tune comes in. Half of these rounds are over in 8, and it takes 42 to build up to it
const PICKUP = 5 * 60 / 230; // ...and the bar before that, to lead into it

/** "Red beat Blue, 3 to 2" */
const told = ({ names, who, wins }) => { const n = names ?? NAMES; return `${n[who]} beat ${n[1 - who]}, ${wins[who]} to ${wins[1 - who]}`; };

export class DuelScene extends Phaser.Scene {
  constructor() { super('duel'); }

  preload() {
    this.load.setPath('assets/');
    for (const key of ['red', 'blue']) {
      this.load.spritesheet(key, file(`${key}.png`), { frameWidth: 32, frameHeight: 32 });
      this.load.image(`${key}_moves`, file(`${key}_moves.png`)); // packed: src/sheets.js
    }
    this.load.image('red_moves_bare', file('red_moves_bare.png')); // dyed for whoever is fighting: src/livery.js
    this.load.image('heads', file('heads.png'));
    this.load.image('stains', file('stains.png'));
    this.load.json('moves', file('moves.json'));
    this.load.spritesheet('ground', file('ground.png'), { frameWidth: 32, frameHeight: 32 });
    this.load.image('spear', file('spear.png'));
    this.load.bitmapFont('font', file('font.png'), file('font.xml'));
    this.loadSounds('battle', 'death', 'hit');
  }

  /** A name may have a folder before it, which is no part of what it is called afterwards. */
  loadSounds(...names) { for (const name of names) this.load.audio(name.split('/').pop(), PACKED ? file(`${name}.mp3`) : [`${name}.ogg`, `${name}.mp3`]); }

  /** The voices of whoever is about to fight, and nobody else's. They are here long before anybody is hurt. */
  loadVoices(fighting) {
    const missing = this.pain.wear(fighting.map((i) => wearer(i).key)).filter((key) => !this.cache.audio.exists(key));
    if (!missing.length) return;
    this.loadSounds(...missing.map((key) => `voices/${key}`));
    this.load.start();
  }

  create() {
    this.stamp('px', ['#']);
    this.stamp('heart', HEART);
    this.stamp('glint', GLINT);
    this.stamp('stalk', ['###']);
    this.stamp('coin', COIN);
    GLEAM.forEach((rows, i) => this.stamp(`gleam_${i}`, rows));
    unpack(this);

    // Back to front. Each plane slides past at its own pace: sky, hills and keep, the village, then the field.
    this.arena = 'village'; // which of ARENAS the scenery is of
    this.realm = null;      // and what is particular to it, if it is somebody's realm
    this.view = new View(this);
    this.buildScenery();
    this.dim = this.add.rectangle(0, 0, W, GROUND, 0x0d0b1e, 0.6).setOrigin(0).setScrollFactor(0); // so words read over the houses
    this.marshal = new Marshal(this, GROUND);
    { // a practice stick, as long and as thin as a spear, darker where it is held
      const tex = this.textures.createCanvas('stick', 57, 3), c = tex.getContext();
      [['#a87c48', 0, 1, 57, 1], ['#8a5f34', 14, 1, 7, 1], ['#e6cf9c', 53, 1, 4, 1]].forEach(([dye, ...box]) => { c.fillStyle = dye; c.fillRect(...box); });
      tex.refresh();
    }
    this.dummy = new Dummy(this, GROUND);
    this.knights = [new Knight(this, 0, GROUND), new Knight(this, 1, GROUND)];
    this.loose = [0, 1].map((i) => this.add.image(0, 0, 'spear').setFlipX(i === 1).setVisible(false)); // thrown spears
    this.turf = [];
    for (let x = Math.floor(WORLD.left / 32) * 32; x < WORLD.right; x += 32) this.turf.push([this.add.image(x, GROUND, 'ground', 2).setOrigin(0), 2], [this.add.image(x, GROUND - 31, 'ground', 1).setOrigin(0), 1]);

    this.ground = new Ground(this, WORLD.left, WORLD.right - WORLD.left, GROUND);
    // Over everything that stands in the world; sparks, words and the HUD come after.
    this.weather = new Weather(this, GROUND, { town: this.view.planes.town, fighters: this.dim, blood: this.ground.img }, THATCH.map((c) => parseInt(c.slice(1), 16)), this.knights);
    this.light = new Light(this, W, 180, GROUND, this.lamps, this.view.planes.town);
    this.weather.under.light = this.light.above; // the dusk falls on the weather too
    this.regalia = this.knights.map((k, i) => new Regalia(this, k, i));

    this.blood = this.add.particles(0, 0, 'px', {
      speed: { min: 20, max: 110 }, angle: { min: 200, max: 340 }, gravityY: 260, lifespan: 900,
      scale: { start: 2, end: 1 }, tint: [0xff2a2a, 0xb81c1c, 0x7d1010], emitting: false,
    });
    this.dummy.addStraw(this);
    this.sparks = this.add.particles(0, 0, 'px', {
      speed: { min: 30, max: 130 }, lifespan: 260, tint: [0xffffff, 0xffe9a0, 0xffb050], emitting: false,
    });
    this.drips = this.add.particles(0, 0, 'px', {
      speedX: { min: -8, max: 8 }, speedY: { min: 0, max: 15 }, gravityY: 260, lifespan: 300, tint: 0xc41f1f, emitting: false,
    });
    this.spurt = this.add.particles(0, 0, 'px', {
      speedX: { min: -28, max: 28 }, speedY: { min: -95, max: -45 }, gravityY: 280, lifespan: 700, tint: [0xff2a2a, 0xc41f1f, 0x7d1010], emitting: false,
    });
    this.chips = this.add.particles(0, 0, 'stalk', { // off a practice stick
      speed: { min: 35, max: 110 }, angle: { min: 200, max: 340 }, gravityY: 260, lifespan: { min: 380, max: 700 }, rotate: { start: 0, end: 540 },
      scaleX: { min: 0.4, max: 1 }, tint: CHIPS.map((c) => parseInt(c.slice(1), 16)), emitting: false,
    });
    this.dust = this.add.particles(0, 0, 'px', {
      speed: { min: 8, max: 30 }, angle: { min: 200, max: 340 }, lifespan: 380, tint: [0xb79a7a, 0x8a6a50], emitting: false,
    });

    VEG.forEach(({ rows, dye }, i) => {
      const tex = this.textures.createCanvas(`veg_${i}`, 5, 5);
      rows.forEach((row, y) => [...row].forEach((c, x) => {
        if (c === '.') return;
        tex.context.fillStyle = `#${dye[c].toString(16).padStart(6, '0')}`;
        tex.context.fillRect(x, y, 1, 1);
      }));
      tex.refresh();
    });
    this.landings = Array.from({ length: 24 }, () => this.add.rectangle(0, GROUND + 1, 4, 1, 0x000000).setVisible(false)); // where each will land
    this.veg = this.landings.map(() => this.add.image(0, 0, 'veg_0').setVisible(false));
    this.pulp = VEG.map(({ pulp }) => this.add.particles(0, 0, 'px', {
      speed: { min: 15, max: 80 }, angle: { min: 190, max: 350 }, gravityY: 280, lifespan: 750,
      scale: { start: 2, end: 1 }, tint: pulp, emitting: false,
    }));

    this.map = new RealmMap(this); // under the words, over everything else
    this.buildHud();
    this.controls = new Controls();
    this.sfx = new Sfx(this.sound);
    this.music = null;
    this.sparrer = 0;      // index into SPARRERS
    this.taught = 0;       // index into LESSONS: what the old master is asked for
    this.spar = null;      // the practice fight that is on, if one is: { style, lean, skill }
    this.wagon = null;     // the cart being smashed, if one is: src/wagon.js
    this.outing = null;    // ...and { from }, the realm it comes after. Or with `master`, who is met on the road as well
    this.visiting = false; // whether they have gone to see the old master in the middle of the story
    this.crier = new Crier((what, line, side) => this.announce(what, line, side));
    this.gossip = new Gossip(this); // the people watching the story, and what they think
    this.rival = null;     // a second player here, who has challenged the first: { from }, the page they were on
    this.muted = false;    // kept here because sound.mute takes a moment to read back what it was set to
    this.forecast = 'none'; // the weather they like, for practice and their rooms online, from CHOICES
    this.venue = 'village'; // and the place, from ARENAS
    this.journey = new Journey();
    this.trial = null;     // the fight of the story that is on, if one is
    this.beaten = null;    // ...and once it is won, whose realm that was, and `end` if it was the King's
    this.fell = null;      // ...or if it is lost and the run with it, how that ended: see Journey
    this.held = null;      // a fight of the story that something else came in the middle of, to go on with: { duel, tape, bot, lines }
    this.bot = null;
    this.fullScreen = true; // whether a phone may take over the whole screen
    this.chatty = true;    // whether to show what others say online
    this.came = knock();   // what the word on the address opened, if there was one
    this.remember();
    this.act = null;       // the demo act being shown
    this.pain = new Pain(import.meta.env.VITE_VOICES.split(' '));
    this.speech = [];      // what people are saying
    this.ghosts = new Set(); // afterimages still fading
    this.talker = new Chat(this);
    this.patience = new Patience();
    this.scorn = new Scorn();
    this.mood = new Mood();
    this.outrage = new Outrage();
    this.hush = 0;         // ticks until someone finds words for a knight brought to one knee
    this.throwers = new Map(); // who in the crowd threw what is in the air, by its id
    this.shelf = new Shelf(RULES);
    this.tape = null;      // every button of the match being played, for saving it
    this.last = null;      // the last match to finish, which can be saved until the next one does
    this.actIndex = 0;
    this.recorder = null;
    this.acc = 0;
    this.slow = 0;
    this.online = null;    // an online fight, which then runs the loop (src/online)
    this.names = [0, 1].map((i) => this.text(W / 2 + (i ? 4 : -4), 23, '', { ox: i ? 0 : 1, color: COLORS[i] }));
    this.coins = [];       // the line for an online fight, as [id, coin, whose, under]
    this.menu = new MenuView(this, W);
    this.attract = new Attract();
    this.toTitle('title');
    this.lobby = new Lobby(this);
    addTouch(this);
    addCheer(this);
    warm(this);
  }

  // ---- places ----

  /** Everything behind the fight: three planes and the walls. Each is remembered with its pictures, so that it can be taken down. */
  buildScenery() {
    const { realm, textures, children } = this, last = this.scenery ?? {};
    let panes, sconces;
    this.scenery = {};
    const put = (name, build) => {
      const had = new Set(textures.getTextureKeys()), before = children.list.length;
      build();
      const made = children.list.slice(before);
      if (last[name]) made.forEach((o, i) => children.moveTo(o, last[name].at + i)); // where the old one was
      this.scenery[name] = { made, pictures: textures.getTextureKeys().filter((k) => !had.has(k)) };
    };
    put('sky', () => this.view.plane('sky', () => { if (realm) this.paintRealmSky(); else paintSky(this, GROUND); this.sky = new Sky(this); }));
    put('far', () => {
      panes = this.view.plane('far', () => {
        if (!realm) return paintHills(this, GROUND);
        const b = new Brush(this, 'hills', 'far', GROUND + 4, 17);
        realm.far(b);
        b.done(this);
        return b.windows;
      });
    });
    put('town', () => this.view.plane('town', () => {
      this.village = new Village(this, GROUND);
      this.crowd = new Crowd(this, GROUND);
      this.village.addRail(this, GROUND);
      this.garden = realm?.lonely ? new Garden(this, GROUND) : null;
      if (realm?.lonely) this.village.cast([]);
    }));
    put('walls', () => { sconces = buildWalls(this, GROUND, realm?.wall).filter(() => !realm?.day).map(({ x, y }) => this.village.addTorch(this, x, y)); });
    const { town, far } = this.view.planes;
    this.lamps = [
      ...this.village.torches.map((t) => (sconces.includes(t) ? t : Object.assign(t, { plane: town }))),
      ...this.village.windows.map((v) => Object.assign(v, { plane: town })),
      ...panes.map((p) => ({ ...p, level: 0.9, far: true, plane: far })),
    ];
  }

  /** Go and fight somewhere else: one of ARENAS, but not random. Or one of ELSEWHERE. */
  setArena(key = 'village') {
    if (key === this.arena || !(Object.hasOwn(REALMS, key) || key === 'village' || Object.hasOwn(ELSEWHERE, key))) return;
    this.arena = key;
    this.realm = ELSEWHERE[key] ?? REALMS[key] ?? null;
    const { children, textures } = this;
    this.speech.forEach((line) => { line.t = 9999; }); // whoever said it is not here
    this.throwers.clear();
    // Down with the old, front to back, so that what is still up stays where it was counted.
    for (const name of ['walls', 'town', 'far', 'sky']) {
      const part = this.scenery[name];
      part.at = children.getIndex(part.made[0]);
      part.made.forEach((o) => o.destroy(true));
      part.pictures.forEach((k) => textures.remove(k));
    }
    this.air?.destroy();
    this.buildScenery();
    this.turf.forEach(([tile, frame]) => tile.setTexture('ground', frame));
    if (textures.exists('turf')) textures.remove('turf');
    if (this.realm) this.paintGround();
    if (this.realm) this.turf.forEach(([tile, frame]) => tile.setTexture('turf', frame));
    const old = this.light.parts, at = children.getIndex(old[0]);
    old.forEach((o) => o.destroy());
    ['dusk', 'warm'].forEach((k) => textures.remove(k));
    this.light = new Light(this, W, 180, GROUND, this.lamps, this.view.planes.town);
    this.light.parts.forEach((o, i) => children.moveTo(o, at + i));
    this.air = this.realm && new Air(this, this.realm.air);
    this.air?.bits.forEach(({ img }) => { if (this.air.k.glow) children.moveTo(img, children.getIndex(this.light.bolt) + 1); else children.moveBelow(img, this.light.above); });
    this.weather.rehang({ town: this.view.planes.town, light: this.light.above });
    this.shown = null; // the picture cuts to it
  }

  paintRealmSky() {
    const { realm } = this, b = new Brush(this, 'backdrop', 'sky', GROUND + 4, 11);
    realm.sky(b);
    if (realm.moon) { const [face, mark] = realm.moon; b.disc(face, MOON.x, MOON.y, MOON.r); b.disc(mark, MOON.x - 4, MOON.y - 4, 3); b.disc(mark, MOON.x + 5, MOON.y + 4, 2); }
    b.done(this);
  }

  /** The turf and what lies under it, in the realm's own colours. Indoors it is marble, with a carpet, and a road is a road. */
  paintGround() {
    const source = this.textures.get('ground').getSourceImage(), canvas = document.createElement('canvas');
    Object.assign(canvas, { width: source.width, height: source.height });
    const c = canvas.getContext('2d', { willReadFrequently: true }), { ground, track } = this.realm;
    c.drawImage(source, 0, 0);
    if (track) {
      c.clearRect(0, 0, canvas.width, canvas.height);
      paintTrack(c, track);
    } else if (ground) {
      const image = c.getImageData(0, 0, canvas.width, canvas.height), d = image.data;
      for (let i = 0; i < d.length; i += 4) {
        if (!d[i + 3]) continue;
        const to = d[i + 1] > 150 ? ground[0] : d[i] > 80 ? ground[1] : ground[2]; // grass, pale earth, dark earth
        for (let k = 0; k < 3; k++) d[i + k] = parseInt(to.slice(1 + k * 2, 3 + k * 2), 16);
      }
      c.putImageData(image, 0, 0);
    } else {
      c.clearRect(0, 0, canvas.width, canvas.height);
      const box = (color, x, y, w, h) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
      box('#d8a83c', 32, 31, 32, 1); // the edge of the carpet, in the frame that goes behind
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const light = ((x >> 4) + (y >> 4)) & 1; box(light ? ((x * 3 + y * 7) % 23 < 2 ? '#a89c9c' : '#c4b8b4') : ((x * 5 + y * 3) % 29 < 2 ? '#54404e' : '#382a36'), 64 + x, y, 1, 1); }
      box('#b02840', 64, 0, 32, 6); box('#d84458', 64, 0, 32, 1); box('#7e1a30', 64, 5, 32, 1); box('#f0c850', 64, 6, 32, 1); for (let x = 2; x < 32; x += 8) { box('#f0c850', 64 + x, 3, 2, 1); box('#f0c850', 65 + x, 2, 1, 3); }
    }
    this.textures.addSpriteSheet('turf', canvas, { frameWidth: 32, frameHeight: 32 });
    return 'turf';
  }

  /** Turns a little character drawing into a white texture. */
  stamp(key, rows) {
    const tex = this.textures.createCanvas(key, rows[0].length, rows.length);
    const c = tex.getContext();
    c.fillStyle = '#ffffff';
    rows.forEach((row, y) => [...row].forEach((ch, x) => ch === '#' && c.fillRect(x, y, 1, 1)));
    tex.refresh();
  }

  text(x, y, str = '', { size = 8, color = 0xffffff, ox = 0.5 } = {}) {
    const t = this.add.bitmapText(x, y, 'font', str, size).setOrigin(ox, 0).setTint(color).setScrollFactor(0); // the words stay put; what they are about may not
    t.setDropShadow?.(size / 8, size / 8, 0x000000, 0.8);
    return t;
  }

  buildHud() {
    this.hud = [0, 1].map((side) => {
      const s = side === 0 ? 1 : -1;
      const edge = side === 0 ? 8 : W - 8;
      const heart = this.add.image(edge + s * 5, 14, 'heart').setTint(0xff3b3b).setScrollFactor(0);
      const bpm = this.text(edge + s * 13, 10, '', { ox: side === 0 ? 0 : 1 });
      const note = this.text(edge, 32, '', { ox: side === 0 ? 0 : 1, color: 0xffb050 });
      const pips = Array.from({ length: TUNE.winsNeeded }, (_, i) => this.add.image(W / 2 + s * -1 * (18 + i * 10), 14, 'heart').setScrollFactor(0));
      return { side, s, edge, heart, bpm, note, pips, phase: 0, trace: new Array(48).fill(0) };
    });
    this.ecg = this.add.graphics().setScrollFactor(0);
    this.meter = this.add.graphics();
    this.tapText = [0, 1].map((i) => this.text(0, 0, ['C', 'M'][i], { color: COLORS[i] }).setScrollFactor(1).setVisible(false));
    this.roundText = this.text(W / 2, 10, '');
    this.big = this.text(W / 2, 48, '', { size: 24 });
    this.sub = this.text(W / 2, 76, '').setCenterAlign();

    this.logo = this.text(W / 2, 14, 'Heart of Honor', { size: 32, color: 0xff5050 });
    this.sheet = this.add.rectangle(0, 0, W, 180, 0x0d0b1e).setOrigin(0).setScrollFactor(0).setVisible(false); // behind the help and the pause menu
    this.heading = this.text(W / 2, 40, 'Paused', { size: 24 });
    this.helpUi = HELP.map(({ lines }) => lines.flatMap((line, i) => {
      const y = 38 + i * 12;
      if (typeof line === 'string') return this.text(W / 2, y, line, { color: 0xe8c9a0 });
      const xs = line.length === 2 ? [80, 170] : [36, 124, 222];
      return line.map((str, k) => this.text(xs[k], y, str, { ox: 0, color: line[0] ? (k ? 0xffffff : 0xe8c9a0) : COLORS[k - 1] }));
    }));
    this.caption = this.text(W / 2, 154, '', { size: 16, color: 0xffe9a0 });
    this.note = this.text(W / 2, 171, '');
    this.bars = [0, 1].map((i) => this.add.rectangle(0, i * 180, W, i && LIFT ? 27 : 17, 0x000000).setOrigin(0, i).setScale(1, 0).setDepth(9).setScrollFactor(0)); // for a scene to be watched, and not played. A phone has less of the floor to begin with
    this.curtain = this.add.rectangle(0, 0, W, 180, 0x000000).setOrigin(0).setAlpha(0).setDepth(10).setScrollFactor(0);
    this.prompt = this.text(W / 2, 155 - LIFT, '');
    // The title asks one thing. Under it is the way to the help, which can be tapped.
    this.invite = this.text(W / 2, 84, '', { size: 16, color: 0xffe9a0 });
    this.hint = this.text(W / 2, 111, '', { color: 0xe8c9a0 });
    this.hintZone = this.add.zone(W / 2, 102, 200, 36).setOrigin(0.5, 0).setScrollFactor(0).setInteractive({ useHandCursor: true });
    this.hintZone.on('pointerdown', () => { if (this.page === 'title' && !this.lobby?.isOpen) { this.sfx.pick(); this.openHelp(); } });
    this.mapText = [0, 1].map(() => this.text(W / 2, 0, '', { color: 0xe8c9a0 }).setVisible(false));
    this.mercy = this.add.image(0, 0, 'heart').setScrollFactor(0).setVisible(false);
    this.runText = this.text(W / 2, 140, '', { color: 0xe8c9a0 }).setVisible(false);
    this.joinText = this.text(W / 2, 170 - LIFT * 0.75, '', { color: 0xe8c9a0 }).setAlpha(0.6);
    this.seatText = [0, 1].map((i) => [0, 1].map((j) => this.text(W / 2 + (i ? 78 : -78), 98 + j * 12)));
    this.keepText = this.text(W / 2, 164 - LIFT, '', { color: 0xe8c9a0 }); // under the prompt for a rematch
    this.shelfText = [0, 1].map((i) => this.text(W / 2, 78 + i * 12, '', { color: 0xe8c9a0 }));
    this.credits = CREDITS.flatMap(({ role, by }, i) => [
      this.text(W / 2, 44 + i * 29, role, { color: 0xe8c9a0 }),
      this.text(W / 2, 53 + i * 29, by, { size: 16 }),
    ]);
    this.credits.push(this.text(W / 2, 132, ORIGIN, { color: 0xe8c9a0 }));
  }

  // ---- screens ----

  /** Out of whatever was going on, to the main menu, or to `page`. `arena`: the scenery to put up behind it. `playing`: the music goes on. */
  toTitle(page = 'main', arena = 'village', playing = false) {
    this.landing = page;
    this.holdFight();
    this.sfx.hushed = false;
    this.speech.forEach((line) => { line.t = 9999; });
    this.marshal.dismiss();
    this.dummy.dismiss();
    this.showLine([]);
    this.trial = this.beaten = this.fell = this.rival = this.spar = this.outing = null;
    this.visiting = false;
    this.leaveCart();
    this.tweens.killTweensOf(this.bars);
    this.bars.forEach((b) => b.setScale(1, 0));
    if (this.textures.exists('cart')) this.textures.remove('cart'); // hardly ever wanted twice
    this.controls.settle();
    this.setArena(arena);
    this.weather.set();
    this.mode = 'title';
    this.act = null;
    this.tape = null;
    this.carrying = playing; // or the menu this passes through would start its own
    if (!playing) {
      this.music?.stop();
      ['crowned', 'decider'].forEach((key) => this.cache.audio.remove(key)); // see startMatch and suspense
    }
    this.dress();
    this.duel = new Duel();
    this.ground.clear();
    this.knights.forEach((k) => { k.reset(); k.celebrate(true); });
    this.duel.fighters[0].x = 84;
    this.duel.fighters[1].x = 236;
    this.show();
    this.carrying = false;
  }

  /** Who is fighting, and who is watching: places in LIVERIES. Names are shown when given. */
  dress(fighting = [0, 1], names = null, watching = []) {
    this.gossip.leave();
    this.crowned = null;   // which side wears a crown who is not the King
    this.worn = fighting;
    this.loadVoices(fighting);
    this.colors = fighting.map((i) => COLORS[i]);
    this.called = names ?? NAMES;
    this.ghosts.forEach((g) => { this.tweens.killTweensOf(g); g.destroy(); }); // they wear what is about to be thrown out
    this.ghosts.clear();
    undress();
    this.knights.forEach((k, i) => { k.wear(fighting[i]); k.spear.setTexture('spear'); });
    this.names.forEach((t, i) => t.setText(names?.[i] ?? '').setTint(this.colors[i]));
    this.tapText.forEach((t, i) => t.setTint(this.colors[i]));
    this.crowd.seat(watching);
    tidy(this);
  }

  /** The next fight of the story, or the one they were in the middle of. */
  startMatch() {
    const { trial, held, journey } = this;
    this.held = this.fell = null;
    this.setArena(trial.key);
    this.dressTrial();
    if (trial.foe === KING && !this.cache.audio.exists('crowned')) { // few get this far, so only they fetch the song for beating him
      this.loadSounds('crowned');
      this.load.start();
    }
    this.controls.seats.solo(performance.now());
    const lines = this.lines = this.told();
    this.takeField(trial.weather, lasting(lines));
    this.newBot();
    this.playStory();
    if (journey.fight && held) { // as it was, to the instant, and not until they are ready
      Object.assign(this, held);
      this.show();
      this.pause(true);
      return;
    }
    if (journey.fight) { // the game was closed since: only the score is left, which is not enough to save the fight by
      const { wins, round } = journey.fight;
      this.duel.fighters.forEach((f, i) => { f.wins = wins[i]; });
      this.duel.round = round;
      this.tape = null;
    }
    this.keepScore(true);
    this.sfx.start();
    this.show();
  }

  /** The people at the next fight, or on the road to it. If this is the same fight again, they are the same people, and have not forgotten the last one. */
  gather(key) {
    const { journey: { me, step, seed, folk, word, pledge } } = this, was = this.company;
    if (was?.key === key && was.step === step && was.seed === seed) return was;
    return this.company = Object.assign(new Company({ seed, step, key, folk, word, last: road(me)[step - 1] ?? null }), { seed, stake: STAKE, ...(key !== 'road' && { pledge, again: pledge === 'again' }) });
  }

  keepScore(live) { if (this.trial && !this.act && !this.online) this.journey.score(this.duel.fighters.map((f) => f.wins), this.duel.round, live); }

  /** Something else is about to happen in the middle of a fight of the story. */
  holdFight() {
    if (!this.trial || this.act || !['play', 'paused'].includes(this.mode)) return;
    const { duel, tape, bot, lines } = this;
    this.held = { duel, tape, bot, lines };
  }

  /** What they have asked for in the practice menu: the dummy, or a computer knight in a temper of its own. */
  startSparring() {
    this.trial = this.beaten = this.rival = null;
    if (this.mastered) { this.startLesson(); return; }
    this.setArena(pickArena(this.venue));
    const weather = pickWeather(this.forecast);
    if (!this.sparrer) { this.weather.set(weather); this.startPractice(); return; }
    const { GetRandom } = Phaser.Utils.Array, style = GetRandom(Object.keys(LEANS));
    this.spar = { style, lean: GetRandom(LEANS[style]), skill: SPARRERS[this.sparrer].toLowerCase() };
    this.controls.seats.solo(performance.now());
    this.takeField(weather);
    this.newBot();
    this.playMusic('battle');
    this.sfx.start();
    this.show();
  }

  /** A fresh match between whoever is dressed for one. */
  takeField(weather, heralded = false) {
    this.mode = 'play';
    this.duel = new Duel({ wounds: true, heralded });
    this.tape = [[], []];
    this.weather.set(weather);
    this.ground.clear();
    this.knights.forEach((k) => k.reset());
  }

  /** Somebody else at this machine wants to fight whoever is playing. It happens where they stand, and the story, or the practice, waits for them. */
  challenge() {
    const me = this.spar ? 0 : this.journey.me, foe = me === 1 ? 0 : 1, from = this.trial ? 'story' : this.spar ? 'practice' : 'main';
    this.holdFight();
    if (from === 'main') this.setArena(ORDER[Math.floor(Math.random() * ORDER.length)]);
    this.trial = this.beaten = this.spar = null;
    this.rival = { from };
    this.bot = null;
    this.controls.join();
    this.dress([me, foe], [me, foe].map((i) => wearer(i).name));
    this.herald();
  }

  /** The same two again, in another realm. */
  rematch() {
    const others = ORDER.filter((k) => k !== this.arena);
    this.setArena(others[Math.floor(Math.random() * others.length)]);
    this.herald(true);
  }

  /** Everything stands still while the challenger is announced. */
  herald(again = false) {
    this.takeField(natural(this.arena));
    this.mode = 'herald';
    this.wait = again ? 0 : HERALD;
    this.playMusic('battle');
    this.show();
    if (again) return;
    this.dim.setVisible(true);
    this.big.setText('A new challenger!').setTint(this.colors[1]);
    this.sub.setText(`${this.called[1]} challenges ${this.called[0]}`);
    this.seatText.forEach((lines, i) => lines.forEach((t, j) => t.setText(HOLDS[this.touching && i === 0 ? 'touch' : this.controls.seats.has(i)][j]).setTint(j ? 0xe8c9a0 : this.colors[i])));
    this.sfx.arrive();
    this.village.cheer(1);
  }

  /** And off they go. */
  setTo() {
    this.mode = 'play';
    this.dim.setVisible(false);
    [this.big, this.sub, ...this.seatText.flat()].forEach((t) => t.setText(''));
    this.controls.release();
    this.sfx.start();
  }

  /** Whom there is to practise against. The last of them is not for everybody yet: see secret.js. */
  get sparrers() { return this.known ? [...SPARRERS, 'Old Master'] : SPARRERS; }

  /** Whether that is who they have chosen. */
  get mastered() { return this.sparrer === SPARRERS.length && this.known; }

  /** Whether the old master will see them: they have met him in the story, or have the word. */
  get known() { return has('master') || this.journey.met; }

  /** With the old master, and wooden sticks, where he lives. There is nobody to watch, and no music. */
  startLesson() {
    this.setArena('yard');
    this.weather.set('none');
    this.music?.stop();
    this.mode = 'play';
    this.bot = this.tape = null;
    this.dress([this.visiting ? this.journey.me : 0, MASTER]); // in the story they come as whoever they are
    this.ground.clear();
    this.knights.forEach((k) => { k.reset(); k.spear.setTexture('stick'); });
    this.sfx.start();
    this.speech.forEach((line) => { line.t = 9999; }); // nothing he said in the last one
    this.duel = LESSONS[this.taught].begin();
    this.show();
    this.big.setText('');
  }

  /** On your own with a straw dummy. */
  startPractice() {
    this.mode = 'play';
    this.bot = null;
    this.ground.clear();
    this.knights.forEach((k) => k.reset());
    this.playMusic('battle');
    this.sfx.start();
    this.setYard(0);
  }

  // ---- the old master, on the road ----

  /** He is in the way: src/meeting.js. `from`: the realm just won, if they are on their way from one. Otherwise they have just lost. */
  startMeeting(from = null) {
    this.toTitle('main', 'road');
    this.outing = { from, master: true };
    this.controls.seats.solo(performance.now());
    this.takeField('none');
    this.tape = this.last = null;
    this.dress([this.journey.me, MASTER]);
    this.knights[1].spear.setTexture('stick');
    this.duel = new Meeting(from ? 'road' : 'loss');
    const { me, folk } = this.journey; // nobody else is about but whoever has come along
    this.village.trail(folk.filter((p) => !p.away).sort((a, b) => b.regard - a.regard), { theirs: this.colors[0], lords: null, land: LIVERIES[me].key });
    this.shown = null;
    this.music?.stop(); // nothing but their footsteps, until it comes to sticks
    this.show();
    this.bars.forEach((b) => b.setScale(1, 1));
    this.tweens.killTweensOf(this.curtain);
    this.tweens.add({ targets: this.curtain, alpha: { from: 1, to: 0 }, duration: 1100 });
  }

  /** He has said what he had to say, and for as long as this run lasts they know where he lives. */
  befriended() {
    const first = !this.known;
    this.journey.meet();
    if (first) {
      this.sparrer = SPARRERS.length;
      this.taught = 0;
      this.remember(true);
    }
    this.mode = 'match';
    this.show();
    this.big.setText('The Old Master').setTint(wearer(MASTER).tint);
    this.sub.setText(first ? 'Visit him from the map, or in Practice' : 'Visit him from the map');
  }

  /** To see him, from the map, and back to it afterwards. */
  visit() {
    this.toTitle('main', 'yard');
    this.sparrer = SPARRERS.length;
    this.visiting = true;
    this.startLesson();
  }

  // ---- the tax cart ----

  /** Its pictures, which nothing else needs. Says whether they came: without them there is no cart, and the story goes on. */
  fetchCart() {
    if (this.textures.exists('cart')) return Promise.resolve(true);
    this.load.atlas('cart', file('cart.png'), file('cart.json'));
    return new Promise((done) => {
      const came = () => { clearTimeout(late); this.load.off('complete', came); done(this.textures.exists('cart')); };
      const late = setTimeout(came, 8000);
      this.load.on('complete', came);
      this.load.start();
    });
  }

  /** `from`: the realm just won. */
  async startCart(from) {
    if (this.fetching) return;
    const { page } = this;
    this.fetching = true;
    const came = await this.fetchCart();
    this.fetching = false;
    if (this.page !== page) return; // they have gone elsewhere meanwhile
    if (!came) { this.openMap(from, true); return; }
    this.leaveCart();
    this.trial = this.beaten = this.spar = this.bot = null;
    this.outing = { from };
    this.setArena('road');
    this.controls.seats.solo(performance.now());
    this.takeField('none');
    this.tape = this.last = null;
    const { me } = this.journey;
    this.dress([me, me ? 0 : 1]);
    this.duel = new CartRound();
    this.gossip.meet(this.gather('road'), true);
    this.wagon = new Wagon(this, this.duel, GROUND, REALMS[from].name);
    this.shown = null;
    this.playStory();
    this.sfx.start();
    this.show();
    this.big.setText("The King's tax cart").setTint(0xffffff);
    this.sub.setText('Its guards have gone for fresh horses');
  }

  leaveCart() {
    this.wagon?.destroy();
    this.wagon = null;
  }

  /** On along the road from a realm they have won, by way of whatever there is to do first. */
  travel(from = null) {
    const { journey } = this;
    if (!journey.outing) { this.openMap(from); return; }
    const last = from ?? road(journey.me)[journey.step - 1];
    if (journey.outing === 'master' && (journey.spared || !last)) this.startMeeting(); // they have just lost, and he is there before they know it
    else this.meetOn(last, journey.outing);
  }

  /** The next fight, unless something comes first. */
  fightOn() { if (this.journey.outing) this.travel(); else this.startMatch(); }

  /** Half way to the next realm something is coming the other way. */
  meetOn(from, who) {
    const { me, step, trial } = this.journey;
    if (who === 'cart') this.fetchCart(); // so that it is here by the time they are
    this.toTitle('main', 'road', this.carried); // the map hides it
    this.mapY = this.map.open({ me, done: road(me).slice(0, step), at: trial.key, from, walkers: this.journey.folk.filter((p) => !p.away).length, who, floor: LIFT ? 155 : 177, meet: () => {
      this.mapText[1].setText(who === 'cart' ? "The King's tax cart!" : 'Somebody is in the way!');
      this.time.delayedCall(700, () => this.page === 'meeting' && (who === 'cart' ? this.startCart(from) : this.startMeeting(from)));
    } });
    this.openMenu('meeting');
    this.mapText[0].setText(`The road to ${REALMS[trial.key].name}`).setTint(0xffe9a0).setY(this.mapY + 12);
    this.mapText[1].setText('').setY(this.mapY + 28);
  }

  /** Past the cart, smashed or not, or the old master. */
  pass() {
    const { from, master } = this.outing;
    if (master) this.journey.meet(); else this.journey.passed();
    if (from) this.openMap(from, true); else this.openMap();
  }

  /** It is firewood, or the guards are here. What people say of it is all there is to tell them how much they got back. */
  tally({ smashed, t, plenty }) {
    const best = this.journey.feat('cart', smashed ? t : null), time = (n) => `${(n / 60).toFixed(1)} seconds`;
    this.journey.known(befriend(this.journey.folk, this.journey.seed, plenty), Math.max(-1, Math.min(1, this.journey.word + plenty * 0.07)));
    this.mode = 'match';
    this.show();
    const { name } = wearer(this.journey.me);
    this.big.setText(['Not a penny', 'A few coins', `Thank you, ${name}`, `Bless you, ${name}!`, `Long live ${name}!`][plenty]).setTint([0x9a8ca8, 0xe8c9a0, 0xffe9a0, 0xffd84a, 0xffd84a][plenty]);
    this.sub.setText(smashed ? `Every last coin, in ${time(t)}${best === t ? ', your best yet' : ''}`
      : ['They had hoped for more', 'Not enough to go round', 'Some of them will eat well this winter', 'Most of it is back where it came from'][plenty]);
  }

  /** Puts `side` in the practice yard, with the dummy where the other would stand. */
  setYard(side) {
    const yard = this.duel = new Practice(side);
    this.dummy.stand(yard.dummy.x, yard.dummy.dir);
    this.show();
    this.big.setText('Practice').setTint(0xffffff);
    this.time.delayedCall(900, () => this.duel === yard && this.big.setText(''));
  }

  /** The computer's part, { style, lean, skill }, in the story or in practice. */
  get mind() { return this.trial ?? this.spar; }

  /** A fresh mind each round, but the same temperament all match. */
  newBot() {
    const { mind } = this;
    this.bot = mind && !this.act ? makeBot(1, 1 + Math.floor(Math.random() * 1e6), mind.style, { ...atLevel(mind.style, mind.skill, mind.lean), ...(mind.timid && { throws: 0 }) }) : null;
  }

  /** What the marshal will say before this fight of the story. */
  told() {
    const { trial, company, journey: { me, step, word, crowned, tally } } = this, { key } = LIVERIES[me];
    return calls({ name: wearer(me).name, home: REALMS[key].name, step, word, crowned, tally, again: company.again, owing: company.pledge === 'owing', stake: company.stake, ...bearing(PLACES[trial.key], PLACES[key]) },
      { name: wearer(trial.foe).name, home: REALMS[trial.key].name, king: trial.foe === KING });
  }

  /** Who these two are, said once before they begin. A fight kept from before he did this has no time for it. */
  introduce() {
    const { duel, online, trial } = this;
    const late = duel.heralded - TUNE.heraldTicks, home = (i) => REALMS[LIVERIES[i]?.key]?.name ?? 'nowhere';
    let lines = null;
    if (online && duel.heralded) lines = callNames(this.called, this.worn.map(home), online.match);
    else if (trial && !this.act) lines = this.lines;
    else if (duel.heralded) lines = callNames(this.called, this.worn.map(home));
    // Whoever they are up against may have something to say to that, or to show.
    const { style } = this.mind ?? {}, luck = Math.random();
    this.flourish = luck < 0.35 ? { at: 196 + late, does: { cry: true } } : luck < (style === 'aggressive' ? 0.8 : 0.5) ? { at: 204 + late, does: { attack: 1 } } : null;
    if (this.gossip.on) this.gossip.next += late;
    this.crier.ready(duel, lines);
  }

  /** The marshal's part in it. */
  announce(what, line, side) {
    if (what === 'come') { this.marshal.call(); this.sfx.arrive(); }
    else if (what === 'go') this.marshal.leave();
    else {
      if (!this.marshal.here) this.marshal.call(); // something else came in the middle of it
      this.marshal.name(side);
      const { marshal } = this;
      this.say(line, { on: { get x() { return marshal.x; }, tint: this.colors[side], lift: line.includes('\n') ? 24 : 15 }, lasts: 138 + (line.includes('\n') ? MORE : 0) }); // above whatever the two of them shout
      this.village.cheer(side === 0 && this.gossip.on ? Math.max(0.1, 0.5 + this.company.word) : 0.6, side);
    }
  }

  /** Both players' buttons. Alone, you may use either side of the keyboard. */
  buttons() {
    const [a, b] = [this.controls.take(0), this.controls.take(1)];
    const { practice, me } = this.duel;
    if (!this.bot && !practice && !this.duel.lesson) return [a, b];
    const you = {};
    for (const k of Object.keys(a)) you[k] = k === 'attack' ? a.attack + b.attack : a[k] || b[k];
    if (practice || this.duel.lesson) return me ? [{}, you] : [you, {}];
    if (this.duel.calling) return [you, this.duel.t === this.flourish?.at ? this.flourish.does : {}];
    return [you, this.duel.phase === 'fight' ? this.bot(this.duel) : {}];
  }

  /** Keeps the options between visits, where the browser allows it. */
  remember(save) {
    try {
      if (save) localStorage.setItem('heart-of-honor', JSON.stringify({ mute: this.muted, weather: this.forecast, arena: this.venue, spar: this.sparrer, lesson: LESSONS[this.taught].key, chat: this.chatty, full: this.fullScreen }));
      else {
        const { mute, weather, arena, spar, lesson, chat, full } = JSON.parse(localStorage.getItem('heart-of-honor')) ?? {};
        if (CHOICES.includes(weather)) this.forecast = weather;
        if (ARENAS.includes(arena)) this.venue = arena;
        if (spar in this.sparrers) this.sparrer = spar;
        this.taught = Math.max(0, LESSONS.findIndex((l) => l.key === lesson));
        this.chatty = chat !== false;
        this.fullScreen = full !== false;
        this.sound.mute = this.muted = mute === true;
      }
    } catch { /* private browsing, or opened from disk */ }
    if (!save && this.came === 'master') Object.assign(this, { sparrer: SPARRERS.length, taught: 0 });
  }

  // ---- saved fights ----

  /** The match that has just been won, with the buttons that won it. Online the fight has kept them all along. */
  finished() {
    if (this.act) return;
    const { online } = this, session = online?.session;
    const tape = !online ? this.tape : session ? [session.local, session.remote] : online.feeds;
    if (session?.side === 1) tape.reverse();
    this.tape = null;
    this.last = tape && makeFight(Duel, tape, {
      wounds: this.duel.wounds, heralded: this.duel.heralded, rules: RULES.id, worn: this.worn, names: this.called === NAMES ? null : this.called,
      watching: this.crowd.people.map((p) => p.livery ?? null), weather: this.weather.kind, arena: this.arena, ...(this.gossip.on && { folk: this.company.record }),
      ...(this.spar && { foe: this.spar.skill }),
    });
  }

  get keepable() { return OFFERED && !!this.last && !this.wagon && this.mode === 'match' && !this.act; }
  get keepLabel() { return this.last?.kept ? 'SAVED' : this.last?.full ? 'FULL' : 'SAVE'; }

  keep() {
    const fight = this.last;
    if (!fight || fight.kept) return;
    if (this.shelf.add(fight)) {
      fight.kept = true;
      this.sfx.coin();
      navigator.storage?.persist?.().catch(() => {}); // ask the browser not to tidy it away
    } else fight.full = true;
  }

  /** `when`: the one to open on. */
  openShelf(when = null) {
    this.fights = this.shelf.all();
    this.shelfAt = Math.max(0, this.fights.findIndex((f) => f.when === when));
    this.sure = false;
    this.openMenu(this.fights.length ? 'saved' : 'more');
  }

  get chosen() { return this.fights[this.shelfAt]; }

  async replay(fight = this.chosen, record = false) {
    const Rules = await this.shelf.duelFor(fight, Duel);
    if (this.page !== 'saved') return; // they have gone elsewhere meanwhile
    if (!Rules) { this.shelfText[1].setText('The rules it was fought with are lost'); return; }
    this.startDemo(record, [{
      title: '', note: '', fighting: fight.worn, names: fight.names, watching: fight.watching.map((x) => x ?? undefined), weather: fight.weather, arena: fight.arena, folk: fight.folk, once: true,
      play: () => new Replay(fight, Rules),
    }]);
    this.shown = null; // cut to it
  }

  // ---- demo ----

  /** `alone`: nobody asked for it. It is silent then, and plays once. */
  startDemo(record, acts = ACTS, alone = false) {
    this.acts = acts;
    this.alone = alone;
    this.sfx.hushed = alone;
    this.controls.takeSystem();
    if (record) this.recorder = new Recorder(this.game, this.sfx);
    this.ground.clear();
    this.playMusic('battle');
    this.playAct(0);
  }

  /** Whether this is the showcase, which any button ends, and not a saved fight or a recording. */
  get showing() { return !!this.act && !this.recorder && !this.acts[0].once; }

  playAct(index) {
    if (index >= this.acts.length) {
      if (this.recorder || this.alone || this.acts[0].once) { this.endDemo(true); return; }
      this.ground.clear();
      index = 0; // loop until someone presses a key
    }
    const spec = this.acts[index];
    this.actIndex = index;
    this.act = spec.play?.() ?? new Act(spec);
    this.duel = this.act.duel;
    this.setArena(spec.arena);
    this.dress(spec.fighting, spec.names, spec.watching);
    if (Array.isArray(spec.folk)) this.village.cast(spec.folk.map((p) => p && { look: p[0], wear: p[1], regard: p[2] }), { theirs: this.colors[0], lords: this.colors[1], land: LIVERIES[this.worn[0]]?.key });
    this.weather.set(spec.weather);
    this.mode = 'play';
    this.slow = 0;
    this.knights.forEach((k) => { k.reset(); if (spec.card) k.celebrate(true); });
    this.show();
    this.tweens.add({ targets: this.curtain, alpha: { from: 1, to: 0 }, duration: 260 });
  }

  endDemo(finished) {
    // A computer simply saves it. A phone has better things to do with a video, but only when it is touched, and part of one will do.
    this.recorder?.stop(this.touching ? (file) => {
      this.video = file;
      if (this.page === 'saved') this.openMenu('video');
    } : finished ? download : null);
    this.recorder = null;
    const { fight } = this.act?.spec ?? {};
    this.toTitle(this.alone && finished ? 'title' : 'main');
    if (fight) this.openShelf(fight.when);
  }

  show() {
    this.events.emit('framed');
    const title = this.mode === 'title' || !!this.act?.spec.card;
    this.dim.setVisible(title || this.mode === 'match');
    this.caption.setText(this.act && !this.act.spec.card ? this.act.spec.title : '');
    this.note.setText(this.act?.spec.note ?? '');
    const { me } = this.duel, practice = this.yard, plain = title || !!this.duel.opening || !!this.duel.act2; // nobody keeps score here, and there may be nothing to show yet
    this.hud.forEach((h) => [h.heart, h.bpm, h.note].forEach((o) => o.setVisible(!plain && !(practice && h.side !== me))));
    this.hud.forEach((h) => h.pips.forEach((p, i) => p.setVisible(!title && !practice && i < this.duel.winsNeeded)));
    this.ecg.setVisible(!plain);
    this.roundText.setVisible(!title && !practice);
    this.big.setText('');
    this.sub.setText('');
    this.openMenu(this.online || this.act ? null : { title: this.landing, match: 'match' }[this.mode]);
  }

  // ---- menus ----

  get touching() { return this.controls.device === 'touch'; }

  /** The items on each menu, made fresh every time it opens. */
  screens = {
    main: () => ({
      y: 72,
      back: () => this.toTitle('title'),
      items: [
        { text: 'Play Now', go: () => this.openStory() },
        { text: 'Play Online', go: () => this.lobby.menu() },
        { text: 'Practice', go: () => this.openPractice() },
        { text: 'More', go: () => this.openMenu('more') },
      ],
    }),
    more: () => ({
      y: 66,
      back: () => this.openAt('main', 'More'),
      items: [
        { text: 'How to Play', go: () => this.openHelp() },
        ...(this.shelf.all().length ? [{ text: 'Saved Fights', go: () => this.openShelf() }] : []),
        { text: 'Options', go: () => this.openMenu('options') },
        { text: 'Credits', go: () => this.openMenu('credits') },
        { text: 'Back', go: () => this.openAt('main', 'More') },
      ],
    }),
    credits: () => ({
      back: () => this.openAt('more', 'Credits'),
      items: [{ y: this.touching ? 143 : 160 - LIFT, h: 17, text: 'Back', go: () => this.openAt('more', 'Credits') }],
    }),
    practice: () => ({
      y: 72,
      at: this.mastered ? 2 : 3, // so choosing twice starts
      back: () => this.leavePractice(),
      items: [
        { text: () => `Opponent  < ${this.sparrers[this.sparrer]} >`, turn: (d) => { this.sparrer = Phaser.Math.Wrap(this.sparrer + d, 0, this.sparrers.length); this.remember(true); this.openPractice(0); } },
        ...(this.mastered ? [this.lessonItem()] : [{ text: () => `Arena  < ${placeName(this.venue)} >`, turn: (d) => this.turnArena(d) },
        { text: () => `Weather  < ${this.forecast} >`, turn: (d) => this.turnWeather(d) }]),
        { text: this.mastered ? 'Begin' : 'Fight!', go: () => this.startSparring() },
        { text: 'Back', go: () => this.leavePractice() },
      ],
    }),
    // The story: who to be, then the map between fights.
    story: () => ({
      y: 76,
      at: this.journey.under ? 0 : 1,
      back: () => this.leaveStory(),
      items: this.journey.under ? [
        { text: `Carry on as ${wearer(this.journey.me).name}`, go: () => this.travel() },
        { text: () => (this.sure ? 'Lose all of it?' : 'Start again'), go: () => this.startAgain() },
        { text: 'Back', go: () => this.leaveStory() },
      ] : [
        { text: () => `Knight  < ${wearer(this.journey.me).name} >`, turn: (d) => { this.journey.me = Phaser.Math.Wrap(this.journey.me + d, 0, LIVERIES.length); this.pose(); } },
        { text: 'Set out', go: () => { this.journey.begin(this.journey.me); this.openMap(); } },
        { text: 'Back', go: () => this.leaveStory() },
      ],
    }),
    map: () => ({
      x: this.map.mid,
      y: this.mapY + 28,
      back: () => this.toTitle(),
      items: [
        { text: this.journey.fight ? 'Go on!' : 'Fight!', small: true, spot: this.mapSpot(0), go: () => this.fightOn() },
        ...(this.visitable ? [{ text: 'Visit the Old Master', small: true, spot: this.mapSpot(1), go: () => this.visit() }] : []),
        { text: 'Main Menu', small: true, spot: this.mapSpot(this.visitable ? 2 : 1), go: () => this.toTitle() },
      ],
    }),
    crowned: () => ({
      y: LIFT ? 136 : 160,
      back: () => this.toTitle(),
      items: [{ spot: { x: 215, y: 124, w: 105, h: 40 }, text: this.touching ? 'Menu' : 'Main Menu', go: () => this.toTitle() }], // not on top of the new King
    }),
    fallen: () => ({
      y: LIFT ? 120 : 142,
      back: () => this.toTitle(),
      items: [
        { across: true, text: 'New Run', go: () => { this.toTitle(); this.openStory(); } },
        { across: true, text: this.touching ? 'Menu' : 'Main Menu', go: () => this.toTitle() },
      ],
    }),
    saved: () => ({
      back: () => this.openAt('more', 'Saved Fights'),
      items: [
        { y: this.touching ? 44 : 62, h: 44, small: true, text: () => `<  ${told(this.chosen)}  >`, turn: (d) => { this.shelfAt = Phaser.Math.Wrap(this.shelfAt + d, 0, this.fights.length); this.sure = false; this.showShelf(); } },
        { y: 108, across: true, text: 'Watch', go: () => this.replay() },
        ...(!Recorder.able ? [] : [this.touching ? { across: true, text: 'Video', go: () => this.replay(this.chosen, true) } : { y: 120, text: 'Make a video', go: () => this.replay(this.chosen, true) }]),
        { y: 132, across: true, text: () => (!this.sure ? 'Delete' : this.touching ? 'Sure?' : 'Delete it for good?'), go: () => this.discard() },
        { y: 144, across: true, text: 'Back', go: () => this.openAt('more', 'Saved Fights') },
      ],
    }),
    video: () => ({
      y: 90,
      top: 60,
      back: () => this.openShelf(this.chosen.when),
      items: [
        ...(this.video.size && canShare(this.video) ? [{ text: 'Send it', go: () => navigator.share({ files: [this.video] }).catch(() => { /* changed their mind */ }) }] : []),
        ...(this.video.size ? [{ text: 'Save it', go: () => download(this.video) }] : []),
        { text: 'Back', go: () => this.openShelf(this.chosen.when) },
      ],
    }),
    options: () => ({
      y: 68,
      back: () => this.openAt('more', 'Options'),
      items: [
        { text: () => `Sound  < ${this.muted ? 'off' : 'on'} >`, turn: () => this.toggleSound() },
        { text: () => `Online chat  < ${this.chatty ? 'on' : 'off'} >`, turn: () => this.toggleChat() },
        ...(canFill() ? [{ text: () => `Full screen  < ${this.fullScreen ? 'on' : 'off'} >`, turn: () => this.toggleFull() }] : []),
        { text: 'Watch the demo', go: () => this.startDemo(false) },
        { text: 'Back', go: () => this.openAt('more', 'Options') },
      ],
    }),
    help: () => ({
      at: 1,
      back: () => this.closeHelp(),
      items: [
        { y: this.touching ? 4 : 14, h: 30, text: () => `<  ${HELP[this.helpPage].name}  >`, turn: (d) => { this.helpPage = Phaser.Math.Wrap(this.helpPage + d, 0, HELP.length); this.showHelp(); } },
        { y: this.touching ? 143 : 160 - LIFT, h: 17, text: 'Back', go: () => this.closeHelp() },
      ],
    }),
    paused: () => ({
      y: 80,
      top: 70,
      back: () => this.resume(),
      items: [
        { text: () => (this.changed ? 'Begin' : 'Resume'), go: () => this.resume() },
        ...(this.duel.lesson && !this.outing ? [this.lessonItem()] : []),
        { text: 'How to Play', go: () => this.openHelp() },
        ...(this.rival?.from === 'story' ? [{ text: 'Back to the Story', go: () => this.backToStory() }]
          : this.outing ? [{ text: this.outing.master ? 'Walk away' : 'Leave it be', go: () => this.pass() }]
            : this.visiting ? [{ text: 'Back to the Map', go: () => this.openMap() }]
            : this.practising ? [{ text: 'Back to Practice', go: () => this.quitPractice() }] : []),
        { text: 'Quit', go: () => this.toTitle() },
      ],
    }),
    match: () => ({
      y: LIFT ? 120 : 142, // clear of an iPhone's swipe bar
      back: () => this.toTitle(),
      items: [
        { across: true, ...(this.outing ? { text: 'Onward', go: () => this.pass() } : this.rival ? { text: 'Rematch', go: () => this.rematch() }
          : this.beaten ? { text: 'Onward', go: () => (this.beaten.end ? this.crown(this.beaten.end) : this.travel(this.beaten.key)) }
            : this.spar ? { text: 'Again', go: () => this.startSparring() } 
              : this.fell ? { text: 'So be it', go: () => this.fall() } : { text: 'Fight Again', go: () => this.fightOn() }) },
        ...(OFFERED && this.last ? [{ across: true, text: () => ({ SAVED: 'Saved', FULL: this.touching ? 'Full' : 'No room to save it', SAVE: this.touching ? 'Save' : 'Save this fight' })[this.keepLabel], go: () => this.keep() }] : []),
        { across: true, ...(this.trial && !this.beaten && !this.fell ? { text: this.touching ? 'Map' : 'Back to the Map', go: () => this.openMap() }
          : this.rival?.from === 'story' ? { text: this.touching ? 'Story' : 'Back to the Story', go: () => this.backToStory() }
            : this.practising ? { text: this.touching ? 'Practice' : 'Back to Practice', go: () => this.quitPractice() } : { text: this.touching ? 'Menu' : 'Main Menu', go: () => this.toTitle() }) },
      ],
    }),
  };

  /** Shows a menu, or none, and whatever belongs behind it. */
  openMenu(name = null, at = 0) {
    this.page = name;
    ['any', 'tap'].forEach((k) => this.controls.system.delete(k)); // the press that brought them here is spent
    const screen = this.screens[name]?.(); // the title has nothing to choose from
    this.menu.open(screen ? { at, ...screen } : null);
    if (name === 'main' && !this.carrying) this.playMusic('battle');
    if (name === 'title') this.hintZone.setInteractive(); else this.hintZone.disableInteractive();
    const mapped = name === 'map' || name === 'meeting';
    if (!mapped) this.map.close();
    this.mapText.forEach((t) => t.setVisible(mapped).setX(this.map.mid ?? W / 2));
    this.mercy.setVisible(name === 'map');
    this.runText.setVisible(name === 'story' || name === 'fallen').setY(name !== 'story' ? 96 : this.touching ? 140 : 126);
    if (name === 'story') this.runText.setText(this.record);
    this.logo.setVisible(['title', 'main', 'more', 'options', 'story', 'practice'].includes(name) || !!this.act?.spec.card);
    const shelf = name === 'saved' || name === 'video';
    this.credits.forEach((t) => t.setVisible(name === 'credits'));
    this.sheet.setVisible(shelf || ['help', 'credits', 'paused'].includes(name)).setAlpha(name === 'help' || name === 'credits' ? 0.9 : shelf ? 0.8 : 0.6);
    this.heading.setVisible(shelf || name === 'credits' || name === 'paused').setText(name === 'credits' ? 'Credits' : name === 'video' ? (this.video.size ? 'Your video' : 'It did not work') : shelf ? 'Saved Fights' : 'Paused').setY(name === 'credits' ? 12 : shelf ? 22 : 40);
    this.showShelf();
    [this.big, this.sub].forEach((t) => t.setVisible(this.mode !== 'paused'));
    this.showHelp();
  }

  /** `at`: the line to be on. */
  openPractice(at) {
    this.openMenu('practice');
    if (at !== undefined) this.menu.menu.at = at;
    this.preview();
  }

  /** The place and the weather they have chosen, behind the menu. There is nothing to show for random. */
  preview() {
    if (this.page !== 'practice') return;
    const him = this.worn[1] === MASTER;
    if (this.mastered !== him) { this.dress(this.mastered ? [0, MASTER] : undefined); this.knights.forEach((k) => k.celebrate(true)); }
    if (this.mastered) { this.setArena('yard'); this.weather.set('none'); return; }
    this.setArena(this.venue === 'random' ? 'village' : this.venue);
    this.weather.set(this.forecast);
  }

  /** What the old master is to teach, on the practice menu and whenever a lesson is paused. */
  lessonItem() {
    return { text: () => `Lesson  < ${LESSONS[this.taught].name} >`, turn: (d) => { this.taught = Phaser.Math.Wrap(this.taught + d, 0, LESSONS.length); this.remember(true); } };
  }

  /** Whether they have asked for another lesson than the one they are in the middle of. */
  get changed() { return !!this.duel.lesson && !this.outing && this.duel.lesson !== LESSONS[this.taught].key; }

  resume() { if (this.changed) this.startLesson(); else this.pause(false); }

  /** To the practice menu, with the old master across from them. */
  meetMaster() {
    this.sparrer = SPARRERS.length;
    this.taught = 0;
    this.remember(true);
    this.openPractice();
  }

  leavePractice() {
    if (this.worn[1] === MASTER) { this.dress(); this.knights.forEach((k) => k.celebrate(true)); }
    this.setArena();
    this.weather.set();
    this.openAt('main', 'Practice');
  }

  /** Whether they came by way of the practice menu. */
  get practising() { return !!this.spar || this.rival?.from === 'practice' || (this.yard && !this.online && !this.outing && !this.visiting); }
  /** Practising with nobody to beat: the dummy, or the master. */
  get yard() { return !!(this.duel.practice || this.duel.lesson); }

  quitPractice() {
    this.toTitle('main', this.mastered ? 'yard' : this.venue === 'random' ? 'village' : this.venue);
    this.openPractice();
  }

  turnArena(d) {
    this.venue = ARENAS[Phaser.Math.Wrap(ARENAS.indexOf(this.venue) + d, 0, ARENAS.length)];
    this.remember(true);
    this.preview();
  }

  // ---- the story ----

  /** Their best run so far, in a few words. */
  get record() {
    const { best, crowned, perfect } = this.journey;
    return perfect ? 'You have worn the crown, and never begged for it' : crowned ? 'You have worn the crown' : best ? `Best run: ${best} of ${LADDER.length} realms won` : '';
  }

  /** After a challenger: to the fight they broke into, or the map if there was none. */
  backToStory() {
    if (!this.held) { this.openMap(); return; }
    this.toTitle('main', this.journey.trial.key);
    this.trial = this.journey.trial;
    this.startMatch();
  }

  /** The run is over: whoever ended it stands alone where it happened. */
  fall() {
    const { trial: { foe }, fell } = this, { me } = this.journey, realm = REALMS[fell.key];
    this.toTitle('main', fell.key);
    this.dress([me, foe], [wearer(me).name, '']);
    this.names.forEach((t) => t.setText(''));
    this.gossip.linger(true); // whoever still cares for them stays
    Object.assign(this.duel, { practice: true, me: 1, eyes: [160, 160] });
    this.duel.fighters[1].x = 160;
    this.openMenu('fallen');
    this.big.setText(`Here fell ${wearer(me).name}`).setTint(this.colors[0]);
    this.sub.setText(`${foe === KING ? `Before the throne, ${LADDER.length} of ${LADDER.length}` : `At ${realm.name}, ${fell.step + 1} of ${LADDER.length}`}, ${put(FORFEIT, this.company.stake)}`);
    this.runText.setText(fell.fresh ? 'Further than ever before' : this.record);
  }

  openStory() {
    this.sure = false;
    this.pose();
    this.openMenu('story');
  }

  /** Whether a second player may break in: at any time in the story, but the crowning, and when sparring. */
  get joinable() { return !!this.mind && !this.act && !this.online && !this.lobby.isOpen && !this.beaten?.end && !this.fell; }

  /** Asks once more first. */
  startAgain() {
    if (!this.sure) { this.sure = true; return; }
    this.journey.begin(this.journey.me);
    this.openStory();
  }

  /** Whoever they mean to be stands on the title screen, across from whoever is next. */
  pose() {
    const { me, trial } = this.journey;
    this.dress([me, trial.foe]);
    this.knights.forEach((k) => { k.reset(); k.celebrate(true); });
  }

  leaveStory() {
    this.dress();
    this.knights.forEach((k) => { k.reset(); k.celebrate(true); });
    this.openAt('main', 'Play Now');
  }

  /** `from`: the realm they have just won, if they are on their way from it, and `half` if they are half way already. */
  openMap(from = null, half = false) {
    const { me, step, trial } = this.journey, realm = REALMS[trial.key];
    this.toTitle('main', trial.key, this.carried); // the map hides it, and then the fight can start at once
    this.trial = trial;
    if (this.journey.spared) this.playStory();
    this.dress([me, trial.foe]);
    this.mapY = this.map.open({ me, done: road(me).slice(0, step), at: trial.key, from, half, walkers: this.journey.folk.filter((p) => !p.away).length, floor: LIFT ? 155 : 177, tall: this.touching ? 26 + this.mapRow * (this.visitable ? 3 : 2) : this.visitable ? 64 : 52 });
    this.openMenu('map');
    this.mapText[0].setText(realm.name).setTint(wearer(trial.foe).tint).setY(this.mapY + 5);
    const { fight, spared, pledge } = this.journey;
    this.tweens.killTweensOf(this.mercy);
    this.mercy.setPosition(this.map.mid - 66, this.mapY + 9).setScale(1).setTint(spared ? 0x4a3450 : 0xff3b3b); // whether they have anything left to wager
    if (from && pledge === 'freed') { // it was grey when they were last here
      this.mercy.setTint(0x4a3450);
      this.tweens.add({ targets: this.mercy, scale: 1.6, duration: 160, delay: 700, yoyo: true, onStart: () => this.mercy.setTint(0xff3b3b) });
    }
    this.mapText[1].setText(`${fight ? `Rounds  ${fight.wins[0]} - ${fight.wins[1]}` : realm.arena}   ${trial.foe === KING ? 'The King' : `${step + 1} of ${road(me).length}`}`).setY(this.mapY + 15);
  }

  /** For a finger: rows one under another, all across the map's panel. The words are small, so that they can say what they mean. */
  get mapRow() { return this.visitable ? 14 : 18; }
  mapSpot(i) { return { x: this.map.mid - 74, y: this.mapY + 25 + i * this.mapRow, w: 148, h: this.mapRow }; }

  /** Whether the old master is on their map. Nobody goes off to see him in the middle of a match. */
  get visitable() { return (has('master') || this.journey.friend) && !this.journey.fight; }

  /** The two of a fight in the story, and on the last day those they have beaten, come to see it. */
  dressTrial() {
    const { me } = this.journey, { foe, step } = this.trial;
    this.beaten = null;
    const beaten = foe === KING ? road(me).slice(0, step).map((k) => LIVERIES.findIndex((l) => l.key === k)) : [];
    this.dress([me, foe], [me, foe].map((i) => wearer(i).name), beaten.slice(-this.crowd.people.length));
    this.gossip.meet(this.gather(this.trial.key));
  }

  /** The King is dead. */
  crown({ perfect }) {
    const { me } = this.journey, everyone = LIVERIES.map((_, i) => i).filter((i) => i !== me);
    this.toTitle('main', 'king', true);
    this.dress([me, me], [wearer(me).name, ''], everyone.slice(-this.crowd.people.length));
    this.names.forEach((t) => t.setText(''));
    this.gossip.linger(); // and everybody who ever walked with them
    this.crowned = 0;
    Object.assign(this.duel, { practice: true, me: 0, eyes: [160, 160] }); // nobody across from them
    this.duel.fighters[0].x = 160;
    this.openMenu('crowned');
    this.dim.setVisible(false);
    this.big.setText(`Long live King ${wearer(me).name}`).setTint(perfect ? 0xffd84a : this.colors[0]);
    this.sub.setText(perfect ? 'Eleven realms, and never once beaten. Honor is perfect' : 'Honor is satisfied');
    this.sfx.cheer();
    this.village.cheer(1);
  }

  turnWeather(d) {
    this.forecast = CHOICES[Phaser.Math.Wrap(CHOICES.indexOf(this.forecast) + d, 0, CHOICES.length)];
    this.remember(true);
    this.preview();
  }

  /** From the title to the main menu. */
  begin() {
    this.sfx.start();
    this.openMenu('main');
  }

  /** Back to a menu, on the item they left it by. */
  openAt(page, text) {
    this.openMenu(page);
    this.menu.menu.at = Math.max(0, this.menu.menu.items.findIndex((i) => i.text === text));
  }

  showShelf() {
    const on = this.page === 'saved', f = on && this.chosen;
    this.shelfText.forEach((t) => t.setVisible(on));
    if (!on) return;
    const s = Math.round(f.ticks / 60), day = new Date(f.when).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' });
    this.shelfText[0].setText(`${day}   ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}${f.foe ? `   Blue: computer, ${f.foe}` : ''}`);
    this.shelfText[1].setText(`${this.shelfAt + 1} of ${this.fights.length}`);
  }

  /** Asks once more first. */
  discard() {
    if (!this.sure) { this.sure = true; return; }
    this.shelf.remove(this.chosen.when);
    if (this.last?.when === this.chosen.when) this.last = null;
    this.openShelf(this.fights[this.shelfAt + 1]?.when ?? this.fights[this.shelfAt - 1]?.when);
  }

  /** Opens on the page for whatever they are playing with. */
  openHelp() {
    const { page } = this, at = Math.max(0, this.menu.menu?.items.findIndex((i) => i.text === 'How to Play') ?? 0);
    this.closeHelp = () => this.openMenu(page, at);
    this.helpPage = HELP.findIndex((p) => p.device === this.controls.device);
    this.openMenu('help');
  }

  showHelp() { this.helpUi.forEach((page, i) => page.forEach((t) => t.setVisible(this.page === 'help' && i === this.helpPage))); }

  pause(on) {
    this.mode = on ? 'paused' : 'play';
    this.openMenu(on ? 'paused' : null);
  }

  toggleChat() {
    this.chatty = !this.chatty;
    if (!this.chatty) this.speech.forEach((s) => { if (s.real) s.t = 9999; });
    this.remember(true);
  }

  toggleFull() {
    this.fullScreen = !this.fullScreen;
    if (!this.fullScreen && document.fullscreenElement) document.exitFullscreen();
    this.remember(true);
  }

  toggleSound() {
    this.sound.mute = this.muted = !this.muted;
    this.remember(true);
  }

  /** This frame's buttons, from anybody, as a menu understands them. */
  nav(sys) {
    const ins = [0, 1].map((i) => this.controls.take(i));
    const any = (k) => ins.some((n) => n[k]);
    return {
      dx: Number(sys.has('right')) - Number(sys.has('left')),
      dy: Number(any('down')) - Number(any('up')),
      ok: any('attack') || sys.has('start') || sys.has('padstart'),
      back: sys.has('pause') || (any('dodge') && this.mode !== 'match'), // nobody should dodge their way out of a rematch
    };
  }

  /** The last blow of a match often comes with a few more presses. They are not choices.
   *  Nor are clicks on the online panel, which Phaser hears too. */
  get menuReady() { return !this.lobby?.isOpen && (this.mode !== 'match' || this.duel.t > 60); }

  /** One of the recorded sounds: those from 2013, and the knights' voices. */
  play(key, volume, rate = 1) { if (!this.sfx.hushed) this.sound.play(key, { volume, rate }); }

  /** `from`: seconds into it to begin. It still comes round to the very beginning. */
  playMusic(key, from = 0) {
    if (this.sfx.hushed) return;
    this.glory = false; // see the end of a match
    if (this.music?.key === key && this.music.isPlaying && !this.sunk) return;
    this.sunk = false; // see suspense
    if (this.music) this.tweens.killTweensOf(this.music); // it may have been coming back up: see stun
    this.music?.destroy();
    this.music = this.sound.add(key, { loop: true, volume: 0.35 });
    this.music.play({ seek: from });
  }

  /** The story has the battle song, but for as long as their manor is wagered and not won back it has `decider`, from the beginning, on the map too. */
  playStory() {
    if (!this.journey.spared) { this.playMusic('battle'); return; }
    if (this.cache.audio.exists('decider')) { this.playMusic('decider'); return; }
    this.music?.stop(); // better a little quiet than one song cut off by the other
    this.fetchStakes();
    this.load.once('complete', () => {
      if ((this.trial || this.wagon) && !this.online && !this.music?.isPlaying) this.playMusic(this.cache.audio.exists('decider') ? 'decider' : 'battle');
    });
  }

  /** So that it is here when that fight begins. */
  fetchStakes() {
    if (this.cache.audio.exists('decider')) return;
    this.loadSounds('decider');
    this.load.start();
  }

  /** Whether `decider` is still playing for whoever won to it. */
  get glorious() { return !!this.glory && this.music?.key === 'decider' && this.music.isPlaying; }

  /** Whether it is to go on over the map: for that, or because their manor is still wagered. */
  get carried() { return this.glorious || (!!this.journey.spared && !!(this.trial || this.outing) && this.music?.key === 'decider' && this.music.isPlaying); }

  /** To another volume, in so many seconds. */
  fadeMusic(volume, secs) {
    this.tweens.killTweensOf(this.music);
    this.tweens.add({ targets: this.music, volume, duration: secs * 1000, ease: 'Sine.easeInOut' });
  }

  /** A song of its own for a round that decides a level match, except in the story, where it means something else (see playStory). It is fetched once it looks as if there could be one. Asked every frame, since anybody may start
   *  watching, or come back to the story, half way through. */
  suspense() {
    const { duel } = this, left = duel.winsNeeded - Math.min(...duel.fighters.map((f) => f.wins)); // rounds the one who is behind still has to win
    if (left > 2 || this.act || this.sfx.hushed || (this.trial && !this.online)) return;
    if (!this.cache.audio.exists('decider')) {
      if (this.wanted === duel) return; // it is on its way, or there is no internet
      this.wanted = duel;
      this.loadSounds('decider');
      this.load.start();
      return;
    }
    if (this.music?.key !== 'battle' || !this.music.isPlaying || duel.phase === 'match') return;
    if (left > 1) { // or it was level, until whoever won it fell to a spear already in the air
      if (this.sunk) this.fadeMusic(0.35, 1);
      this.sunk = false;
      return;
    }
    // The two songs have neither key nor beat in common, so they must not touch: one dies away with the fallen, there is a hush, and the other leads up to 'Fight!'.
    const wait = (duel.phase === 'over' ? TUNE.overTicks + TUNE.readyTicks - duel.t : duel.phase === 'ready' ? TUNE.readyTicks - duel.t : 0) / 60;
    if (wait > PICKUP) {
      if (!this.sunk) this.fadeMusic(0, 1.4);
      this.sunk = true;
    } else {
      this.playMusic('decider', TRUMPETS - wait);
      this.music.setVolume(0);
      this.fadeMusic(0.35, Math.max(wait, 0.8));
    }
  }

  // ---- loop ----

  update(_time, delta) {
    if (this.controls.system.delete('keep') && this.keepable && !this.lobby.isOpen) this.keep();
    if (this.online) { this.online.update(delta); return; }
    this.controls.pollPads();
    if (this.lobby.isOpen) this.lobby.steer(this.nav(this.controls.takeSystem()));
    const sys = this.controls.takeSystem();
    if (sys.has('any') || sys.has('help') || this.lobby.isOpen) this.attract.touched();
    if (sys.has('mute')) this.toggleSound();

    if (this.act) {
      [0, 1].forEach((i) => this.controls.take(i));
      const key = this.showing && !sys.has('mute') ? 'any' : null;
      if (['start', 'pause', 'padstart', key].some((k) => sys.has(k))) this.endDemo(false);
      else if (this.showing && sys.has('help')) { this.endDemo(false); this.openHelp(); }
    } else if (this.mode === 'herald') {
      [0, 1].forEach((i) => this.controls.take(i));
      if ((this.wait -= Math.min(delta, 100)) <= 0) this.setTo();
    } else if (sys.has('join') && this.joinable) {
      this.challenge();
    } else if (this.mode === 'play') {
      if (['pause', 'padstart', 'blur'].some((k) => sys.has(k))) this.pause(true);
      else if (sys.has('tap') || sys.has('start')) this.duel.skip?.(); // whoever has seen it, or cannot wait
    } else if (!this.lobby.isOpen) {
      const nav = this.nav(sys), front = ['title', 'main'].includes(this.page);
      const due = this.attract.tick(Math.min(delta, 100), this.page);
      if (due === 'show') this.startDemo(false, this.attract.shows % 2 ? ACTS : REEL, true);
      else if (due === 'title') this.toTitle('title');
      else if (front && sys.has('one')) this.openStory();
      else if (front && sys.has('two')) this.challenge();
      else if (front && sys.has('online')) { this.openMenu('main'); this.lobby.menu(); }
      else if (front && (sys.has('record') || sys.has('reel'))) this.startDemo(sys.has('record'), sys.has('reel') ? REEL : ACTS);
      else if (sys.has('help') && ['title', 'main', 'more', 'paused'].includes(this.page)) this.openHelp();
      else if (this.page === 'title') { if (sys.has('any') && !sys.has('mute') && !sys.has('pause')) this.begin(); }
      else if (this.page === 'meeting') { /* the map is telling them something: there is nothing to choose */ }
      else if (this.menu.big !== this.touching) { // they have picked up something else to play with
        const { at } = this.menu.menu;
        this.openMenu(this.page);
        this.menu.menu.at = Math.min(at, this.menu.menu.items.length - 1);
      }
      else if (this.page === 'paused' && sys.has('padstart')) this.resume();
      else if (this.menuReady) this.menu.input(nav);
    }

    let ticks = 0;
    if (this.mode === 'paused' || this.mode === 'herald') {
      [0, 1].forEach((i) => this.controls.take(i));
      this.acc = 0;
    } else {
      this.slow = Math.max(0, this.slow - delta);
      this.acc += Math.min(delta, 100) * (this.slow > 0 ? 0.3 : 1);
      while (this.acc >= TICK) {
        this.acc -= TICK;
        ticks++;
        if (this.mode === 'title') continue;
        const frozen = this.duel.freeze > 0;
        let ins = this.act ? this.act.next() : this.buttons();
        if (!ins) {
          this.playAct(this.actIndex + 1);
          break;
        }
        if (this.tape && !this.act) { // what is played is exactly what is written down
          const written = ins.map(encode);
          written.forEach((n, i) => this.tape[i].push(n));
          ins = written.map(decode);
        }
        for (const e of this.duel.step(...ins)) this.react(e);
        if (frozen) ticks--;
      }
    }

    this.recorder?.tell((this.act?.t ?? 0) / (this.act?.end ?? Infinity));
    this.drawFight(ticks);
  }

  /** Everything that follows from the duel's state. `ticks`: how many just passed. `idle`: how many passed for everybody else while the
   *  duel itself was stopped. */
  drawFight(ticks, idle = 0) {
    this.suspense();
    this.heaves?.forEach((h, i) => { if (h && !h.out && !['windup', 'leap', 'strike'].includes(this.duel.fighters[i].state)) this.breathless(i); }); // the spear never went out
    const all = ticks + idle;
    const lead = this.duel.bind ? this.duel.bind.push / TUNE.bindLead : 0;
    this.knights.forEach((k, i) => { k.away = !!this.duel.practice && i !== this.duel.me; });
    this.knights.forEach((k, i) => k.draw(this.duel.fighters[i], all, i === 0 ? lead : -lead, this.duel.fighters[1 - i]));
    const [red, blue] = this.duel.fighters;
    const cut = this.view.follow(...(this.duel.eyes ?? [red.x, blue.x]), ticks, this.mode === 'title' || this.shown !== this.duel);
    this.shown = this.duel;
    const { scroll, planes: { town } } = this.view;
    const at = (red.x + blue.x) / 2 - town.x; // where on the street the onlookers see the fight
    this.dummy.draw(ticks);
    this.garden?.draw(ticks, !!this.duel.lesson);
    this.wagon?.draw(ticks);
    if (this.crier.duel !== this.duel && this.duel.heralded && this.duel.calling) this.introduce();
    this.crier.tick(this.duel);
    this.marshal.draw(all, (red.x + blue.x) / 2, this.view.scroll, this.view.scroll + W);
    this.village.sky = this.weather.kind;
    this.village.lead = this.duel.opening || this.village.gathering ? red.x - town.x : null; // whoever is walking with them
    this.village.draw(all, at);
    this.sky.draw();
    this.shade();
    const moon = this.weather.dim(this.sky.moon);
    this.weather.draw(all, scroll, this.duel.fighters);
    this.air?.draw(all, scroll);
    this.regalia.forEach((g, i) => g.draw((this.worn?.[i] === KING || this.crowned === i) && !this.knights[i].away, this.duel.fighters[i], all));
    this.sfx.ambience(this.mode === 'title' ? 'none' : this.weather.kind);
    this.light.draw(all, moon, scroll);
    this.light.glare(this.weather.flash);
    this.knights.forEach((k, i) => k.edge(0.6 * (1 - moon) * (1 - this.light.at(this.duel.fighters[i].x, GROUND - 16))));
    this.crowd.draw(all, at, !!this.duel.bind, scroll - town.x, cut);
    this.drawBind(lead, ticks);
    this.drawThrown();
    this.drawPelts();
    this.trail(ticks);
    this.bleed(ticks);
    this.drawFallen(ticks);
    this.gossip.tick(this.mode === 'title' ? 0 : ticks);
    this.drawSpeech(all, cut, idle > 0 || this.yard);
    this.ground.flush();
    this.drawHud(all);
  }

  /** A window sliding behind a house or a wall takes its glow with it. */
  shade() {
    const { town } = this.view.planes;
    for (const l of this.lamps) {
      if (!l.plane) continue;
      let seen = 0;
      for (const k of [0, 0.25, 0.5, 0.75, 1]) {
        const x = l.x + l.plane.x + (l.ww ? (l.ww - 1) * k : (k - 0.5) * 6);
        if (!walled(x) && !(l.far && this.village.solid(x - town.x, l.y + 1))) seen += 0.2;
      }
      l.seen = Math.round(seen * 5) / 5;
    }
  }

  /** What follows a killing blow: a clattering helmet and a fountain if it was to the head, and a body hitting the grass. */
  drawFallen(ticks) {
    if (!ticks) return;
    this.knights.forEach((k, i) => {
      const f = this.duel.fighters[i];
      if (f.bare && k.clinks) this.sfx.clink(Math.max(0.3, 1 - k.off.t / 90));
      if (f.state !== 'dead' || !k.landed) return;
      const { body, knees, at, helmet, spurting, seeping, stump, arm, tugged, freed, wound } = k.landed;
      const x = k.shadow.x;
      if (seeping && Math.random() < 0.12 * ticks) this.ground.drop(x, 6);
      if (knees) {
        this.sfx.clank(0.09);
        this.dust.explode(5, x, GROUND - 1);
      }
      if (stump && Math.random() < stump * (k.drop % 26 < 9 ? 0.7 : 0.1) * ticks) this.drips.explode(2, x + f.dir * 3, GROUND - 17); // in time with the heart
      if (arm) {
        this.sfx.thud(0.4);
        this.ground.splash(arm, 6, 6);
      }
      if (spurting) this.spurt.explode(ticks, f.x - f.dir, GROUND - (k.landed.low ? 16 : 23));
      if (helmet && !f.bare) this.sfx.clink(Math.max(0.3, 1 - k.drop / 90));
      if (tugged) {
        this.sfx.tug();
        this.drips.explode(3, wound.x, wound.y);
      }
      if (freed) {
        this.sfx.unstick();
        this.blood.explode(12, wound.x, wound.y);
        this.ground.splash(wound.x, 12, 10);
      }
      if (!body) return;
      this.sfx.thud();
      this.dust.explode(12, x, GROUND - 1);
      this.ground.splash(helmet === undefined ? x : f.x + f.dir * at, helmet === undefined ? 14 : 30, 12);
      this.cameras.main.shake(70, 0.004);
    });
  }

  /** Wounded knights drip, and leave a trail. */
  bleed(ticks) {
    if (this.mode !== 'play') return;
    this.duel.fighters.forEach((f) => {
      if (!f.wound || f.state === 'dead') return;
      const perTick = (f.body ? 0.09 : 0) + f.legs * 0.05 + (downed(f) ? 0.15 : 0);
      if (Math.random() > perTick * ticks) return;
      this.drips.explode(1, f.x, GROUND - (f.body && (!f.legs || Math.random() < 0.6) ? 14 : 7) + (downed(f) ? 4 : 0));
      this.ground.drop(f.x, downed(f) ? 3 + 11 * (1 - f.ebb / TUNE.bleedOut) : 2); // and someone on one knee sits in a pool of it
    });
  }

  /** What `side` pushes with, by whatever they have in their hands: a letter, 'touch', or null if that is nobody here. */
  pushKey(side) {
    const { controls: { device, seats }, online } = this;
    if (this.act) return ['C', 'M'][side];
    if (online ? online.seat !== side : this.bot && side === 1) return null;
    if (side === 0 || online) { if (this.touching) return 'touch'; }
    if (online || this.bot) return device === 'pad' ? 'A' : seats.hand === 1 ? 'M' : 'C';
    return { 0: 'C', 1: 'M' }[seats.has(side)] ?? 'A';
  }

  /** Whoever has won the push has a moment to make something of it. Somebody in the street may see that before they do. */
  urge(side) {
    if (!this.duel.fighters[side].leap || this.speech.some((s) => s.by)) return;
    const off = this.view.planes.town.x, near = (p) => Math.abs(p.x + off - this.duel.fighters[side].x);
    const seen = this.inSight().filter((p) => near(p) > 34 && !(p.person && (side ? p.person.regard > 0.2 : p.person.regard < -0.2))); // nobody helps the one they came to see lose
    const words = seen.length ? urge() : null;
    if (words) this.say(words, { by: seen.reduce((a, b) => (near(a) < near(b) ? a : b)), wait: 3, lasts: 60 });
  }

  /** The tug-of-war meter, and which key to hammer. */
  drawBind(lead, ticks) {
    const { bind, fighters } = this.duel;
    this.meter.clear();
    // On a phone the button itself beats (touch.js), and there is no letter to show.
    const keys = [0, 1].map((i) => (bind ? this.pushKey(i) : null));
    this.hammering = keys.includes('touch');
    this.tapText.forEach((t, i) => { const shown = !!keys[i] && keys[i] !== 'touch'; t.setVisible(shown); if (shown) t.setText(keys[i]); });
    if (!bind) return;
    const mid = Math.round((fighters[0].x + fighters[1].x) / 2);
    const x = Phaser.Math.Clamp(mid, this.view.scroll + 34, this.view.scroll + W - 34);
    const y = GROUND - 50;
    const split = Math.round(Phaser.Math.Clamp(lead, -1, 1) * 28);
    this.meter.fillStyle(0x000000, 0.8).fillRect(x - 30, y - 1, 60, 6);
    this.meter.fillStyle(this.colors[0]).fillRect(x - 29, y, 29 + split, 4);
    this.meter.fillStyle(this.colors[1]).fillRect(x + split, y, 29 - split, 4);
    // Each end is a brink: when you are pushed into yours it flashes, and dodge slips you.
    const brink = Math.round((1 - TUNE.slipZone / TUNE.bindLead) * 28) + 1;
    fighters.forEach((f, i) => {
      const live = this.duel.canSlip(f);
      const lit = live && Math.floor(this.time.now / 50) % 2 === 0;
      this.meter.fillStyle(lit ? 0xffffff : 0xffd75e, live ? 1 : 0.55).fillRect(i ? x + 29 - brink : x - 29, y, brink, 4);
    });
    this.meter.fillStyle(0xffffff).fillRect(x + split - 1, y - 2, 2, 8);
    const left = Math.round(58 * (1 - bind.t / TUNE.bindTicks));
    this.meter.fillStyle(0xe8c9a0).fillRect(x - (left >> 1), y + 6, left, 1);
    this.tapText.forEach((t, i) => {
      const down = fighters[i].tapAge < 4 || Math.floor(this.time.now / 90) % 2;
      t.setPosition(x + (i ? 38 : -38), y - 2 + (down ? 1 : 0));
    });
    if (ticks && Math.random() < 0.35) this.sparks.explode(1 + Math.round(Math.abs(lead) * 2), mid, GROUND - 24);
  }

  /** Spears that have left the hand, and the line of the next throw. */
  drawThrown() {
    this.loose.forEach((img, side) => {
      const s = this.duel.spears.find((sp) => sp.side === side);
      const inThem = s?.state === 'lodged' && this.duel.fighters.find((f) => f.state === 'dead' && STAYS.includes(f.fate.way) && (f.side === side) === (f.fate.how === 'own'));
      if (inThem) this.knights[inThem.side].entered ??= s.a; // they carry it down with them
      img.setVisible(!!s && !inThem);
      if (!s || inThem) return;
      img.setPosition(s.x, GROUND - s.y).setAngle(s.a * s.dir);
      if (s.y > GROUND + 4) { // over the top of the screen: point at it
        this.meter.fillStyle(this.colors[side]).fillTriangle(s.x - 4, 6, s.x + 4, 6, s.x, 1);
      }
    });
    for (const h of this.duel.helmets ?? []) this.knights[h.side].drawFlung(h); // a fight saved before there were any has none
    this.duel.fighters.forEach((f) => {
      const spear = f.state === 'throw';
      if (!spear && f.state !== 'heft') return;
      const [forward, upward] = spear ? throwVelocity(aimAngle(f.t), arm(f)) : throwVelocity(heftAngle(f.t), arm(f), TUNE.helmetSpeed);
      for (let t = 9; t <= 21; t += 3) {
        const x = f.x + f.dir * (6 + forward * t);
        const y = GROUND - 28 - upward * t + TUNE.throwGravity * t * t / 2;
        if (y > GROUND) break;
        this.meter.fillStyle(0xffe9a0, f.t < (spear ? TUNE.throwReady : TUNE.helmetReady) ? 0.2 : 0.9).fillRect(Math.round(x), Math.round(y), 2, 2);
      }
    });
  }

  /** Something rotten, tumbling over the rail from whoever threw it. */
  drawPelts() {
    const { pelts } = this.duel;
    this.veg.forEach((img, i) => {
      const p = pelts[i];
      img.setVisible(!!p);
      this.landings[i].setVisible(!!p);
      if (!p) return;
      const by = this.throwers.get(p.id);
      const from = by ? by.x + this.view.planes.town.x : this.view.scroll + (p.id % 2 ? W + 8 : -8);
      const k = p.t / TUNE.peltFlight;
      const near = Math.min(1, k);
      const y0 = by ? by.y - 20 : GROUND - 34;
      const y1 = GROUND - 27; // head height; if nobody is there it drops on into the grass
      const high = 110 + p.id * 37 % 60; // no two throw alike
      img.setTexture(`veg_${p.kind}`).setPosition(Math.round(from + (p.x - from) * near), Math.round(Math.min(GROUND - 2, y0 + (y1 - y0) * k - high * k * (1 - k)))).setAngle(Math.floor(k * 9) * 90);
      this.landings[i].setPosition(Math.round(p.x), GROUND + 1).setAlpha(0.35 + 0.5 * near).setSize(5 + Math.round(near * 4) * 2, 2);
    });
  }

  /** Afterimages behind a dodging or lunging knight, dust and clanking under a running one. */
  trail(ticks) {
    if (!ticks) return;
    this.duel.fighters.forEach((f, i) => {
      if ((f.state === 'charge' || f.state === 'retreat') && f.t > 0 && f.t % 5 === 0) {
        this.sfx.clank();
        this.dust.explode(3, f.x, GROUND - 1);
      }
      if (f.state === 'charge' && f.armed && !f.winded && f.t >= TUNE.surgeFrom && f.t - ticks < TUNE.surgeFrom) {
        this.sfx.plant();
        this.dust.explode(7, f.x + f.dir * 6, GROUND - 1);
      }
      const surging = f.surge && ((f.state === 'windup' && f.t < TUNE.surgeTicks) || f.state === 'strike');
      if (surging) this.dust.explode(2, f.x - f.dir * 8, GROUND - 1);
      if (!(surging || (f.state === 'dodge' && f.t <= 12)) || f.t % 3) return;
      const b = this.knights[i].body;
      const ghost = this.add.sprite(b.x, b.y, b.texture.key, b.frame.name).setOrigin(0.5, 1).setAngle(b.angle).setFlipX(b.flipX).setAlpha(surging ? 0.45 : 0.35);
      if (surging) ghost.setTint(0xffe9a0);
      this.ghosts.add(ghost);
      this.tweens.add({ targets: ghost, alpha: 0, duration: 220, onComplete: () => { this.ghosts.delete(ghost); ghost.destroy(); } });
    });
  }

  /** `side` has landed a lunge. Both players should wonder what that was: a streak of light down the spear, a ring, a stir in the crowd. */
  marvel(side) {
    const { x, y } = this.knights[side].tip();
    const { dir } = this.duel.fighters[side];
    this.sfx.special();
    this.village.cheer(0.35);
    this.light.flash(x, y, 1);
    [[92, 1, 0.95], [64, 3, 0.4]].forEach(([w, h, alpha]) => {
      const streak = this.add.rectangle(x + dir * 8, y, w, h, 0xffe9a0, alpha).setOrigin(dir === 1 ? 1 : 0, 0.5).setDepth(6);
      this.tweens.add({ targets: streak, scaleX: 0.1, alpha: 0, duration: 420, ease: 'Quad.easeIn', onComplete: () => streak.destroy() });
    });
    const ring = this.add.circle(x, y, 4).setStrokeStyle(1, 0xffe9a0, 0.9).setDepth(6);
    this.tweens.add({ targets: ring, scale: 4.5, alpha: 0, duration: 380, ease: 'Quad.easeOut', onComplete: () => ring.destroy() });
  }

  /** Steel on steel: sparks, and the light they throw. A parry is the brightest. */
  strike(sparks, x, y) {
    if (this.duel.lesson) { // wood gives none, but it splinters, and shivers in the hand
      const hard = sparks / 34;
      this.garden?.startle(hard < 1 ? 0.12 : 0.8);
      this.chips.explode(Math.round(9 * hard * hard), x, y);
      this.ground.splash(x, Math.round(3 * hard * hard), 18, CHIPS);
      this.knights.forEach((k) => k.jar(hard));
      return;
    }
    this.sparks.explode(sparks, x, y);
    this.light.flash(x, y, Math.min(1, 0.3 + sparks / 36));
  }

  /** A wounded knight's own voice, when it cripples them or brings them to their knees. */
  howl(e) {
    if (this.hurtIn !== this.duel) { this.hurtIn = this.duel; this.pain.healed(); } // a new match
    this.breathless(e.who);
    this.utter(this.pain.saw(e));
  }

  /** Unless it is still on its way. */
  utter(voice) { if (voice && this.cache.audio.exists(voice.key)) this.play(voice.key, voice.volume, voice.rate); }

  /** The cry that goes with some thrusts, for those who have one, but never a low one: the spear is drawn back. It ends with the next one, or when they are hurt. */
  inhale(who) {
    if (this.heaves?.[who]?.out === false) return; // online, the same one may be told of twice
    if (this.duel.fighters[who].guard === 0) return;
    const voice = this.pain.thrust(who);
    if (!voice || this.sfx.hushed || !this.cache.audio.exists(voice.key)) return;
    this.breathless(who);
    const cry = this.sound.add(voice.key, { volume: voice.volume, rate: voice.rate });
    const heave = (this.heaves ??= [])[who] = { cry, turn: voice.turn, out: false };
    cry.once('complete', () => { if (this.heaves[who] === heave) this.breathless(who); });
    if (voice.turn) cry.play();
  }

  /** ...and the spear goes out. */
  heave(who) {
    const heave = this.heaves?.[who];
    if (!heave || heave.out) return;
    if (this.duel.fighters[who].guard === 0) { this.breathless(who); return; } // it was lowered on the way
    heave.out = true;
    if (!heave.turn) heave.cry.play();
    else if (heave.cry.seek < heave.turn) heave.cry.seek = heave.turn;
  }

  /** Whatever they were crying, they stop. */
  breathless(who) {
    this.heaves?.[who]?.cry.destroy();
    if (this.heaves) this.heaves[who] = null;
  }

  /** The last of them. Bleeding to death is quieter. */
  scream(who, bled = false) { this.breathless(who); if (!this.sfx.hushed) this.utter(this.pain.died(who, bled)); }

  react(e) {
    this.crowd.react(e.type);
    this.gossip.saw(e);
    const loud = { hit: 1, glance: 0.9, slip: 0.7, parry: 0.5, foil: 0.7, wound: 0.4, shove: 0.35, throw: 0.8, lob: 0.7, clonk: 0.8 }[e.type];
    const { lesson } = this.duel;
    if (loud && (!lesson || e.type === 'foil')) this.village.cheer(loud, ['hit', 'glance', 'wound', 'clonk'].includes(e.type) ? 1 - e.who : e.who);
    if (lesson === 'meeting' && e.type === 'tap') this.village.cheer(0.8, 1 - e.who); // those who came along can hardly look
    this.patience.saw(e.type);
    if (this.awedBy !== this.duel) { // a new match: lunges are news again
      this.awedBy = this.duel;
      this.awe = new Awe();
    }
    if (!lesson) this.heckle(() => (e.surge || e.type === 'smash' ? this.awe.line() : null) ?? remark(e));
    const cam = this.cameras.main;
    const spotY = GROUND - [9, 17, 25][e.height ?? 1];
    const clash = (hard) => (lesson ? this.sfx.knock(hard) : this.play('hit', hard)); // wood, or steel
    switch (e.type) {
      case 'fight':
        this.big.setText('Fight!');
        this.time.delayedCall(500, () => this.duel.phase === 'fight' && this.big.setText(''));
        break;
      case 'surge':
        this.sfx.surge();
        this.dust.explode(14, this.duel.fighters[e.who].x, GROUND - 1);
        break;
      case 'answer':
        this.dust.explode(5, this.duel.fighters[e.who].x, GROUND - 1);
        break;
      case 'smash':
        clash(1);
        this.sfx.smash();
        this.strike(30, e.x, spotY);
        this.dust.explode(14, this.duel.fighters[1 - e.who].x, GROUND - 1);
        cam.shake(170, 0.011);
        this.slow = 160;
        this.marvel(e.who);
        break;
      case 'straw': {
        const force = e.surge ? 2.4 : e.thrown ? 1.7 : 1;
        this.dummy.hit(e.height, force);
        this.sfx.straw(force);
        if (e.height === 2) this.sfx.clink(0.8);
        cam.shake(60 + 40 * force, 0.002 * force);
        if (e.surge) this.marvel(1 - e.who);
        break;
      }
      case 'bonk':
        this.sfx.helm();
        this.callout(e.who, 'Ow!');
        break;
      case 'return':
        this.heckle(() => pick(FETCHED, Math.random()));
        break;
      case 'windup':
        this.inhale(e.who);
        break;
      case 'strike':
        this.sfx.thrust();
        this.heave(e.who);
        this.dust.explode(4, this.duel.fighters[e.who].x, GROUND - 1);
        break;
      case 'throw':
        this.sfx.hurl();
        this.dust.explode(10, this.duel.fighters[e.who].x, GROUND - 1);
        break;
      case 'lob':
        this.sfx.lob();
        this.dust.explode(8, this.duel.fighters[e.who].x, GROUND - 1);
        break;
      case 'clonk':
        this.sfx.helm();
        this.play('hit', e.height === 2 ? 0.9 : 0.6);
        this.strike(e.height === 2 ? 16 : 7, e.x, spotY);
        cam.shake(e.height === 2 ? 130 : 80, e.height === 2 ? 0.008 : 0.005);
        if (e.height === 2) {
          this.say(cry(e), { side: e.who, wait: 14 });
          if (this.hears(e.who)) this.stun();
        }
        break;
      case 'swat':
        this.knights[e.who].show('block');
        this.sfx.helm();
        this.strike(12, e.x, spotY - 4);
        break;
      case 'clatter':
        this.sfx.clink(0.3 + 0.7 * e.hard);
        this.dust.explode(2, e.x, GROUND - 1);
        break;
      case 'stick':
        this.sfx.stick();
        this.dust.explode(14, e.x, GROUND - 1);
        cam.shake(70, 0.004);
        break;
      case 'deflect':
        this.knights[e.who].show(e.clean ? 'parry' : 'block');
        this.play('hit', 0.8);
        if (e.clean) this.sfx.parry();
        this.strike(16, e.x, spotY - 4);
        cam.shake(90, 0.005);
        this.callout(e.who, e.clean ? 'Swatted!' : 'Knocked away!');
        break;
      case 'pelt': {
        const by = Phaser.Utils.Array.GetRandom(this.inSight());
        this.throwers.set(e.id, by ?? null);
        if (by) this.village.hurl(by);
        if (by && !this.speech.some((s) => s.by)) this.say(pick(ROTTEN, Math.random()), { by });
        break;
      }
      case 'splat':
        this.pulp[e.kind].explode(e.hit ? 16 : 9, e.x, GROUND - (e.hit ? 25 : 2));
        this.sfx.splat(e.hit ? 1 : 0.5);
        this.ground.splash(e.x, 7, 7, VEG[e.kind].pulp.map((c) => `#${c.toString(16).padStart(6, '0')}`));
        this.throwers.delete(e.id);
        if (e.hit) cam.shake(60, 0.004);
        break;
      case 'cry':
        this.sfx.cry();
        this.say(warcry(e), { side: e.who, wait: 14, lasts: 100 });
        break;
      case 'beg':
        this.sfx.beg();
        this.say(plea(e), { side: e.who, lasts: 105 });
        break;
      case 'heard':
        this.heckle(() => pick(HEARD[e.how], Math.random()).replaceAll('@', this.called[e.who]));
        if (e.how !== 'cheer' || lesson) break; // there is nobody in the garden to do it
        this.sfx.cheer();
        this.village.cheer(0.6);
        break;
      case 'pickup': {
        this.sfx.lift();
        const words = rearmed({ who: e.who, x: this.duel.fighters[e.who].x, t: this.duel.t });
        if (words) this.callout(e.who, words);
        break;
      }
      case 'leap':
        this.sfx.dodge();
        this.dust.explode(12, this.duel.fighters[e.who].x, GROUND - 1);
        break;
      case 'sprint':
        this.sfx.clank(0.12);
        this.dust.explode(10, this.duel.fighters[e.who].x, GROUND - 1);
        break;
      case 'dodge':
        this.sfx.dodge();
        this.dust.explode(8, this.duel.fighters[e.who].x, GROUND - 1);
        break;
      case 'block':
        this.knights[e.who].show('block');
      // falls through
      case 'clash':
        clash(0.7);
        this.strike(8, e.x, spotY);
        cam.shake(80, 0.004);
        break;
      case 'bind':
        clash(0.7);
        if (!lesson) this.sfx.lock();
        this.strike(14, (this.duel.fighters[0].x + this.duel.fighters[1].x) / 2, GROUND - 24);
        cam.shake(90, 0.005);
        this.big.setText('');
        break;
      case 'push':
        this.sfx.push(Math.min(1, Math.abs(this.duel.bind?.push ?? 0) / TUNE.bindLead));
        this.dust.explode(2, this.duel.fighters[e.who].x, GROUND - 1);
        cam.shake(40, 0.002);
        break;
      case 'shove':
        clash(0.8);
        this.sfx.shove();
        this.dust.explode(12, this.duel.fighters[1 - e.who].x, GROUND - 1);
        cam.shake(130, 0.008);
        this.callout(e.who, e.caught ? 'Caught!' : 'Shove!');
        this.urge(e.who);
        break;
      case 'part':
        clash(0.5);
        break;
      case 'slip':
        this.sfx.dodge();
        if (lesson) this.sfx.knock(); else this.sfx.parry();
        this.dust.explode(12, this.duel.fighters[1 - e.who].x, GROUND - 1);
        cam.shake(120, 0.006);
        this.slow = 160;
        this.callout(e.who, 'Slip!');
        break;
      case 'parry':
        this.knights[e.who].show('parry');
        if (lesson) { if (lesson === 'parry' && e.who === 0) this.sfx.fanfare(); else this.sfx.knock(); this.strike(26, e.x, spotY); cam.shake(60, 0.003); break; }
        this.play('hit', 0.9);
        this.sfx.parry();
        this.strike(26, e.x, spotY);
        cam.shake(120, 0.008);
        this.callout(e.who, 'Parry!');
        break;
      case 'foil': // no word of what it was: only the ring of it
        if (lesson) { if (e.who === 0 && lesson !== 'meeting') this.sfx.fanfare(); else this.sfx.knock(1.3); } // only the pupil's has a trumpet: it is what they came to learn
        else { this.play('hit', 0.9); this.sfx.foil(); }
        this.strike(34, e.x, spotY);
        cam.shake(130, lesson ? 0.005 : 0.008);
        this.slow = 140;
        break;
      case 'hold': // online: see `waits` in combat.js
        if (this.marshal.stopping) break;
        this.marshal.halt();
        this.sfx.hold();
        this.say('Hold!', { on: this.marshal, lasts: 80 });
        break;
      case 'onward':
        this.marshal.resume();
        this.sfx.start();
        this.say('Fight on!', { on: this.marshal, lasts: 80 });
        break;
      case 'tap': // a stick across the ribs, and no harm done
        this.sfx.knock(0.7);
        this.sfx.thud(0.5);
        this.dust.explode(5, e.x, spotY);
        cam.shake(80, 0.004);
        break;
      case 'skipped':
        this.speech.forEach((line) => { line.t = 9999; });
        this.shown = null; // the camera goes straight there
        this.village.gather();
        this.tweens.killTweensOf(this.curtain);
        this.tweens.add({ targets: this.curtain, alpha: { from: 1, to: 0 }, duration: 420 });
        break;
      case 'tread':
        this.sfx.clank();
        this.dust.explode(2, this.duel.pupil.x, GROUND - 1);
        break;
      case 'pupil':
        this.say(pick(MASTERS[e.what], Math.random()), { side: 0, lasts: e.lasts, color: this.colors[0] });
        break;
      case 'noticed':
        this.dust.explode(5, this.duel.master.x, GROUND - 1);
        break;
      case 'begun': // and now it is a fight
        this.playMusic('battle');
        this.sfx.start();
        this.show();
        this.tweens.add({ targets: this.bars, scaleY: 0, duration: 420, ease: 'Sine.easeIn' });
        break;
      case 'hushed':
        this.fadeMusic(0, 1.2);
        this.tweens.add({ targets: this.bars, scaleY: 1, duration: 900, ease: 'Sine.easeInOut' });
        [...this.hud.flatMap((h) => [h.heart, h.bpm, h.note]), this.ecg].forEach((o) => o.setVisible(false));
        break;
      case 'met':
        this.befriended();
        break;
      case 'master':
        this.say(MASTERS[e.what][e.nth] ?? pick(MASTERS[e.what], Math.random()), { side: 1, lasts: e.lasts ?? 95, color: e.glad ? 0xffe25a : 0xffffff });
        break;
      case 'wound':
        this.blood.explode(12, e.x, spotY);
        this.ground.splash(e.x - this.duel.fighters[e.who].dir * 6, 6, 10);
        this.play('hit', 0.5);
        this.sfx.wound();
        this.howl(e);
        if (e.surge) {
          this.sfx.smash();
          this.marvel(1 - e.who);
        }
        if (e.down) {
          this.hush = HUSH;
          this.sfx.clank(0.09);
          this.sfx.thud();
          this.dust.explode(10, e.x, GROUND - 1);
          this.ground.splash(e.x, 12, 10);
        }
        cam.shake(150, 0.009);
        this.slow = e.down ? 420 : 180;
        this.say(cry(e), { side: e.who });
        break;
      case 'glance': // the helmet took it
        this.sfx.helm();
        this.sfx.gasp();
        this.play('hit', 1);
        this.strike(30, e.x, spotY);
        this.blood.explode(4, e.x, spotY);
        cam.shake(170, 0.01);
        this.slow = 320;
        this.say(cry(e), { side: e.who, wait: 20 });
        if (this.hears(e.who)) this.stun();
        break;
      case 'hit':
        this.blood.explode(34, e.x, spotY);
        if (e.height === 2) {
          this.sfx.helm();
          this.strike(12, e.x, spotY);
          this.ground.splash(e.x - this.duel.fighters[e.who].dir * 14, 14, 20);
        } else this.ground.splash(e.x - this.duel.fighters[e.who].dir * 6, 26, 24);
        if (e.way === 'arm') {
          this.sfx.wound();
          this.sfx.gasp();
          this.blood.explode(8, e.x, GROUND - 19);
        }
        this.scream(e.who);
        if (e.surge) this.marvel(1 - e.who);
        cam.shake(220, 0.014);
        cam.flash(90, 255, 230, 220);
        this.slow = 650;
        break;
      case 'bled': // no blow, and no flash: they have simply run out
        this.scream(e.who, true);
        this.slow = 500;
        break;
      case 'over':
        this.big.setText(e.who === 'both' ? 'Both have fallen' : `${this.called[1 - e.who]} falls`);
        if (e.who !== 'both') this.big.setTint(this.colors[1 - e.who]);
        this.sub.setText(e.who === 'both' ? 'No honor is won' : { sky: 'Struck from the sky', thrown: 'Run through from afar', own: 'By their own spear', bled: 'Claimed by their wounds' }[e.how] ?? '');
        this.keepScore(false);
        break;
      case 'ready':
        this.pain.healed();
        this.knights.forEach((k) => k.reset());
        this.newBot();
        this.keepScore(true);
        this.big.setText('').setTint(0xffffff);
        this.sub.setText('');
        this.sfx.start();
        break;
      case 'match':
        this.finished();
        if (this.trial && !this.act) {
          const folk = this.gossip.over(e.who === 0, this.duel.fighters.map((f) => f.wins), !this.journey.spared);
          if (folk) this.journey.known(folk, this.company.word);
          if (e.who === 0) {
            this.beaten = { key: this.trial.key, end: this.journey.won() };
            this.beaten.back = !this.beaten.end && this.journey.pledge === 'freed';
            if (this.journey.outing === 'cart') this.fetchCart(); // the tax cart is on the road ahead
          }
          else {
            this.fell = this.journey.lost();
            if (!this.fell) this.fetchStakes();
          }
        }
        this.mode = 'match';
        // Whoever has just won with `decider` playing keeps it, on over the map as well, until the next fight has one of its own.
        this.glory = this.music?.key === 'decider' && this.music.isPlaying && (this.hears(e.who) || this.online?.seat === null);
        if (this.beaten?.end && this.cache.audio.exists('crowned')) this.playMusic('crowned');
        else if (!this.glory) this.playMusic('death');
        this.show();
        this.big.setText(this.called === NAMES ? `${NAMES[e.who]} is victorious` : `${this.called[e.who]} wins`).setTint(this.colors[e.who]);
        this.sub.setText(!this.bot || this.act ? `${this.called[1 - e.who]}, thou hast died...`
          : `${e.who === 0 ? 'You beat' : 'You fell to'} ${this.trial?.foe === KING ? 'the King' : `${MANNER[this.mind.style][LEANS[this.mind.style].indexOf(this.mind.lean)]} knight`}${this.trial && !this.fell && (e.who === 1 || this.beaten?.back) ? `\n${put(pick(e.who === 1 ? OFFER : BACK, Math.random()), this.company.stake)}` : ''}`);
        if (this.trial && !this.act && e.who === 1 && !this.fell) this.sfx.cheer();
        break;
      case 'tally': this.tally(e); break;
      default: this.wagon?.react(e);
    }
  }

  /** Whether whoever plays `side` is listening here. */
  hears(side) {
    if (this.act) return false;
    return this.online ? this.online.seat === side : !this.bot || side === 0;
  }

  /** What a blow to the helmet sounds like from inside it: ringing, and everything else a long way off. */
  stun() {
    this.sfx.ringing();
    const { music } = this;
    if (!music) return;
    this.tweens.killTweensOf(music);
    music.setVolume(0.04);
    this.tweens.add({ targets: music, volume: 0.35, delay: 900, duration: 1300 });
  }

  /** Someone speaks: a fighter (`side`) or an onlooker (`by`). The words go where they go, and stay in the picture. `fan`: it is for whoever's flag
   *  they have, and in that colour. */
  say(str, { side, by, on, color = null, fan = false, wait = 0, lasts = by ? 100 : 75 }) {
    if (side !== undefined && this.speech.some((s) => s.side === side && s.real)) return; // a person is speaking for them
    this.speech = this.speech.filter((s) => side === undefined || s.side !== side || (s.text.destroy(), false));
    const text = this.text(0, 0, str, { color: color ?? (fan ? this.colors[{ theirs: 0, lords: 1 }[by.wore]] : by?.tint) ?? on?.tint ?? (on ? 0xfff0c0 : side === undefined ? 0xbfb0cc : 0xffb3a0) }).setVisible(false);
    text.setCenterAlign(); // for the marshal, who sometimes needs two lines
    if (on) this.speech.forEach((s) => { if (s.on) s.t = 9999; });
    this.speech.push({ text, side, by, on, lasts, t: -wait, half: text.width / 2 + 4 });
  }

  /** Words from a real person, over the knight they are: `side` or `by`. In their own colour, and above whatever knights shout. */
  chat({ side, by }, str, dots = false) {
    const theirs = (s) => (by ? s.by === by : s.side === side);
    // Dots wait until people have had time to read the last thing they said.
    const wait = dots ? Math.max(0, ...this.speech.filter((s) => theirs(s) && s.real && !s.dots).map((s) => s.lasts - s.t)) : 0;
    this.speech = this.speech.filter((s) => !theirs(s) || (wait > 0 && !s.dots) || (s.text.destroy(), false));
    const color = by ? LIVERIES[by.livery].tint : this.colors[side];
    const text = this.text(0, 0, str, { color }).setVisible(false);
    this.speech.push({ text, side, by, dots, real: true, lasts: dots ? 1200 : 130 + str.length * 3, t: -wait, half: text.width / 2 + 4 });
    if (by && !dots) this.crowd.start(by, 'nod');
  }

  /** Dots over someone who is typing. */
  ponder(at, on) {
    if (on) this.chat(at, '...', true);
    else this.speech.forEach((s) => { if (s.dots && (at.by ? s.by === at.by : s.side === at.side)) s.t = 9999; });
  }

  /** Who is waiting to fight, like coins on the edge of a cabinet: { id, tint }, first in line first. Yours is underlined. */
  showLine(line, you) {
    const before = new Set(this.coins.map((c) => c.id));
    this.coins.forEach((c) => c.parts.forEach((p) => { this.tweens.killTweensOf(p); p.destroy(); }));
    this.coins = line.map(({ id, tint }, i) => {
      const x = Math.round(W / 2 + (i - (line.length - 1) / 2) * 10) - 3, y = 35;
      const parts = [this.add.image(x, y, 'coin').setTint(0xe0a020), this.add.rectangle(x + 2, y + 2, 3, 3, tint)];
      if (id === you) parts.push(this.add.rectangle(x + 1, y + 8, 5, 1, 0xffffff));
      parts.forEach((p) => {
        p.setScrollFactor(0).setOrigin(0);
        const to = p.y;
        if (!before.has(id)) this.tweens.add({ targets: p, y: { from: to - 45, to }, duration: 520, ease: 'Bounce.easeOut' });
      });
      return { id, parts };
    });
  }

  /** Now and then someone in the crowd has something to say. Only one at a time (or `most`), and not from behind the fight, unless
   *  they are too angry to care: `clear` is how far from a fighter they must be. `star`: whom it is in
   *  praise of. Those with their flag say it if there are any, and those with the other one never do. */
  heckle(line, most = 1, clear = 62, star = null) {
    if (this.speech.filter((s) => s.by).length >= most) return;
    const off = this.view.planes.town.x - this.view.scroll;
    // Online the knights in the street are people. Nobody puts words in their mouths.
    const seen = this.inSight(this.online ? [] : this.crowd.people.filter((p) => p.livery !== undefined))
      .filter((p) => !this.speech.some((s) => s.by && Math.abs(s.by.x - p.x) < 75) && this.duel.fighters.every((f) => Math.abs(f.x - this.view.scroll - p.x - off) > clear));
    const flag = ['theirs', 'lords'][star], fans = flag ? seen.filter((p) => p.wore === flag) : [];
    const able = fans.length ? fans : flag ? seen.filter((p) => !p.wore) : seen, words = able.length ? line() : null;
    if (words) this.say(words, { by: Phaser.Utils.Array.GetRandom(able), fan: fans.length > 0, wait: 14 });
  }

  /** Villagers (and `others`) in the picture. Knights do not throw vegetables. */
  inSight(others = []) {
    const off = this.view.planes.town.x - this.view.scroll;
    return [...this.village.folk, ...others].filter((p) => p.here !== false && p.x + off > 24 && p.x + off < W - 24);
  }

  /** `on` in a line is anyone standing on the field: the marshal. Nobody complains of boredom during a `halt`. */
  drawSpeech(ticks, cut, halt = false) {
    if (cut) {
      this.speech.forEach((s) => { s.t = 999; });
      this.patience.calm();
    }
    const complaint = this.duel.phase === 'fight' && this.mode !== 'title' && !halt ? this.patience.tick(ticks) : null;
    if (complaint) this.heckle(() => complaint);
    if (this.duel.phase === 'fight' && this.mode === 'play' && !this.duel.bind && !halt) {
      if (this.hush > 0 && (this.hush -= ticks) <= 0 && this.duel.fighters.some(downed)) this.heckle(() => pick(DREAD, Math.random()), 2, 20);
      const { shirker } = this.duel;
      const shame = this.outrage.tick(ticks, shirker, this.called);
      if (shame) {
        this.heckle(() => shame, 4, 20);
        this.crowd.react('shame');
        this.village.cheer(0.5);
        this.sfx.boo();
      }
      const jeer = shirker !== null ? null : this.scorn.tick(ticks, Scorn.aim(this.duel.fighters, TUNE.scorned), this.called);
      if (jeer) this.heckle(() => jeer);
      const fed = this.mood.mutter(ticks, this.duel.due - TUNE.fedUp, this.duel.thrill > 0);
      if (fed) this.heckle(() => fed);
      const [a, b] = this.duel.fighters;
      const star = Math.max(a.favor, b.favor) >= TUNE.favorLoved && a.favor !== b.favor ? Number(b.favor > a.favor) : null;
      const cheer = this.mood.cheer(ticks, star, this.called);
      if (cheer) this.heckle(() => cheer, 1, 62, star);
    }
    const said = [];
    this.speech = this.speech.filter((s) => {
      s.t += ticks;
      const { t, text, by, side, on, half, lasts } = s;
      if (t > lasts) { text.destroy(); return false; }
      const x = on ? on.x : by ? by.x + this.view.planes.town.x : this.duel.fighters[side].x;
      let y = on ? GROUND - 42 - (on.lift ?? 0) : by ? by.y - (by.livery === undefined ? 34 : 42) : GROUND - (s.real ? 58 : 46);
      if (s.dots) text.setText('.'.repeat(1 + (Math.floor(Math.max(0, t) / 18) % 3)));
      const at = Math.round(Phaser.Math.Clamp(x - this.view.scroll, half, W - half));
      // What people say goes above whatever is already being said there.
      if (s.real && t >= 0) {
        for (let i = 0; i < 12 && said.some((o) => Math.abs(o.at - at) < o.half + half && o.y - y < 10 && y - o.y < (o.tall ?? 10)); i++) y -= 5;
        said.push({ at, y, half });
      } else if (this.duel.lesson && (side === 1 || !this.duel.fighting && this.duel.lesson === 'meeting')) y = GROUND - 66; // the old master has a lot to say: above the sticks and the bar, and it stays where it is
      else {
        y -= Math.max(0, t) / 14;
        if (on?.lift && t >= 0) said.push({ at, y, half, tall: text.text.includes('\n') ? 20 : 10 }); // people talk over the marshal, but not on top of him
      }
      // Spectators talking are dimmed for the two who have a fight to watch, and for nobody else.
      const dim = s.real && by && this.online && this.online.seat !== null ? 0.5 : 1;
      text.setVisible(t >= 0 && this.page !== 'paused').setAlpha(dim * Math.min(1, (lasts - t) / 15)).setPosition(at, Math.round(y));
      return true;
    });
  }

  /** Two knights walking to their marks: the sound and dust of it. `tick` counts up. */
  tread(tick, fighters) {
    if (tick % 9) return;
    this.sfx.clank();
    fighters.forEach((f) => this.dust.explode(2, f.x, GROUND - 1));
  }

  callout(side, str, color = 0xffe9a0) {
    this.speech = this.speech.filter((s) => s.side !== side || (s.text.destroy(), false));
    const t = this.text(this.duel.fighters[side].x, GROUND - 46, str, { color }).setScrollFactor(1);
    this.tweens.add({ targets: t, y: t.y - 10, alpha: 0, delay: 250, duration: 450, onComplete: () => t.destroy() });
  }

  drawHud(ticks) {
    const { duel } = this;
    const { device } = this.controls;
    this.menu.draw(this.time.now);
    this.map.draw(Math.min(100, this.game.loop.delta));
    const lit = this.time.now % 1000 < 650, title = this.page === 'title';
    this.prompt.setVisible((this.page === 'main' && !this.touching || this.alone && this.showing || (!!this.online && this.mode === 'match')) && lit).setY(this.showing ? 24 : 155 - LIFT);
    this.prompt.setText(this.showing ? INVITES[device].start : { keys: 'Press Enter', pad: 'Press A', touch: 'Tap to choose' }[device]);
    this.invite.setVisible(title && lit).setText(INVITES[device].start);
    this.hint.setVisible(title).setText(INVITES[device].help);
    this.joinText.setVisible(false);
    // Never more than a quiet line: it is there after every match.
    this.keepText.setVisible(!!this.online && this.keepable && device === 'keys').setText({ SAVED: 'Saved', FULL: 'No room to save it', SAVE: 'K  save this fight' }[this.keepLabel]);
    if (this.mode === 'title' || this.act?.spec.card) return;

    const { spare } = this.controls;
    this.joinText.setVisible(this.joinable && this.mode === 'play' && !!spare && this.time.now % 2400 < 1700).setText(spare === 'pad' ? 'Player 2, press Start to join' : 'Player 2, press J to join');

    if (duel.phase === 'ready' && duel.freeze === 0 && this.mode !== 'herald') {
      const point = duel.fighters.some((f) => f.wins === duel.winsNeeded - 1);
      this.big.setText(this.crier.calling && this.crier.duel === duel && this.crier.told < 4 ? '' : point ? 'Final blow' : `Round ${duel.round}`).setTint(0xffffff);
    }
    if (duel.phase === 'over' && duel.t > 45 && duel.winner !== 'both') this.knights[duel.winner].celebrate();
    this.roundText.setText(String(duel.round));
    this.sub.setY(duel.calling && this.online ? 54 : 76); // out of the way of the marshal, and of anybody talking

    this.ecg.clear();
    this.hud.forEach((h) => {
      if (this.yard && h.side !== duel.me) return;
      const f = duel.fighters[h.side];
      const dead = f.state === 'dead';
      // As someone on one knee bleeds, their pulse grows faint, and near the end it slows.
      const life = downed(f) ? f.ebb / TUNE.bleedOut : 1;
      const rate = f.bpm * Math.min(1, 0.25 + life * 1.5);
      for (let i = 0; i < ticks; i++) {
        const before = h.phase;
        h.phase = (h.phase + rate / 3600) % 1;
        if (!dead && h.phase < before && this.mode === 'play' && f.bpm > 120) this.sfx.beat((f.winded ? 0.5 : 0.22) * (0.4 + 0.6 * life));
        h.trace.shift();
        h.trace.push(dead ? 0 : pulse(h.phase) * (0.3 + 0.7 * life));
      }
      h.heart.setScale(!dead && h.phase < 0.18 ? 1.5 : 1).setTint(dead ? 0x553344 : f.winded ? 0xffb050 : 0xff3b3b);
      h.bpm.setText(dead ? '--' : String(Math.round(rate)));
      h.note.setText(dead ? '' : [f.body && 'BLEEDING', crippled(f) ? 'CRIPPLED' : f.legs && 'LEG WOUND', f.winded && !crippled(f) && 'WINDED'].filter(Boolean).join('  '))
        .setTint(f.wound ? 0xff6a5a : 0xffb050);
      h.pips.forEach((p, i) => p.setTint(i < f.wins ? this.colors[h.side] : 0x3a2a4a));

      const x0 = h.side === 0 ? h.edge : h.edge - 48;
      this.ecg.fillStyle(dead ? 0x775566 : f.winded ? 0xffb050 : 0x9bff9b, 1);
      for (let i = 0; i < 48; i++) {
        const y = 26 - h.trace[i];
        const prev = i ? 26 - h.trace[i - 1] : y;
        this.ecg.fillRect(x0 + i, Math.min(y, prev), 1, Math.max(1, Math.abs(y - prev)));
      }
    });
  }
}

/** One heartbeat on the monitor, as a height in pixels. */
function pulse(p) {
  if (p < 0.05) return 5;
  if (p < 0.1) return -3;
  if (p > 0.25 && p < 0.35) return 1;
  return 0;
}
