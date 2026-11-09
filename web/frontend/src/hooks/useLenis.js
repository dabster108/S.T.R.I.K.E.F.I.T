import { useEffect } from "react";
import { calmStore, prefersReducedMotion } from "./motion.js";

// 4wide-style weighted scroll on the public landing only (Lenis). Dashboard keeps native scroll so tables and sidebars behave normally.
export function useLenis(enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined;
    let lenis;
    let raf = 0;
    let alive = true;
    let reduced = prefersReducedMotion();

    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      lenis?.__anchorOff?.();
      lenis?.destroy();
      lenis = undefined;
      document.documentElement.classList.remove("lenis", "lenis-scrolling");
      delete document.documentElement.dataset.scroll;
    };

    const start = async () => {
      if (reduced || !alive) return;
      const { default: Lenis } = await import("lenis");
      if (!alive || reduced) return;
      lenis = new Lenis({
        duration: 1.35,
        easing: (t) => Math.min(1, 1.001 - 2 ** (-10 * t)),
        smoothWheel: true,
        syncTouch: false,
      });
      lenis.on("scroll", ({ scroll }) => {
        document.documentElement.dataset.scroll = String(Math.round(scroll));
      });
      document.documentElement.classList.add("lenis", "lenis-scrolling");
      const onAnchor = (e) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
        const a = e.target.closest?.('a[href^="#"]');
        if (!a || a.getAttribute("href") === "#" || a.getAttribute("href") === "#top") return;
        const id = a.getAttribute("href").slice(1);
        const target = document.getElementById(id);
        if (!target) return;
        e.preventDefault();
        lenis.scrollTo(target, { offset: -(parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-h")) || 64) - 8 });
      };
      document.addEventListener("click", onAnchor, true);
      lenis.__anchorOff = () => document.removeEventListener("click", onAnchor, true);
      const loop = (t) => {
        lenis.raf(t);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    };

    start();

    const on = () => {
      const next = prefersReducedMotion();
      if (next === reduced) return;
      reduced = next;
      if (reduced) stop();
      else start();
    };
    const onVisibility = () => {
      if (document.hidden) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      } else if (lenis && !raf && !reduced) {
        const loop = (t) => {
          lenis.raf(t);
          raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
      }
    };
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    mq.addEventListener("change", on);
    const unsub = calmStore.subscribe(on);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      alive = false;
      mq.removeEventListener("change", on);
      unsub();
      document.removeEventListener("visibilitychange", onVisibility);
      stop();
    };
  }, [enabled]);
}
