import { useEffect, useRef } from "react";
import { prefersReducedMotion, calmStore } from "../hooks/motion.js";
import { audio } from "../audio/engine.js";
import { useUiStore } from "../store/ui.js";

const FINE = "(hover: hover) and (pointer: fine)";
const INTERACTIVE = 'a, button, [role="button"], summary, label, [data-cursor], input[type="range"]';
const NATIVE = 'input:not([type="range"]), textarea, select, [contenteditable="true"]';

export default function StrikeCursor() {
  const ring = useRef(null);
  const label = useRef(null);

  useEffect(() => {
    if (!window.matchMedia(FINE).matches) return undefined;
    const el = ring.current;
    const lab = label.current;
    if (!el) return undefined;
    const root = document.documentElement;
    let enabled = !prefersReducedMotion();
    let x = 0;
    let y = 0;
    let rx = 0;
    let ry = 0;
    let raf = 0;
    let on = false;
    let hidden = true;
    let lastHover = null;

    const apply = () => {
      enabled = !prefersReducedMotion();
      root.classList.toggle("has-cursor", enabled && on && !hidden);
      if (!enabled) el.classList.remove("is-on");
    };

    const frame = () => {
      raf = 0;
      rx += (x - rx) * 0.22;
      ry += (y - ry) * 0.22;
      el.style.transform = `translate3d(${rx.toFixed(2)}px, ${ry.toFixed(2)}px, 0)`;
      if (Math.abs(x - rx) > 0.2 || Math.abs(y - ry) > 0.2) raf = requestAnimationFrame(frame);
    };

    const retarget = (target) => {
      const node = target instanceof Element ? target : null;
      if (node?.closest(NATIVE)) {
        hidden = true;
        el.classList.add("is-hidden");
        root.classList.remove("has-cursor");
        return;
      }
      if (hidden && on) {
        hidden = false;
        el.classList.remove("is-hidden");
        if (enabled) root.classList.add("has-cursor");
      }
      const hit = node?.closest(INTERACTIVE);
      const text = hit?.getAttribute("data-cursor-text") || "";
      el.classList.toggle("is-hover", Boolean(hit));
      el.classList.toggle("is-text", Boolean(text));
      if (lab) lab.textContent = text;
      if (hit && hit !== lastHover && useUiStore.getState().soundOn) {
        audio.hover();
      }
      lastHover = hit || null;
    };

    const move = (e) => {
      if (!enabled) return;
      x = e.clientX;
      y = e.clientY;
      if (!on) {
        on = true;
        rx = x;
        ry = y;
        el.classList.add("is-on");
      }
      if (hidden) {
        hidden = false;
        el.classList.remove("is-hidden");
        root.classList.add("has-cursor");
      }
      retarget(e.target);
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const down = () => {
      el.classList.add("is-down");
      if (useUiStore.getState().soundOn) audio.click();
    };
    const up = () => el.classList.remove("is-down");
    const leave = (e) => {
      if (e.relatedTarget) return;
      hidden = true;
      el.classList.add("is-hidden");
      root.classList.remove("has-cursor");
    };
    const key = (e) => {
      if (e.key !== "Tab") return;
      hidden = true;
      el.classList.add("is-hidden");
      root.classList.remove("has-cursor");
    };

    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerdown", down, { passive: true });
    document.addEventListener("pointerup", up, { passive: true });
    document.addEventListener("pointerout", leave);
    document.addEventListener("keydown", key, true);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    mq.addEventListener("change", apply);
    const unsub = calmStore.subscribe(apply);
    apply();

    return () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointerout", leave);
      document.removeEventListener("keydown", key, true);
      mq.removeEventListener("change", apply);
      unsub();
      if (raf) cancelAnimationFrame(raf);
      root.classList.remove("has-cursor");
    };
  }, []);

  return (
    <div ref={ring} className="sf-cursor" aria-hidden="true">
      <span className="sf-cursor-ring">
        <span className="sf-cursor-dot" />
        <span ref={label} className="sf-cursor-label" />
      </span>
    </div>
  );
}
