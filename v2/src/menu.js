// Arcade menus: a short list, a cursor, and one button to choose.
// `Menu` is only the choosing. `MenuView` draws it, and listens for a mouse or a finger.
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

export class MenuView {
  constructor(scene, width) {
    this.scene = scene;
    this.mid = width / 2;
    this.heart = scene.add.image(0, 0, 'heart').setTint(0xff3b3b).setScrollFactor(0).setVisible(false);
    this.rows = Array.from({ length: 6 }, (_, i) => {
      const text = scene.text(this.mid, 0);
      const zone = scene.add.zone(this.mid, 0, 130, ROW).setOrigin(0.5, 0).setScrollFactor(0).setInteractive({ useHandCursor: true });
      zone.disableInteractive();
      zone.on('pointermove', () => { if (this.menu?.items[i] && scene.menuReady) this.menu.at = i; });
      zone.on('pointerdown', () => {
        if (!this.menu?.items[i] || !scene.menuReady) return;
        scene.sfx.pick();
        this.menu.choose(i);
      });
      return { text, zone };
    });
  }

  /** `screen` is for Menu, with `y` for the first row, or null to put the menu away. */
  open(screen) {
    this.menu = screen && new Menu(screen);
    this.rows.forEach(({ text, zone }, i) => {
      const item = screen?.items[i];
      text.setVisible(!!item);
      if (!item) { zone.disableInteractive(); return; }
      const y = item.y ?? screen.y + i * ROW;
      text.setY(y);
      zone.setY(y - 2).setInteractive();
    });
    this.heart.setVisible(!!screen);
  }

  input(nav) {
    const did = this.menu?.input(nav);
    if (did === 'move') this.scene.sfx.tick();
    else if (did) this.scene.sfx.pick();
  }

  draw(now) {
    if (!this.menu) return;
    this.menu.items.forEach(({ text }, i) => {
      const row = this.rows[i].text;
      row.setText(typeof text === 'function' ? text() : text).setTint(i === this.menu.at ? 0xffe9a0 : 0xffffff);
      if (i === this.menu.at) this.heart.setPosition(Math.round(this.mid - row.width / 2) - 10, row.y + 3).setScale(now % 900 < 160 ? 1.3 : 1);
    });
  }
}
