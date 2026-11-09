import { useEffect, useRef, useState } from "react";
import Icon from "../ui/Icon.jsx";
import { useReducedMotion } from "../../hooks/motion.js";

// Shows a "jump to top" prompt when the visitor starts scrolling upward from deep in the landing.
// It drops in from the top and auto-hides unless the user is still moving upward.
export default function ScrollUpPrompt() {
  const reduced = useReducedMotion();
  const [show, setShow] = useState(false);
  const hideTimer = useRef(null);

  useEffect(() => {
    let lastY = window.scrollY;
    const clearHide = () => {
      if (hideTimer.current) {
        clearTimeout(hideTimer.current);
        hideTimer.current = null;
      }
    };
    const scheduleHide = () => {
      clearHide();
      hideTimer.current = setTimeout(() => setShow(false), 1800);
    };
    const onScroll = () => {
      const y = window.scrollY;
      const goingUp = y < lastY - 14;
      const goingDown = y > lastY + 8;
      if (y < 320) {
        setShow(false);
      } else if (goingUp) {
        setShow(true);
        scheduleHide();
      } else if (goingDown) {
        setShow(false);
      }
      lastY = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    const onKey = (e) => {
      if (e.key === "Escape") setShow(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKey);
      clearHide();
    };
  }, []);

  const goTop = () => {
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    setShow(false);
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className={`scroll-up-prompt fixed left-1/2 top-[calc(var(--nav-h)+0.6rem)] z-50 -translate-x-1/2 ${show ? "is-on" : ""}`}
      aria-hidden={!show}
    >
      <button
        type="button"
        onClick={goTop}
        aria-label="Back to top"
        data-cursor-text="Top"
        className="press inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface)]/95 px-3.5 py-1.5 text-xs font-bold text-[var(--ink)] shadow-[var(--shadow-lift)] backdrop-blur"
      >
        <Icon name="arrowUp" className="h-3.5 w-3.5" strokeWidth={2.4} />
        Back to top
      </button>
    </div>
  );
}
