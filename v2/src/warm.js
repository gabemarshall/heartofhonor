// The graphics card is given a small program for each way of drawing: one for shapes, and one for every number of pictures that can be drawn at a stroke. Phaser
// builds each the first time it is wanted, which on a phone may hold everything up for a tenth of a second or more. In the middle of a fight online that stops
// both players and everybody watching, so they are all wanted here, one at a time, while there is only a title to look at.
const EVERY = 5; // frames between one and the next
const AWAY = -40;

export function warm(scene) {
  const { renderer, textures, add, sys: { events } } = scene;
  if (!renderer.gl) return;
  const most = renderer.maxTextures, keys = Array.from({ length: most }, (_, i) => `warm_${i}`);
  let frame = 0, n = 0, out = [];
  keys.forEach((k) => textures.createCanvas(k, 1, 1).refresh());
  const next = () => {
    if (frame++ % EVERY) return;
    out.forEach((o) => o.destroy());
    if (++n > most) {
      events.off('preupdate', next);
      keys.forEach((k) => textures.remove(k));
      return;
    }
    // Out of sight, with a plain box either side of the pictures to keep them out of anybody else's stroke.
    const box = () => add.rectangle(AWAY, AWAY, 1, 1, 0);
    out = [box(), ...keys.slice(0, n).map((k) => add.image(AWAY, AWAY, k)), box(), ...(n === 1 ? [add.circle(AWAY, AWAY, 4, 0).setStrokeStyle(1, 0), box()] : [])];
  };
  events.on('preupdate', next);
}
