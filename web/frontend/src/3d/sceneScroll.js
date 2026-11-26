// Scroll values for the 3D scenes. Plain functions (no React), cheap enough to call from useFrame.

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/** 0 at the top of the page, 1 once the first screen has scrolled away. */
export function heroScroll() {
  if (typeof window === "undefined") return 0;
  return clamp01(window.scrollY / Math.max(1, window.innerHeight * 0.95));
}

/**
 * Where a canvas sits in the viewport: -1 when it is entering at the bottom, 0 when centred, +1 when leaving at the top.
 * Used to turn a model as it scrolls past.
 */
export function viewportOffset(el) {
  if (!el || typeof window === "undefined") return 0;
  const r = el.getBoundingClientRect();
  const centre = r.top + r.height / 2;
  return Math.max(-1.2, Math.min(1.2, (centre / Math.max(1, window.innerHeight) - 0.5) * 2));
}

/** Frame-rate independent smoothing toward a target. */
export const damp = (current, target, lambda, dt) => current + (target - current) * (1 - Math.exp(-lambda * dt));
