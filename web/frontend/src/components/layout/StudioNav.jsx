import { memo, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useConnection } from "../../live/LiveProvider.jsx";
import { prefetchSection, sectionOf } from "../../views/routeLoaders.js";
import StrikeMark from "../chrome/StrikeMark.jsx";
import Icon from "../ui/Icon.jsx";

export const NAV_GROUPS = [
  {
    id: "live",
    label: "Live",
    items: [
      { icon: "dashboard", to: "/dashboard", label: "Overview", end: true },
      { icon: "live", to: "/dashboard/live", label: "Live Arena" },
      { icon: "signal", to: "/dashboard/broadcast", label: "Broadcast" },
    ],
  },
  {
    id: "people",
    label: "People",
    items: [
      { icon: "players", to: "/dashboard/players", label: "Players" },
      { icon: "sessions", to: "/dashboard/sessions", label: "Sessions" },
      { icon: "trophy", to: "/dashboard/leaderboard", label: "Leaderboard" },
    ],
  },
  {
    id: "analysis",
    label: "Analysis",
    items: [
      { icon: "compare", to: "/dashboard/compare", label: "Compare" },
      { icon: "analytics", to: "/dashboard/analytics", label: "Analytics" },
      { icon: "lab", to: "/dashboard/lab", label: "Thesis Lab" },
    ],
  },
  {
    id: "tools",
    label: "Tools",
    items: [
      { icon: "heart", to: "/dashboard/engagement", label: "Engagement" },
      { icon: "download", to: "/dashboard/export", label: "Export" },
      { icon: "book", to: "/dashboard/story", label: "Story" },
    ],
  },
];

/** Flat list for the command palette and shortcuts. */
export const NAV = NAV_GROUPS.flatMap((g) => g.items);

const isActive = (item, pathname) => (item.end ? pathname === item.to || pathname === `${item.to}/` : pathname.startsWith(item.to));

/** Page chunk starts downloading as soon as the pointer, a finger or the keyboard reaches a link. */
const warm = (to) => prefetchSection(sectionOf(to));

/** The one accent bar that slides between the pages, instead of each link drawing its own. */
function useSlidingIndicator(ref, deps) {
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return undefined;
    const place = () => {
      const on = box.querySelector('[aria-current="page"]');
      const bar = box.querySelector(".sf-rail-indicator");
      if (!bar) return;
      if (!on) {
        bar.style.opacity = "0";
        return;
      }
      bar.style.opacity = "1";
      bar.style.height = `${on.offsetHeight}px`;
      bar.style.transform = `translateY(${on.offsetTop}px)`;
    };
    place();
    // First placement must not animate from the top; switch the transition on after it has painted.
    const raf = requestAnimationFrame(() => box.classList.add("is-ready"));
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(place) : null;
    ro?.observe(box);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

const NavGroups = memo(function NavGroups({ onNavigate, collapsed = false, liveCount = 0 }) {
  const { pathname } = useLocation();
  const box = useRef(null);
  useSlidingIndicator(box, [pathname, collapsed]);
  let i = 0;
  return (
    <div className="sf-rail-groups" ref={box}>
      <span className="sf-rail-indicator" aria-hidden />
      {NAV_GROUPS.map((group) => (
        <div key={group.id} className="sf-rail-group">
          {!collapsed && <p className="sf-rail-group-label">{group.label}</p>}
          <nav aria-label={group.label}>
            {group.items.map((item) => {
              const on = isActive(item, pathname);
              const live = item.to === "/dashboard/live" && liveCount > 0;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => onNavigate?.()}
                  onPointerEnter={() => warm(item.to)}
                  onFocus={() => warm(item.to)}
                  onTouchStart={() => warm(item.to)}
                  aria-current={on ? "page" : undefined}
                  className={`sf-rail-link ${on ? "is-active" : ""}`}
                  style={{ "--i": i++ }}
                  title={collapsed ? item.label : undefined}
                >
                  <Icon name={item.icon} className="sf-rail-icon" strokeWidth={1.9} />
                  <span className="sf-rail-label">{item.label}</span>
                  {live && (
                    <span className="sf-rail-badge" aria-label={`${liveCount} live`}>
                      <span className="sf-live-dot status-live" aria-hidden />
                      {!collapsed && liveCount}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>
      ))}
    </div>
  );
});

function FootLinks({ collapsed, onNavigate }) {
  const { pathname } = useLocation();
  const onGuide = pathname.startsWith("/dashboard/guide");
  const onConn = pathname.startsWith("/dashboard/connection");
  const link = (on) => `sf-rail-link ${on ? "is-active" : ""}`;
  return (
    <div className="sf-rail-foot">
      <Link to="/dashboard/guide" title={collapsed ? "User guide" : undefined} onClick={() => onNavigate?.()} className={link(onGuide)} aria-current={onGuide ? "page" : undefined}>
        <Icon name="book" className="sf-rail-icon" strokeWidth={1.9} />
        <span className="sf-rail-label">User guide</span>
      </Link>
      <Link to="/dashboard/connection" title={collapsed ? "Connection" : undefined} onClick={() => onNavigate?.()} className={link(onConn)} aria-current={onConn ? "page" : undefined}>
        <Icon name="signal" className="sf-rail-icon" strokeWidth={1.9} />
        <span className="sf-rail-label">Connection</span>
      </Link>
      <Link to="/" title={collapsed ? "Back to site" : undefined} onClick={() => onNavigate?.()} className="sf-rail-link">
        <Icon name="chevronLeft" className="sf-rail-icon" strokeWidth={1.9} />
        <span className="sf-rail-label">Back to site</span>
      </Link>
    </div>
  );
}

export function StudioRail({ collapsed, onToggle, liveCount }) {
  return (
    <aside className={`sf-rail ${collapsed ? "sf-rail-collapsed" : ""}`} aria-label="Studio navigation">
      <div className="sf-rail-mark">
        <Link to="/dashboard" aria-label="STRIKEFIT overview">
          <StrikeMark size="nav" />
        </Link>
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
          aria-expanded={!collapsed}
          className="press grid h-9 w-9 place-items-center text-[var(--ink-3)] hover:text-[var(--ink)]"
        >
          <Icon name="chevronLeft" className={`h-5 w-5 ${collapsed ? "rotate-180" : ""}`} strokeWidth={2} />
        </button>
      </div>
      <NavGroups collapsed={collapsed} liveCount={liveCount} />
      <FootLinks collapsed={collapsed} />
    </aside>
  );
}

export function StudioDrawer({ open, onClose, liveCount }) {
  const panel = useRef(null);
  useLayoutEffect(() => {
    if (!open) return undefined;
    panel.current?.querySelector("button, a")?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="sf-drawer-scrim fade-in" onClick={onClose}>
      <div ref={panel} role="dialog" aria-modal="true" aria-label="Menu" className="sf-drawer drawer-in" onClick={(e) => e.stopPropagation()}>
        <div className="sf-rail-mark">
          <Link to="/dashboard" onClick={onClose}>
            <StrikeMark size="nav" />
          </Link>
          <button type="button" onClick={onClose} className="press grid h-11 w-11 place-items-center text-[var(--ink)]" aria-label="Close menu">
            <Icon name="x" className="h-5 w-5" />
          </button>
        </div>
        <NavGroups onNavigate={onClose} liveCount={liveCount} />
        <FootLinks onNavigate={onClose} />
      </div>
    </div>
  );
}

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useLayoutEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "local";
  const offset = -now.getTimezoneOffset();
  const sign = offset >= 0 ? "+" : "-";
  const hh = String(Math.floor(Math.abs(offset) / 60)).padStart(2, "0");
  const mm = String(Math.abs(offset) % 60).padStart(2, "0");
  const time = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  return (
    <span className="sf-mono hidden tabular-nums sm:inline" title={`${tz}, GMT${sign}${hh}:${mm}`}>
      {time}
    </span>
  );
}

export function StudioTop({ onMenu, onSearch }) {
  const { connection } = useConnection();
  const online = connection === "connected";
  const waking = connection === "connecting" || connection === "reconnecting";
  return (
    <header className="sf-studio-top">
      <button type="button" onClick={onMenu} className="press -ml-2 grid h-11 w-11 place-items-center text-[var(--ink)] lg:hidden" aria-label="Open menu">
        <Icon name="menu" className="h-6 w-6" />
      </button>
      <Link to="/dashboard" className="flex min-h-11 items-center lg:hidden" aria-label="STRIKEFIT overview">
        <StrikeMark size="nav" />
      </Link>
      <div className="sf-studio-readouts">
        <button type="button" onClick={onSearch} className="sf-studio-search" aria-label="Search pages and players">
          Search
          <kbd>Ctrl K</kbd>
        </button>
        <Link to="/dashboard/connection" className="sf-mono hover:text-[var(--ink)]">
          <span className={`sf-live-dot ${online ? "is-ok" : waking ? "" : "is-off"} ${waking ? "status-live" : ""}`} aria-hidden />
          {online ? "Server online" : waking ? "Connecting" : "Server offline"}
        </Link>
        <Clock />
      </div>
    </header>
  );
}
