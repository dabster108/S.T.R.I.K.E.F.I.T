import { useEffect, useRef } from "react";
import { prefersReducedMotion, calmStore } from "../hooks/motion.js";

// Layers-of-Time-style lens: a hollow ring at the pointer, two lagging “shadow” rings behind it (soft blur + lower opacity),
// and a filled center only when hovering links. mix-blend-mode: difference on the stack so it inverts over greige and ink alike.

const FINE = "(hover: hover) and (pointer: fine)";
const INTERACTIVE = 'a, button, [role="button"], summary, label, [data-cursor]';
const NATIVE = 'input, textarea, select, [contenteditable="true"]';
const LAG = [0.38, 0.18, 0.09, 0.045]; /* lens, shadow A, shadow B, ghost — longer trail on fast moves */

export default function Cursor() {
  const nodes = useRef([]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia(FINE).matches) return undefined;
    const parts = nodes.current.filter(Boolean);
    if (parts.length < 4) return undefined;
    const [lens, shA, shB, ghost] = parts;
    const label = lens.querySelector(".cur-label");
    const root = document.documentElement;

    let enabled = !prefersReducedMotion();
    let on = false;
    let hidden = true;
    let x = 0;
    let y = 0;
    const px = LAG.map(() => ({ x: 0, y: 0 }));
    let raf = 0;
    let state = "";
    let text = "";

    const setClass = (el, cls, onOff) => el.classList.toggle(cls, onOff);
    const setAll = (cls, onOff) => parts.forEach((p) => setClass(p, cls, onOff));

    const applyEnabled = () => {
      enabled = !prefersReducedMotion();
      root.classList.toggle("has-cursor", enabled && on && !hidden);
      if (!enabled) setAll("is-on", false);
    };

    const frame = () => {
      raf = 0;
      let moving = false;
      for (let i = 0; i < LAG.length; i++) {
        const k = LAG[i];
        px[i].x += (x - px[i].x) * k;
        px[i].y += (y - px[i].y) * k;
        parts[i].style.transform = `translate3d(${px[i].x.toFixed(2)}px, ${px[i].y.toFixed(2)}px, 0)`;
        if (Math.abs(x - px[i].x) > 0.2 || Math.abs(y - px[i].y) > 0.2) moving = true;
      }
      if (moving) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const retarget = (target) => {
      const el = target instanceof Element ? target : null;
      const native = el?.closest(NATIVE);
      if (native) {
        if (!hidden) {
          hidden = true;
          setAll("is-hidden", true);
          root.classList.remove("has-cursor");
        }
        return;
      }
      if (hidden && on) {
        hidden = false;
        setAll("is-hidden", false);
        if (enabled) root.classList.add("has-cursor");
      }
      const hit = el?.closest(INTERACTIVE);
      const t = hit?.getAttribute("data-cursor-text") || hit?.closest("[data-cursor-text]")?.getAttribute("data-cursor-text") || "";
      const next = t ? "text" : hit ? "hover" : "";
      if (next !== state || t !== text) {
        state = next;
        text = t;
        setClass(lens, "is-hover", state === "hover");
        setClass(lens, "is-text", state === "text");
        if (label) label.textContent = t;
      }
    };

    const move = (e) => {
      if (!enabled) return;
      x = e.clientX;
      y = e.clientY;
      if (!on) {
        on = true;
        for (let i = 0; i < LAG.length; i++) {
          px[i].x = x;
          px[i].y = y;
          parts[i].style.transform = `translate3d(${x}px, ${y}px, 0)`;
        }
        setAll("is-on", true);
      }
      if (hidden) {
        hidden = false;
        setAll("is-hidden", false);
        root.classList.add("has-cursor");
      }
      retarget(e.target);
      kick();
    };

    const leave = (e) => {
      if (e.relatedTarget) return;
      hidden = true;
      setAll("is-hidden", true);
      root.classList.remove("has-cursor");
    };
    const down = () => setClass(lens, "is-down", true);
    const up = () => setClass(lens, "is-down", false);
    const key = (e) => {
      if (e.key !== "Tab" || hidden) return;
      hidden = true;
      setAll("is-hidden", true);
      root.classList.remove("has-cursor");
    };
    const blur = () => {
      hidden = true;
      setAll("is-hidden", true);
      root.classList.remove("has-cursor");
    };

    const over = (e) => {
      if (on) retarget(e.target);
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerover", over, { passive: true });
    document.addEventListener("pointerout", leave);
    document.addEventListener("pointerdown", down, { passive: true });
    document.addEventListener("pointerup", up, { passive: true });
    document.addEventListener("keydown", key, true);
    window.addEventListener("blur", blur);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    mq.addEventListener("change", applyEnabled);
    const unsub = calmStore.subscribe(applyEnabled);
    applyEnabled();

    return () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerout", leave);
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("keydown", key, true);
      window.removeEventListener("blur", blur);
      mq.removeEventListener("change", applyEnabled);
      unsub();
      if (raf) cancelAnimationFrame(raf);
      root.classList.remove("has-cursor");
    };
  }, []);

  const bind = (i) => (el) => {
    nodes.current[i] = el;
  };

  return (
    <div className="cur-stack" aria-hidden="true">
      <div ref={bind(0)} className="cur cur-lens">
        <MotionRing />
      </div>
      <div ref={bind(1)} className="cur cur-shade-a">
        <MotionRing ghost />
      </div>
      <div ref={bind(2)} className="cur cur-shade-b">
        <MotionRing ghost />
      </div>
      <div ref={bind(3)} className="cur cur-ghost">
        <MotionRing ghost wide />
      </div>
    </div>
  );
}

function MotionRing({ ghost, wide }) {
  return (
    <div className={`cur-ring${ghost ? " cur-ring-ghost" : ""}${wide ? " cur-ring-wide" : ""}`}>
      {!ghost && <span className="cur-label" />}
    </div>
  );
}
