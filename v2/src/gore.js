// Blood, and lately vegetables, that stay on the grass. (Stains on the knights are in the sprite sheets.)

const REDS = ['#c41f1f', '#a01616', '#7d1010'];

/** Blood on the ground. It builds up over a match. */
export class Ground {
  constructor(scene, left, w, groundY) {
    this.left = left;
    this.w = w;
    this.tex = scene.textures.createCanvas('bloodied', w, 5);
    this.img = scene.add.image(left, groundY - 1, 'bloodied').setOrigin(0);
  }

  drop(x, spread = 0, dyes = REDS) {
    const px = Math.round(x - this.left + (Math.random() - 0.5) * 2 * spread);
    const c = this.tex.getContext();
    c.fillStyle = dyes[Math.floor(Math.random() * dyes.length)];
    c.fillRect(px, Math.floor(Math.random() * Math.random() * 5), 1 + Math.round(Math.random()), 1);
    this.dirty = true;
  }

  splash(x, n, spread, dyes) {
    for (let i = 0; i < n; i++) this.drop(x, spread * Math.random(), dyes);
  }

  clear() {
    this.tex.getContext().clearRect(0, 0, this.w, 5);
    this.dirty = true;
  }

  flush() {
    if (this.dirty) this.tex.refresh();
    this.dirty = false;
  }
}
