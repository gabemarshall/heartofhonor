// Arcade menus: a short list, a cursor, and one button to choose.
// `Menu` is only the choosing. `MenuView` draws it, and listens for a mouse or a finger.
//
// For a finger the words are twice the size, and a whole band across the screen belongs to each, so that a near miss still counts.
//
// A screen is { items, at, back }. An item is { text, go, turn }: `text` may be a function,
// `go` runs when it is chosen, and `turn` when it is pushed left (-1) or right (1).

export class Menu {
  constructor({ items, at = 0, back = null }) {
    Object.assign(this, { items, at, onBack: back });
  }

  get item() { return this.items[this.at]; }

  /** One frame of buttons, from nav() in scene.js. Says what happened: 'move', 'pick', 'back' or null. */
  input({ dx = 0, dy = 0, ok = false, back = false }) {
    if (back && this.onBack) { this.onBack(); return 'back'; }
    if (ok) return this.choose();
    if (dy) {
      this.at = (this.at + dy + this.items.length) % this.items.length;
      return 'move';
    }
    // On a screen with one thing to turn, left and right turn it wherever the cursor is.
    const turning = this.items.filter((i) => i.turn);
    const target = this.item.turn ? this.item : turning.length === 1 ? turning[0] : null;
    if (dx && target) { target.turn(dx); return 'move'; }
    return null;
  }

  /** Choosing something that only turns moves it on by one. */
  choose(at = this.at) {
    this.at = at;
    const { go, turn } = this.item;
    if (go) go();
    else turn(1);
    return 'pick';
  }
}

const ROW = 12;
const TALL = 22, FLOOR = 150;  // a finger's row at its tallest, and how far down a menu may go
const WIDE = 320;

/** Where each item goes for a finger: { x, y, w, h } of its band. Items with a `spot`, or `y` and `h`, of their own keep them, those with `across` stand
 *  side by side along the bottom, and the rest fill the room from `top` down, as tall as they can be. */
export function bands(items, top = 52) {
  const beside = items.filter((i) => i.across), listed = items.filter((i) => !i.across && !i.spot && i.y === undefined);
  const h = Math.min(TALL, Math.floor((FLOOR - top) / Math.max(1, listed.length))), from = top + Math.floor((FLOOR - top - h * listed.length) / 2);
  return items.map((item) => {
    if (item.spot) return item.spot;
    if (item.across) return { x: beside.indexOf(item) * WIDE / beside.length, y: 120, w: WIDE / beside.length, h: 40 };
    if (item.y !== undefined) return { x: 0, y: item.y, w: WIDE, h: item.h };
    return { x: 0, y: from + listed.indexOf(item) * h, w: WIDE, h };
  });
}

const FLICK = 260;   // ms: quicker than this and it was a swipe, not somebody choosing with care
const SLIP = 10;     // how far a finger may wander and still be a tap
const STEP = 18;     // how far a swipe beside the menu goes for each move
const TURN = 36;     // and sideways, to turn something by one

/** One finger on a menu. Touching a row lights it, sliding lights another, and letting go chooses. A quick swipe only moves the light, or turns
 *  what turns. Beside the rows nothing is chosen. */
export class Finger {
  /** `menu` is a Menu, and `spots` where its items are, from bands(). */
  constructor(menu, spots) { Object.assign(this, { menu, spots, from: null }); }

  over(x, y) { return this.spots.findIndex((s) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h); }

  /** Each of these says what happened: 'move', 'pick' or null. */
  down(x, y, now) {
    const on = this.over(x, y), at = this.menu.at;
    this.from = { x, y, now, on, at };
    this.turned = this.moved = 0;
    return this.light(on);
  }

  light(i) {
    if (i < 0 || i === this.menu.at) return null;
    this.menu.at = i;
    return 'move';
  }

  move(x, y) {
    const { from } = this;
    if (!from) return null;
    const dx = x - from.x, dy = y - from.y, row = this.menu.items[from.on]?.across;
    if (this.turned || (!row && Math.abs(dx) > TURN && Math.abs(dx) > 2 * Math.abs(dy))) {
      const want = Math.trunc(-dx / TURN); // like turning a page: pushing it left brings the next
      if (want === this.turned) return null;
      if (!this.turned) this.menu.at = from.on < 0 ? from.at : from.on;
      const did = this.menu.input({ dx: Math.sign(want - this.turned) });
      this.turned = want || this.turned; // once it has turned something it is never a tap
      return did;
    }
    if (from.on >= 0) return this.light(this.over(x, y));
    const want = Math.trunc(dy / STEP);
    if (want === this.moved) return null;
    const did = this.menu.input({ dy: Math.sign(want - this.moved) });
    this.moved = want;
    return did;
  }

  up(x, y, now) {
    const { from, menu } = this;
    this.from = null;
    if (!from || from.on < 0 || this.turned) return null;
    const dx = x - from.x, dy = y - from.y, far = Math.max(Math.abs(dx), Math.abs(dy));
    if (far > SLIP && now - from.now < FLICK) {
      menu.at = from.at;
      const along = menu.items[from.on].across ? dx || dy : dy;
      if (Math.abs(dx) > Math.abs(dy) && !menu.items[from.on].across) { menu.at = from.on; return menu.input({ dx: -Math.sign(dx) }); }
      return menu.input({ dy: Math.sign(along) });
    }
    const on = this.over(x, y);
    if (on < 0) return null; // slid off it: they thought better of it
    menu.at = on;
    const { go, turn } = menu.item, { x: left, w } = this.spots[on];
    if (go) return menu.choose();
    turn(x < left + w / 2 ? -1 : 1); // the arrow on that side
    return 'pick';
  }

  cancel() { this.from = null; }
}

export class MenuView {
  constructor(scene, width) {
    this.scene = scene;
    this.mid = width / 2;
    this.bar = scene.add.rectangle(0, 0, 1, 1, 0xffe9a0, 0.13).setOrigin(0).setScrollFactor(0).setVisible(false); // the row a finger is on
    this.heart = scene.add.image(0, 0, 'heart').setTint(0xff3b3b).setScrollFactor(0).setVisible(false);
    this.rows = Array.from({ length: 7 }, (_, i) => {
      const text = scene.text(this.mid, 0);
      const zone = scene.add.zone(this.mid, 0, 130, ROW).setOrigin(0.5, 0).setScrollFactor(0).setInteractive({ useHandCursor: true });
      zone.disableInteractive();
      zone.on('pointermove', (p) => { if (!p.wasTouch && this.menu?.items[i] && scene.menuReady) this.menu.at = i; });
      zone.on('pointerdown', (p) => {
        if (p.wasTouch || !this.menu?.items[i] || !scene.menuReady) return;
        scene.sfx.pick();
        this.menu.choose(i);
      });
      return { text, zone };
    });
    // The finger is asked for anew each time: what it did may have opened another menu, which this touch has nothing to do with.
    const listen = (type, fn) => scene.input.on(type, (p) => { if (p.wasTouch && this.finger && scene.menuReady) this.sound(fn(this.finger, p)); });
    listen('pointerdown', (f, p) => f.down(p.x, p.y, performance.now()));
    listen('pointermove', (f, p) => f.move(p.x, p.y));
    listen('pointerup', (f, p) => (p.wasCanceled ? f.cancel() : f.up(p.x, p.y, performance.now())));
  }

  /** `screen` is for Menu, with `y` for the first row and `x` for their middle if it is not that of the screen, or null to put the menu away. For a finger, `top` is where the room for it begins. */
  open(screen) {
    this.menu = screen && new Menu(screen);
    this.big = this.scene.controls.device === 'touch';
    const spots = screen && this.big ? bands(screen.items, screen.top) : null;
    this.finger = spots && new Finger(this.menu, spots);
    this.spots = spots;
    this.rows.forEach(({ text, zone }, i) => {
      const item = screen?.items[i];
      text.setVisible(!!item);
      if (!item) { zone.disableInteractive(); return; }
      const size = spots && !item.small ? 16 : 8, s = spots?.[i], y = s ? s.y + Math.round((s.h - size) / 2) : item.y ?? screen.y + i * ROW;
      text.setFontSize(size).setPosition(s ? s.x + Math.floor(s.w / 2) : screen.x ?? this.mid, y);
      text.setDropShadow?.(size / 8, size / 8, 0x000000, 0.8);
      zone.setPosition(text.x, s ? s.y : y - 2).setSize(s ? s.w : 130, s ? s.h : ROW).setInteractive();
      zone.input.hitArea.setSize(zone.width, zone.height);
    });
    this.heart.setVisible(!!screen);
    this.bar.setVisible(!!spots);
  }

  input(nav) { this.sound(this.menu?.input(nav)); }

  sound(did) {
    if (did === 'move') this.scene.sfx.tick();
    else if (did) this.scene.sfx.pick();
  }

  draw(now) {
    if (!this.menu) return;
    this.menu.items.forEach(({ text }, i) => {
      const row = this.rows[i].text;
      row.setText(typeof text === 'function' ? text() : text).setTint(i === this.menu.at ? 0xffe9a0 : 0xffffff);
      if (i !== this.menu.at) return;
      const n = row.fontSize / 8;
      this.heart.setVisible(!(this.spots && (this.menu.item.across || (this.menu.item.spot && !this.menu.item.small)))); // no room for it there, and the bar says enough
      this.heart.setPosition(Math.round(row.x - row.width / 2) - 10 * (n > 1 ? 1.4 : 1), row.y + 3 * n).setScale((now % 900 < 160 ? 1.3 : 1) * (n > 1 ? 1.5 : 1));
      if (this.spots) { const s = this.spots[i]; this.bar.setPosition(s.x, s.y).setSize(s.w, s.h); }
    });
  }
}
