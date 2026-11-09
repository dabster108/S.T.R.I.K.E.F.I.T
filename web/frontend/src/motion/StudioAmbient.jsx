import { useEffect, useRef } from "react";
import { prefersReducedMotion, calmStore } from "../hooks/motion.js";

// A fixed, full-viewport canvas: three soft colour fields drift slowly (Giallo / Hamol-style ambient motion)
// without Three.js. One rAF loop, paused when the tab is hidden, off when reduced motion or Calm mode.
// Sits behind every page at z-index 0; pointer-events none.

const ORBS = [
  { hue: 214, x: 0.22, y: 0.35, r: 0.42, sx: 0.11, sy: 0.09, sp: 0.42 },
  { hue: 330, x: 0.78, y: 0.55, r: 0.36, sx: 0.08, sy: 0.1, sp: 0.55 },
  { hue: 188, x: 0.5, y: 0.72, r: 0.28, sx: 0.09, sy: 0.07, sp: 0.38 },
];

export default function StudioAmbient() {
  const canvas = useRef(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return undefined;
    const root = document.documentElement;
    let alive = true;
    let raf = 0;
    let reduced = prefersReducedMotion();
    const ctx = el.getContext("2d", { alpha: true });
    if (!ctx) return undefined;

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      el.width = Math.floor(w * dpr);
      el.height = Math.floor(h * dpr);
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h };
    };

    let dim = size();

    const paint = (t) => {
      if (!alive || reduced || document.hidden) return;
      const { w, h } = dim;
      ctx.clearRect(0, 0, w, h);
      const sec = t * 0.001;
      for (const o of ORBS) {
        const cx = (o.x + Math.sin(sec * o.sp) * o.sx) * w;
        const cy = (o.y + Math.cos(sec * o.sp * 1.1) * o.sy) * h;
        const rad = o.r * Math.min(w, h);
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        g.addColorStop(0, `hsla(${o.hue}, 72%, 58%, 0.14)`);
        g.addColorStop(0.45, `hsla(${o.hue}, 70%, 55%, 0.05)`);
        g.addColorStop(1, "hsla(0, 0%, 50%, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(paint);
    };

    const loop = (t) => {
      if (reduced) {
        ctx.clearRect(0, 0, dim.w, dim.h);
        return;
      }
      paint(t);
    };

    const onResize = () => {
      dim = size();
    };
    const onVis = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else if (!reduced && !raf) raf = requestAnimationFrame(loop);
    };
    const apply = () => {
      reduced = prefersReducedMotion();
      root.classList.toggle("studio-ambient-off", reduced);
      cancelAnimationFrame(raf);
      raf = 0;
      if (!reduced && !document.hidden) raf = requestAnimationFrame(loop);
    };

    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVis);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    mq.addEventListener("change", apply);
    const unsub = calmStore.subscribe(apply);
    apply();

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVis);
      mq.removeEventListener("change", apply);
      unsub();
    };
  }, []);

  return <canvas ref={canvas} className="studio-ambient" aria-hidden="true" />;
}
