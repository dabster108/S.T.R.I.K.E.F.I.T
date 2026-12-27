// The landing page's "swing with your pointer": finds swings in a stream of pointer positions, without a button press.
// Pure (no DOM), unit tested in pointerSwing.test.js. The pixel scale is the practice page's (lib/practice.js DRAG), and the
// damage shown beside it comes from lib/game.js, so the hero, /practice and the game agree. Every speed is an ESTIMATE.
import { DRAG, clampSpeed } from "./practice.js";

export const POINTER_SWING = { openAt: 1.2, closeAt: 0.7, minPx: 90, maxGapMs: 90, cooldownMs: 180 };

export function createPointerSwing(options = {}) {
  const o = { ...DRAG, ...POINTER_SWING, ...options };
  let pts = [];
  let open = false;
  let peak = 0;
  let travel = 0;
  let quietUntil = 0;
  const reset = () => {
    pts = [];
    open = false;
    peak = 0;
    travel = 0;
  };
  const close = (t, at) => {
    const swing = travel >= o.minPx ? { speed: clampSpeed(peak), x: at.x, y: at.y } : null;
    open = false;
    peak = 0;
    travel = 0;
    if (swing) quietUntil = t + o.cooldownMs;
    return swing;
  };
  return {
    reset,
    get open() {
      return open;
    },
    /** One pointer sample { t (ms), x, y }. Returns { speed, swing }: the speed now (m/s), and the finished swing or null. */
    push({ t, x, y }) {
      const last = pts[pts.length - 1];
      if (last && t - last.t > o.maxGapMs) {
        // the pointer rested (or left): whatever was open ends where it was last seen
        const swing = open ? close(t, last) : null;
        pts = [{ t, x, y }];
        return { speed: 0, swing };
      }
      pts.push({ t, x, y });
      while (pts.length > 2 && t - pts[0].t > o.spanMs) pts.shift();
      const from = pts[0];
      const dt = (t - from.t) / 1000;
      const speed = dt > 0 ? Math.hypot(x - from.x, y - from.y) / dt / o.pxPerMetre : 0;
      if (!open && speed >= o.openAt && t >= quietUntil) {
        open = true;
        travel = 0;
        peak = 0;
      }
      if (!open) return { speed, swing: null };
      if (last) travel += Math.hypot(x - last.x, y - last.y);
      peak = Math.max(peak, speed);
      return { speed, swing: speed < o.closeAt ? close(t, { x, y }) : null };
    },
    /** The pointer stopped sending samples: end an open swing. */
    end(t) {
      const last = pts[pts.length - 1];
      const swing = open && last ? close(t, last) : null;
      pts = [];
      return swing;
    },
  };
}
