// What the landing page's DOM tells its 3D world, without a React render: plain mutable numbers read once per frame.
export const world = {
  px: 0, // pointer, -1..1
  py: 0,
  hits: 0, // counts up on every pointer swing that lands; the scene reacts when it changes
  hitHeat: 0, // 0..1, how hard the last one was
  hitX: 0, // where it landed, -1..1
  hitY: 0,
};

// The three acts share one sticky stage. Lengths are in screens of scrolling: one screen to leave the hero, then the pinned
// stretches, with one screen to travel between them.
export const FORCE_LEN = 2.4;
export const ARMORY_LEN = 3.3;
const FORCE_AT = 1;
const ARMORY_AT = FORCE_AT + FORCE_LEN + 1;
const clamp01 = (v) => Math.min(1, Math.max(0, v));

/** Scroll position (in screens) -> how far along each act is, 0..1. */
export function actsAt(t) {
  return {
    leave: clamp01(t), // out of the hero
    force: clamp01((t - FORCE_AT) / FORCE_LEN),
    travel: clamp01(t - FORCE_AT - FORCE_LEN), // force -> armory
    armory: clamp01((t - ARMORY_AT) / ARMORY_LEN),
  };
}

/** Armory progress 0..1 -> station 0..3 as a float that rests on each whole number. */
export function stationAt(p, n = 4) {
  const x = clamp01(p) * (n - 1);
  const i = Math.min(n - 2, Math.floor(x));
  const f = x - i;
  const e = clamp01((f - 0.28) / 0.44);
  return i + e * e * (3 - 2 * e);
}
/** The scroll (0..1 of the armory act) where station i rests. */
export const stationScroll = (i, n = 4) => i / (n - 1);

/** Force progress -> swing speed 0..8 m/s; holds at the top for a moment before the act ends. */
export const speedAt = (p) => 8 * clamp01(p / 0.86);
