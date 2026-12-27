import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useScroll } from "../../hooks/motion.js";
import { lockScroll } from "../../motion/smoothScroll.js";
import Icon from "../ui/Icon.jsx";
import SoundToggle from "../chrome/SoundToggle.jsx";
import StrikeMark from "../chrome/StrikeMark.jsx";
import { useLiveStatus } from "./shared.jsx";

/** The public site, in the order someone would explore it. One list for the bar, the phone menu and the footer. */
export const PUBLIC_LINKS = [
  { to: "/monsters", label: "Monsters" },
  { to: "/practice", label: "Practice" },
  { to: "/demo", label: "Demo" },
  { to: "/story", label: "Story" },
  { to: "/dashboard/guide", label: "Guide" },
  { to: "/about/method", label: "Method" },
];

export function Brand() {
  return <StrikeMark size="nav" />;
}

/**
 * The site's one navigation bar, on every public page.
 *   live     true when the page already knows a session is running; otherwise the bar asks the server itself
 *   overlay  the page starts with a full-screen stage, so the bar floats over it instead of taking its own row
 */
export default function LandingNav({ live, overlay = false }) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const header = useRef(null);
  const bar = useRef(null);
  const menuBtn = useRef(null);
  const menu = useRef(null);
  const status = useLiveStatus();
  const isLive = Boolean(live) || status?.state === "live";

  useScroll((y) => {
    header.current?.classList.toggle("is-scrolled", y > 12);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
  });

  useEffect(() => setOpen(false), [pathname]);

  // The phone menu covers the page: the page behind stops scrolling, Escape closes it, and Tab stays inside.
  useEffect(() => {
    if (!open) return undefined;
    lockScroll(true);
    const items = () => [menuBtn.current, ...(menu.current?.querySelectorAll("a, button") || [])].filter(Boolean);
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        menuBtn.current?.focus();
      } else if (e.key === "Tab") {
        const list = items();
        const first = list[0];
        const last = list[list.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    const wide = window.matchMedia("(min-width: 1024px)");
    const onWide = () => wide.matches && setOpen(false);
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      lockScroll(false);
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [open]);

  const current = (to) => (pathname.startsWith(to) ? "page" : undefined);

  return (
    <header ref={header} className={`nav ${overlay ? "nav--overlay" : ""} ${open ? "is-open" : ""}`}>
      <div className="nav-bar">
        <Link to="/" className="nav-home" aria-label="STRIKEFIT, home">
          <Brand />
        </Link>
        <nav aria-label="Site" className="nav-links">
          {PUBLIC_LINKS.map(({ to, label }) => (
            <Link key={to} to={to} aria-current={current(to)}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="nav-end">
          <SoundToggle />
          <Link to="/dashboard/live" className={`nav-live ${isLive ? "is-live" : ""}`}>
            <span className="nav-live-dot" aria-hidden />
            {isLive ? "Live now" : "Live Arena"}
          </Link>
          <Link to="/dashboard" className="strike-btn strike-btn--sm nav-cta">
            <span>Dashboard</span>
          </Link>
          <button ref={menuBtn} type="button" className="nav-menu-btn" aria-expanded={open} aria-controls="site-menu" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen((v) => !v)}>
            <Icon name={open ? "x" : "menu"} className="h-6 w-6" />
          </button>
        </div>
      </div>
      <div className="nav-progress" ref={bar} aria-hidden />
      <div id="site-menu" ref={menu} className="nav-sheet" hidden={!open}>
        <nav aria-label="Site menu">
          {PUBLIC_LINKS.map(({ to, label }, i) => (
            <Link key={to} to={to} aria-current={current(to)} onClick={() => setOpen(false)} style={{ "--i": i }}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="nav-sheet-foot">
          <Link to="/dashboard" className="strike-btn" onClick={() => setOpen(false)}>
            <span>Open the dashboard</span>
          </Link>
          <Link to="/dashboard/live" className="line-btn" onClick={() => setOpen(false)}>
            <span>{isLive ? "Watch the live fight" : "Live Arena"}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
