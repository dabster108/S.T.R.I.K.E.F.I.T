import { useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useConnection } from "../../live/LiveProvider.jsx";

export const NAV_GROUPS = [
  {
    id: "live",
    label: "LIVE",
    items: [
      { n: "01", to: "/dashboard", label: "OVERVIEW", end: true },
      { n: "02", to: "/dashboard/live", label: "LIVE ARENA" },
      { n: "03", to: "/dashboard/broadcast", label: "BROADCAST" },
    ],
  },
  {
    id: "people",
    label: "PEOPLE",
    items: [
      { n: "04", to: "/dashboard/players", label: "PLAYERS" },
      { n: "05", to: "/dashboard/sessions", label: "SESSIONS" },
      { n: "06", to: "/dashboard/leaderboard", label: "LEADERBOARD" },
    ],
  },
  {
    id: "analysis",
    label: "ANALYSIS",
    items: [
      { n: "07", to: "/dashboard/compare", label: "COMPARE" },
      { n: "08", to: "/dashboard/analytics", label: "ANALYTICS" },
      { n: "09", to: "/dashboard/lab", label: "THESIS LAB" },
    ],
  },
  {
    id: "tools",
    label: "TOOLS",
    items: [
      { n: "10", to: "/dashboard/engagement", label: "ENGAGEMENT" },
      { n: "11", to: "/dashboard/export", label: "EXPORT" },
      { n: "12", to: "/dashboard/story", label: "STORY" },
    ],
  },
];

const NAV_LABELS = {
  "/dashboard": "Overview",
  "/dashboard/live": "Live Arena",
  "/dashboard/broadcast": "Broadcast",
  "/dashboard/players": "Players",
  "/dashboard/sessions": "Sessions",
  "/dashboard/leaderboard": "Leaderboard",
  "/dashboard/compare": "Compare",
  "/dashboard/analytics": "Analytics",
  "/dashboard/lab": "Thesis Lab",
  "/dashboard/engagement": "Engagement",
  "/dashboard/export": "Export",
  "/dashboard/story": "Story",
};

/** Flat list for command palette / shortcuts (keeps prior shape). */
export const NAV = NAV_GROUPS.flatMap((g) =>
  g.items.map((item) => ({
    to: item.to,
    label: NAV_LABELS[item.to] || item.label,
    icon: "dashboard",
    end: item.end,
    n: item.n,
  }))
);

const isActive = (item, pathname) => (item.end ? pathname === item.to || pathname === `${item.to}/` : pathname.startsWith(item.to));

function NavGroups({ onNavigate, collapsed = false }) {
  const { pathname } = useLocation();
  return (
    <div className="sf-rail-groups">
      {NAV_GROUPS.map((group) => (
        <div key={group.id} className="sf-rail-group">
          {!collapsed && <p className="sf-rail-group-label">{group.label}</p>}
          <nav aria-label={group.label}>
            {group.items.map((item) => {
              const on = isActive(item, pathname);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => onNavigate?.()}
                  aria-current={on ? "page" : undefined}
                  className={`sf-rail-link ${on ? "is-active" : ""}`}
                  title={item.label}
                >
                  <span className="sf-rail-slash" aria-hidden>
                    /
                  </span>
                  <span className="sf-rail-num">{item.n}</span>
                  <span className="sf-rail-label">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>
      ))}
    </div>
  );
}

function FootLinks({ collapsed, onNavigate }) {
  const { pathname } = useLocation();
  const onGuide = pathname.startsWith("/dashboard/guide");
  const onConn = pathname.startsWith("/dashboard/connection");
  const link = (on) => `sf-rail-link ${on ? "is-active" : ""}`;
  return (
    <div className="sf-rail-foot">
      <Link to="/dashboard/guide" onClick={() => onNavigate?.()} className={link(onGuide)} aria-current={onGuide ? "page" : undefined}>
        <span className="sf-rail-slash" aria-hidden>/</span>
        <span className="sf-rail-num">··</span>
        <span className="sf-rail-label">USER GUIDE</span>
      </Link>
      <Link to="/dashboard/connection" onClick={() => onNavigate?.()} className={link(onConn)} aria-current={onConn ? "page" : undefined}>
        <span className="sf-rail-slash" aria-hidden>/</span>
        <span className="sf-rail-num">··</span>
        <span className="sf-rail-label">CONNECTION</span>
      </Link>
      <Link to="/" onClick={() => onNavigate?.()} className="sf-rail-link">
        <span className="sf-rail-slash" aria-hidden>/</span>
        <span className="sf-rail-num">←</span>
        <span className="sf-rail-label">BACK TO SITE</span>
      </Link>
    </div>
  );
}

export function StudioRail({ collapsed, onToggle, liveCount }) {
  return (
    <aside className={`sf-rail ${collapsed ? "sf-rail-collapsed" : ""}`} aria-label="Studio navigation">
      <div className="sf-rail-mark">
        <Link to="/dashboard" aria-label="STRIKEFIT overview">
          STRIKEFIT<span>®</span>
          {!collapsed && <span className="sf-rail-sub">Studio · Quest telemetry</span>}
        </Link>
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
          aria-expanded={!collapsed}
          className="sf-mono press rounded px-1.5 py-1 text-[var(--ink-3)] hover:text-[var(--ink)]"
        >
          {collapsed ? "→" : "←"}
        </button>
      </div>
      {!collapsed && liveCount > 0 && (
        <p className="sf-mono px-2 pt-3 text-[var(--strike)]">
          <span className="sf-live-dot status-live inline-block" /> {liveCount} LIVE
        </p>
      )}
      <NavGroups collapsed={collapsed} />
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
            STRIKEFIT<span>®</span>
          </Link>
          <button type="button" onClick={onClose} className="sf-mono press px-1.5 py-1 text-[var(--ink-3)]" aria-label="Close menu">
            CLOSE
          </button>
        </div>
        {liveCount > 0 && (
          <p className="sf-mono px-2 pt-3 text-[var(--strike)]">
            <span className="sf-live-dot status-live inline-block" /> {liveCount} LIVE
          </p>
        )}
        <NavGroups onNavigate={onClose} />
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
    <span className="sf-mono" title={tz}>
      GMT{sign}
      {hh}:{mm} {time}
    </span>
  );
}

export function StudioTop({ onMenu, onSearch }) {
  const { connection } = useConnection();
  const online = connection === "connected";
  const waking = connection === "connecting" || connection === "reconnecting";
  return (
    <header className="sf-studio-top">
      <button type="button" onClick={onMenu} className="sf-mono press lg:hidden text-[var(--ink)]" aria-label="Open menu">
        MENU
      </button>
      <Link to="/dashboard" className="sf-mono font-semibold text-[var(--ink)] lg:hidden">
        STRIKEFIT<span className="text-[var(--strike)]">®</span>
      </Link>
      <div className="sf-studio-readouts">
        <button type="button" onClick={onSearch} className="sf-studio-search" aria-label="Search pages and players">
          Search
          <kbd>⌘K</kbd>
        </button>
        <Link to="/dashboard/connection" className="sf-mono hover:text-[var(--ink)]">
          <span className={`sf-live-dot ${online ? "is-ok" : waking ? "" : "is-off"} ${waking ? "status-live" : ""}`} aria-hidden />
          {online ? "SERVER OK" : waking ? "CONNECTING" : "SERVER OFF"}
        </Link>
        <span className="sf-mono hidden sm:inline">
          <span className={`sf-live-dot ${online ? "is-ok" : "is-off"}`} aria-hidden />
          HEADSET —
        </span>
        <Clock />
      </div>
    </header>
  );
}
