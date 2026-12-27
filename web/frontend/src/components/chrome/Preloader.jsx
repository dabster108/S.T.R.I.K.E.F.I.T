import { useEffect, useRef } from "react";
import gsap from "gsap";
import { useUiStore } from "../../store/ui.js";
import { lockScroll } from "../../motion/smoothScroll.js";
import { prefersReducedMotion } from "../../hooks/motion.js";
import { preloadLandingAssets } from "../../lib/preloadLanding.js";
import { SWING_SPEED_CAP } from "../../lib/game.js";

/**
 * The first second of the first visit: a swing charging from 0 to the game's 8 m/s cap, while the portraits download.
 * Any click or key skips it, reduced motion and Calm mode never see it, and a timer ends it even if something stalls.
 */
export default function Preloader() {
  const done = useUiStore((s) => s.preloaderDone);
  const setDone = useUiStore((s) => s.setPreloaderDone);
  const root = useRef(null);
  const read = useRef(null);

  useEffect(() => {
    if (done) return undefined;
    preloadLandingAssets();
    if (prefersReducedMotion()) {
      setDone(true);
      return undefined;
    }
    lockScroll(true);
    const finish = () => {
      lockScroll(false);
      setDone(true);
    };
    const failsafe = window.setTimeout(finish, 2600);
    const v = { p: 0 };
    const tl = gsap.timeline({ onComplete: finish });
    tl.to(v, {
      p: 1,
      duration: 0.95,
      ease: "power2.in",
      onUpdate: () => {
        root.current?.style.setProperty("--p", v.p * 1.3);
        if (read.current) read.current.textContent = (v.p * SWING_SPEED_CAP).toFixed(1);
      },
    }).to(root.current, { xPercent: 100, duration: 0.5, ease: "power4.in" }, "+=0.08");
    window.addEventListener("keydown", finish, { once: true });
    return () => {
      window.clearTimeout(failsafe);
      window.removeEventListener("keydown", finish);
      lockScroll(false);
      tl.kill();
    };
  }, [done, setDone]);

  if (done) return null;
  return (
    <div
      ref={root}
      className="sf-preloader"
      role="status"
      aria-label="Loading"
      onClick={() => {
        lockScroll(false);
        setDone(true);
      }}
    >
      <p className="sf-preloader-read" aria-hidden>
        <span ref={read} className="sf-preloader-count">
          0.0
        </span>
        <small>m/s</small>
      </p>
    </div>
  );
}
