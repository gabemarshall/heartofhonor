// The camera, and the planes that slide past each other as it moves.
import { ARENA } from './combat.js';

export const VIEW = 320;             // how wide the picture is
export const WALL = 46;              // how much of the end walls can be seen
const EDGE = 14;                     // a knight at the end of the arena stands this far from the wall
export const WORLD = { left: ARENA.left - EDGE - WALL, right: ARENA.right + EDGE + WALL };
const MIDDLE = (ARENA.left + ARENA.right) / 2;
const REACH = WORLD.right - MIDDLE - VIEW / 2; // furthest the camera goes either way

// How fast each plane goes by, next to the field.
export const PLANES = { sky: 0.06, far: 0.24, town: 0.6 };

/** The stretch of a plane that can ever be seen: [left, width], in that plane's own pixels. */
export function span(plane) {
  const slide = Math.ceil(REACH * PLANES[plane]) + 4;
  return [-slide, VIEW + slide * 2];
}

/** Where the camera's left edge goes next. It eases after the fight, but never lets a fighter out of the picture. */
export function follow(scroll, a, b, ticks) {
  const want = (a + b - VIEW) / 2;
  const eased = scroll + (want - scroll) * (1 - 0.9 ** ticks);
  const kept = Math.max(b - VIEW + 10, Math.min(a - 10, eased));
  return Math.max(-REACH, Math.min(REACH, kept));
}

export class View {
  constructor(scene) {
    this.scene = scene;
    this.planes = {};
    this.exact = this.scroll = 0;
  }

  /** Everything `build` adds to the scene goes on a plane, in the order it was added. */
  plane(name, build) {
    const { children } = this.scene;
    const before = children.list.length;
    const made = build();
    const box = this.planes[name] = this.scene.add.container(0, 0, children.list.slice(before));
    box.rate = PLANES[name];
    return made;
  }

  /** `cut` jumps straight there. Returns true after a jump, so others can jump too. */
  follow(a, b, ticks, cut) {
    const before = this.exact;
    this.exact = cut ? follow(0, a, b, 1e4) : follow(before, a, b, ticks);
    this.scroll = Math.round(this.exact);
    this.scene.cameras.main.scrollX = this.scroll;
    // Whole pixels only, so nothing on a plane shimmers against its neighbour.
    for (const box of Object.values(this.planes)) box.x = this.scroll - Math.round(this.scroll * box.rate);
    return Math.abs(this.exact - before) > 50;
  }
}
