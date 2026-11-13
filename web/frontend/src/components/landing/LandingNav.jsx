import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useScroll } from "../../hooks/motion.js";
import { buttonClass } from "../ui/Button.jsx";
import Icon from "../ui/Icon.jsx";
import StrikeMark from "../chrome/StrikeMark.jsx";

/** Public site links — no Why/Play/Data/FAQ/Practice anchors. */
export const PUBLIC_LINKS = [
  { to: "/", label: "Home", end: true },
  { to: "/monsters", label: "Monsters" },
  { to: "/dashboard/guide", label: "Guide" },
  { to: "/about/method", label: "Method" },
];

/** Footer / FinalCta — real routes, not old landing hash sections. */
export const SECTIONS = [
  ["/", "Home"],
  ["/monsters", "Monsters"],
  ["/dashboard/guide", "Guide"],
  ["/about/method", "Method"],
];

export function Brand() {
  return <StrikeMark size="nav" as="span" />;
}

export default function LandingNav({ live }) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const header = useRef(null);
  const bar = useRef(null);
  const menuBtn = useRef(null);

  useScroll((y) => {
    header.current?.classList.toggle("is-scrolled", y > 12);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
  });

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        menuBtn.current?.focus();
      }
    };
    const close = () => setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("hashchange", close);
    window.addEventListener("popstate", close);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("hashchange", close);
      window.removeEventListener("popstate", close);
    };
  }, [open]);

  const isActive = (to, end) => (end ? pathname === "/" || pathname === "" : pathname.startsWith(to));

  return (
    <header ref={header} className="site-nav sticky top-0 z-40 isolate">
      <div className="mx-auto flex h-[var(--nav-h)] max-w-6xl items-center gap-3 px-4 sm:gap-6 sm:px-6">
        <Link to="/" className="press rounded-xl">
          <Brand />
          <span className="sr-only">, home</span>
        </Link>
        <nav aria-label="Site" className="hidden flex-1 items-center justify-center gap-5 lg:flex">
          {PUBLIC_LINKS.map(({ to, label, end }) => (
            <Link
              key={to}
              to={to}
              aria-current={isActive(to, end) ? "page" : undefined}
              className={`nav-link whitespace-nowrap rounded text-sm font-bold tracking-tight transition-colors hover:text-[var(--accent)] ${
                isActive(to, end) ? "text-[var(--accent)]" : "text-[var(--ink)]"
              }`}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <Link to="/dashboard/live" data-cursor-text="Live" className={buttonClass("secondary", "md", "whitespace-nowrap max-sm:hidden")}>
            <span className={`h-2 w-2 rounded-full ${live ? "status-live bg-[var(--good)]" : "bg-[var(--border-strong)]"}`} aria-hidden />
            Watch Live
          </Link>
          <Link to="/dashboard" data-cursor-text="Open" className={buttonClass("primary", "md", "whitespace-nowrap")}>
            Dashboard
          </Link>
          <button
            ref={menuBtn}
            type="button"
            className="press rounded-lg p-2 text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-sections"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            <Icon name={open ? "x" : "menu"} className="h-5 w-5" />
          </button>
        </div>
      </div>
      <div className="h-0.5 origin-left scale-x-0 bg-[var(--accent)]" ref={bar} aria-hidden />
      {open && (
        <div id="mobile-sections" className="border-t border-[var(--border)] bg-[var(--paper)] px-4 py-3 lg:hidden">
          {PUBLIC_LINKS.map(({ to, label }) => (
            <Link
              key={to}
              to={to}
              onClick={() => setOpen(false)}
              className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
            >
              {label}
            </Link>
          ))}
          <Link to="/dashboard" onClick={() => setOpen(false)} className="mt-1 block rounded-lg px-3 py-2.5 text-sm font-semibold text-[var(--accent)]">
            Open dashboard
          </Link>
        </div>
      )}
    </header>
  );
}
