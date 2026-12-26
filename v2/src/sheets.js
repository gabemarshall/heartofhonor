// The drawings of the moves are packed tightly: the empty space round each one is cut away, and drawings that are the same are kept once.
// moves.json says where each one is and where it belongs in its 64x44 frame, so that everything else can go on asking for frame 0 to 1235.
//
// For each sheet: `views` is a list of [x, y, width, height, left, top], where to find it and where it goes, and `frames` says which
// view each frame shows. Written by scripts/draw_knights.py.

/** Tells Phaser where the frames are in a packed sheet. `mirror`: the art faces left. */
export function cut(texture, { views, frames }, { width, height }, { mirror = false } = {}) {
  const made = [];
  frames.forEach((v, i) => {
    if (made[v]) { texture.frames[i] = made[v]; return; } // the same drawing, under another number
    const [x, y, w, h, left, top] = views[v];
    made[v] = texture.add(i, 0, x, y, w, h);
    made[v].setTrim(width, height, mirror ? width - left - w : left, top, w, h);
  });
}

/** Copies a frame onto a canvas, with the frame's corner at `x`, `y`. */
export function copy(c, { source, cutX, cutY, cutWidth, cutHeight, x: left, y: top }, x, y) {
  c.drawImage(source.image, cutX, cutY, cutWidth, cutHeight, x + left, y + top, cutWidth, cutHeight);
}
