import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useUiStore } from "../../store/ui.js";
import { lockScroll } from "../../motion/smoothScroll.js";
import { prefersReducedMotion } from "../../hooks/motion.js";
import { HEART_PATH, HEART_VIEWBOX } from "../../motion/heartPath.js";

export default function Preloader() {
  const done = useUiStore((s) => s.preloaderDone);
  const setDone = useUiStore((s) => s.setPreloaderDone);
  const [pct, setPct] = useState(0);
  const [phase, setPhase] = useState("count"); // count | heart | brand | out
  const root = useRef(null);
  const pathRef = useRef(null);
  const brandRef = useRef(null);

  const finish = () => {
    setDone(true);
    lockScroll(false);
  };

  useEffect(() => {
    if (done) return undefined;
    lockScroll(true);

    // Always escape hatch — never leave the page stuck on 000.
    const failsafe = window.setTimeout(finish, 4500);

    if (prefersReducedMotion()) {
      setPct(100);
      finish();
      window.clearTimeout(failsafe);
      return undefined;
    }

    const obj = { v: 0 };
    const tl = gsap.timeline({
      onComplete: () => {
        window.clearTimeout(failsafe);
        finish();
      },
    });

    tl.to(obj, {
      v: 100,
      duration: 1.4,
      ease: "power2.inOut",
      onUpdate: () => setPct(Math.round(obj.v)),
    });

    tl.add(() => setPhase("heart"), "+=0.05");

    // Path may be null on first tick in Strict Mode — guard.
    tl.add(() => {
      const path = pathRef.current;
      if (!path) return;
      gsap.fromTo(
        path,
        { strokeDashoffset: 1 },
        { strokeDashoffset: 0, duration: 1.0, ease: "power2.inOut" }
      );
    }, "+=0.05");

    tl.add(() => setPhase("brand"), "+=1.1");
    tl.add(() => {
      if (!brandRef.current) return;
      gsap.fromTo(
        brandRef.current,
        { y: 40, opacity: 0, scale: 0.96 },
        { y: 0, opacity: 1, scale: 1, duration: 0.65, ease: "power3.out" }
      );
    }, "-=0.05");

    tl.to(
      root.current,
      {
        clipPath: "inset(0% 0% 100% 0%)",
        duration: 0.85,
        ease: "power4.inOut",
      },
      "+=0.45"
    );

    return () => {
      window.clearTimeout(failsafe);
      tl.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, setDone]);

  if (done) return null;

  return (
    <div
      ref={root}
      className="sf-preloader"
      role="status"
      aria-live="polite"
      aria-label="Loading experience"
      onClick={finish}
      onKeyDown={(e) => e.key === "Enter" && finish()}
      tabIndex={0}
      title="Click to skip"
    >
      {phase === "count" && (
        <>
          <p className="sf-mono sf-preloader-label">YOUR EXPERIENCE IS LOADING</p>
          <p className="sf-preloader-count">{String(pct).padStart(3, "0")}</p>
        </>
      )}

      <svg
        className={`sf-preloader-heart ${phase === "heart" || phase === "brand" ? "is-on" : ""}`}
        viewBox={HEART_VIEWBOX}
        aria-hidden
      >
        <path
          ref={pathRef}
          d={HEART_PATH}
          fill="none"
          stroke="var(--strike)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength="1"
          style={{ strokeDasharray: 1, strokeDashoffset: 1 }}
        />
      </svg>

      <p ref={brandRef} className={`sf-preloader-brand ${phase === "brand" || phase === "out" ? "is-on" : ""}`}>
        STRIKEFIT
      </p>
    </div>
  );
}
