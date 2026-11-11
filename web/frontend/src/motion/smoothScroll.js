import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { useUiStore } from "../store/ui.js";
import { audio } from "../audio/engine.js";

gsap.registerPlugin(ScrollTrigger);

let lenis;
let tickerFn;
let lastY = 0;
let lastT = 0;

export function getLenis() {
  return lenis;
}

export function startSmoothScroll({ enabled = true } = {}) {
  stopSmoothScroll();
  if (!enabled || typeof window === "undefined") return null;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;

  lenis = new Lenis({
    lerp: 0.085,
    wheelMultiplier: 0.9,
    smoothWheel: true,
    syncTouch: false,
  });

  lenis.on("scroll", ({ scroll, velocity }) => {
    ScrollTrigger.update();
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    useUiStore.getState().setScroll(scroll / max, velocity);
    audio.setFilterFromVelocity(velocity);
    document.documentElement.style.setProperty("--sf-skew", `${Math.max(-2, Math.min(2, velocity * 0.08)).toFixed(3)}deg`);
    document.documentElement.dataset.scroll = String(Math.round(scroll));
  });

  tickerFn = (time) => {
    lenis?.raf(time * 1000);
  };
  gsap.ticker.add(tickerFn);
  gsap.ticker.lagSmoothing(0);
  document.documentElement.classList.add("lenis", "lenis-scrolling");

  return lenis;
}

export function stopSmoothScroll() {
  if (tickerFn) gsap.ticker.remove(tickerFn);
  tickerFn = undefined;
  lenis?.destroy();
  lenis = undefined;
  document.documentElement.classList.remove("lenis", "lenis-scrolling");
  document.documentElement.style.removeProperty("--sf-skew");
}

export function scrollToTop(immediate = false) {
  if (lenis) lenis.scrollTo(0, { immediate, duration: immediate ? 0 : 1.2 });
  else window.scrollTo({ top: 0, behavior: immediate ? "auto" : "smooth" });
}

/** Immediate jump for README GIF capture (`?readmeCapture=1`). */
export function captureScrollTo(y) {
  const top = Math.max(0, Math.round(y));
  if (lenis) lenis.scrollTo(top, { immediate: true });
  else window.scrollTo({ top, behavior: "instant" });
  ScrollTrigger.update();
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  useUiStore.getState().setScroll(top / max, 0);
}

export function lockScroll(lock) {
  if (lock) {
    document.documentElement.classList.add("sf-scroll-lock");
    lenis?.stop();
  } else {
    document.documentElement.classList.remove("sf-scroll-lock");
    lenis?.start();
  }
}

/** Measure velocity for HUD coordinates jitter without Lenis (dashboard). */
export function sampleNativeVelocity() {
  const now = performance.now();
  const y = window.scrollY;
  const dt = Math.max(16, now - lastT);
  const v = (y - lastY) / dt;
  lastY = y;
  lastT = now;
  return v;
}
