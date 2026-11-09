import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useScroll } from "../../hooks/motion.js";
import { buttonClass } from "../ui/Button.jsx";
import Icon from "../ui/Icon.jsx";

// In page order: the story the landing tells.
export const SECTIONS = [
  ["why", "Why"],
  ["gameplay", "Play"],
  ["monsters", "Monsters"],
  ["numbers", "Data"],
  ["faq", "FAQ"],
];

// Which section is under the middle of the viewport (for aria-current on the nav).
function useActiveSection() {
  const [active, setActive] = useState(null);
  useEffect(() => {
    const io = new IntersectionObserver(
      (items) => {
        for (const it of items) if (it.isIntersecting) setActive(it.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    // The sections below the first screen mount later (views/LandingRest.jsx): watch them once they exist.
    const watch = () => SECTIONS.forEach(([id]) => { const el = document.getElementById(id); if (el) io.observe(el); });
    watch();
    window.addEventListener("landing:sections", watch);
    return () => {
      window.removeEventListener("landing:sections", watch);
      io.disconnect();
    };
  }, []);
  return active;
}

export function Brand() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--ink)] bg-[var(--ink)] text-sm font-extrabold text-[var(--surface)]" aria-hidden>SF</span>
      <span className="text-[0.95rem] font-extrabold tracking-tight text-[var(--ink)]">STRIKEFIT</span>
    </span>
  );
}

export default function LandingNav({ live }) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const header = useRef(null);
  const bar = useRef(null);
  const menuBtn = useRef(null);
  const active = useActiveSection();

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

  return (
    <header ref={header} className="site-nav sticky top-0 z-40 isolate">
      <div className="mx-auto flex h-[var(--nav-h)] max-w-6xl items-center gap-3 px-4 sm:gap-6 sm:px-6">
        <a href="#top" className="press rounded-xl">
          <Brand />
          <span className="sr-only">, back to top</span>
        </a>
        <nav aria-label="Sections" className="hidden flex-1 items-center justify-center gap-4 lg:flex xl:gap-6">
          {SECTIONS.map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              aria-current={active === id ? "true" : undefined}
              className={`nav-link whitespace-nowrap rounded text-sm font-semibold transition-colors hover:text-[var(--accent)] ${active === id ? "text-[var(--accent)]" : "text-[var(--ink-secondary)]"}`}
            >
              {label}
            </a>
          ))}
          <Link to="/practice" data-cursor-text="Try" aria-current={pathname.startsWith("/practice") ? "page" : undefined} className="nav-link whitespace-nowrap rounded text-sm font-semibold text-[var(--ink-secondary)] transition-colors hover:text-[var(--accent)]">
            Practice
          </Link>
          <Link to="/monsters" aria-current={pathname.startsWith("/monsters") ? "page" : undefined} className="nav-link hidden rounded text-sm font-semibold text-[var(--ink-secondary)] transition-colors hover:text-[var(--accent)] xl:inline">
            Monsters
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <Link to="/dashboard/live" data-cursor-text="Live" className={buttonClass("secondary", "md", "whitespace-nowrap max-sm:hidden")}>
            <span className={`h-2 w-2 rounded-full ${live ? "status-live bg-[var(--good)]" : "bg-[var(--border-strong)]"}`} aria-hidden />
            Watch Live
          </Link>
          <Link to="/dashboard" data-cursor-text="Open" className={buttonClass("primary", "md", "whitespace-nowrap")}>
            <span className="sm:hidden">Dashboard</span>
            <span className="hidden sm:inline">Open Dashboard</span>
          </Link>
          <button
            ref={menuBtn}
            type="button"
            className="press rounded-lg p-2 text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-sections"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((o) => !o)}
          >
            <Icon name={open ? "x" : "menu"} className="h-5 w-5" />
          </button>
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 h-[2px] overflow-hidden" aria-hidden>
        <div ref={bar} className="scroll-progress h-full w-full bg-[var(--accent)]" />
      </div>
      {open && (
        <nav id="mobile-sections" aria-label="Sections" className="pop-in border-t border-[var(--border)] bg-[var(--surface)] px-4 py-2 shadow-[var(--shadow-lift)] lg:hidden">
          {SECTIONS.map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              onClick={() => setOpen(false)}
              className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
            >
              {label}
            </a>
          ))}
          <Link to="/practice" onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]">
            Practice your swing
          </Link>
          <Link to="/monsters" onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]">
            Monsters
          </Link>
          <Link to="/dashboard/live" className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] sm:hidden">
            Watch Live
          </Link>
        </nav>
      )}
    </header>
  );
}
