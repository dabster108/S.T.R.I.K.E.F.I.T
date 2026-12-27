import { useCallback, useEffect, useImperativeHandle, useRef } from "react";
import { createPointerSwing } from "../../lib/pointerSwing.js";
import { heatCss } from "../../3d/heat.js";
import { world } from "../../motion/worldState.js";

const LIFE = 340; // ms a piece of the trail lasts

/**
 * Turns the pointer into a blade: a fast pass over `target` draws a trail coloured by its speed (2D canvas, only drawing while
 * there is something to draw) and reports the finished swing. `onSpeed(m/s)` runs on every sample, `onSwing({speed, x, y})` once
 * per swing. `ref.current.demo(speed)` throws one without a pointer (the button beside it, and reduced motion).
 */
export default function SwingLayer({ target, onSwing, onSpeed, handle, still = false }) {
  const canvas = useRef(null);
  const trail = useRef([]);
  const raf = useRef(0);
  const cb = useRef({});
  cb.current = { onSwing, onSpeed };

  const draw = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const x = c.getContext("2d");
    const now = performance.now();
    const dpr = c.width / Math.max(1, c.clientWidth);
    trail.current = trail.current.filter((p) => now - p.t < LIFE);
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.clearRect(0, 0, c.clientWidth, c.clientHeight);
    const pts = trail.current;
    x.globalCompositeOperation = "lighter";
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      if (b.cut) continue;
      const age = (now - b.t) / LIFE;
      const heat = Math.min(1, b.v / 7);
      if (heat < 0.12) continue;
      const w = (3 + heat * 26) * (1 - age) ** 1.4;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const n = Math.hypot(dx, dy) || 1;
      const ox = (-dy / n) * w;
      const oy = (dx / n) * w;
      const wa = (3 + Math.min(1, a.v / 7) * 26) * (1 - (now - a.t) / LIFE) ** 1.4;
      // one flank is the edge, the other fades: a blade's wake rather than a brush stroke
      x.fillStyle = heatCss(0.3 + heat * 0.6, (1 - age) * 0.8);
      x.beginPath();
      x.moveTo(a.x, a.y);
      x.lineTo(b.x, b.y);
      x.lineTo(b.x + ox, b.y + oy);
      x.lineTo(a.x + (ox / w) * wa, a.y + (oy / w) * wa);
      x.fill();
      x.strokeStyle = heatCss(0.55 + heat * 0.45, 1 - age);
      x.lineWidth = 1 + heat * 3.4 * (1 - age);
      x.beginPath();
      x.moveTo(a.x, a.y);
      x.lineTo(b.x, b.y);
      x.stroke();
    }
    raf.current = pts.length ? requestAnimationFrame(draw) : 0;
  }, []);

  const land = useCallback((swing) => {
    const c = canvas.current;
    if (!c || !swing) return;
    world.hitHeat = Math.min(1, swing.speed / 7);
    world.hitX = (swing.x / c.clientWidth) * 2 - 1;
    world.hitY = -((swing.y / c.clientHeight) * 2 - 1);
    world.hits += 1;
    cb.current.onSwing?.(swing);
  }, []);

  useImperativeHandle(
    handle,
    () => ({
      demo(speed) {
        const c = canvas.current;
        if (!c) return;
        const w = c.clientWidth;
        const h = c.clientHeight;
        const end = { x: w * 0.74, y: h * 0.62 };
        if (still) {
          land({ speed, ...end });
          return;
        }
        const from = { x: w * 0.5, y: h * 0.2 };
        const t0 = performance.now();
        const ms = 230;
        const step = () => {
          const now = performance.now();
          const p = Math.min(1, (now - t0) / ms);
          const e = p * p * (3 - 2 * p);
          trail.current.push({ t: now, x: from.x + (end.x - from.x) * e + Math.sin(e * Math.PI) * w * 0.12, y: from.y + (end.y - from.y) * e, v: speed * (0.4 + 0.6 * Math.sin(Math.min(1, p * 1.15) * Math.PI)), cut: p === 0 });
          if (!raf.current) raf.current = requestAnimationFrame(draw);
          cb.current.onSpeed?.(speed * Math.sin(p * Math.PI));
          if (p < 1) requestAnimationFrame(step);
          else land({ speed, ...end });
        };
        step();
      },
    }),
    [draw, land, still]
  );

  useEffect(() => {
    const el = target.current;
    const c = canvas.current;
    if (!el || !c) return undefined;
    const size = () => {
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      c.width = Math.round(c.clientWidth * dpr);
      c.height = Math.round(c.clientHeight * dpr);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(c);
    if (still) return () => ro.disconnect();

    const swing = createPointerSwing();
    let box = c.getBoundingClientRect();
    let idle = 0;
    const rebox = () => (box = c.getBoundingClientRect());
    const stop = () => {
      const s = swing.end(performance.now());
      cb.current.onSpeed?.(0);
      if (s) land(s);
    };
    const move = (e) => {
      const list = e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e];
      let last = null;
      for (const ev of list) {
        const x = ev.clientX - box.left;
        const y = ev.clientY - box.top;
        const r = swing.push({ t: ev.timeStamp, x, y });
        const prev = trail.current[trail.current.length - 1];
        trail.current.push({ t: performance.now(), x, y, v: r.speed, cut: !prev || performance.now() - prev.t > 60 });
        if (r.swing) land(r.swing);
        last = r;
      }
      world.px = ((e.clientX - box.left) / box.width) * 2 - 1;
      world.py = -(((e.clientY - box.top) / box.height) * 2 - 1);
      if (last) cb.current.onSpeed?.(last.speed);
      if (!raf.current) raf.current = requestAnimationFrame(draw);
      clearTimeout(idle);
      idle = setTimeout(stop, 110);
    };
    const leave = () => {
      clearTimeout(idle);
      stop();
      swing.reset();
    };
    const down = () => {
      rebox();
      swing.reset();
      trail.current = [];
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerenter", rebox);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("pointercancel", leave);
    window.addEventListener("scroll", rebox, { passive: true });
    return () => {
      ro.disconnect();
      clearTimeout(idle);
      cancelAnimationFrame(raf.current);
      raf.current = 0;
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointerenter", rebox);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("pointercancel", leave);
      window.removeEventListener("scroll", rebox);
    };
  }, [target, draw, land, still]);

  return <canvas ref={canvas} className="swing-layer" aria-hidden />;
}
