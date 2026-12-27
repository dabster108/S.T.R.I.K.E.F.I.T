import Icon from "./Icon.jsx";

const OUTCOMES = {
  victory: { label: "Victory", icon: "check", cls: "bg-[var(--good-soft)] text-[var(--good-ink)] ring-[var(--good-line)]" },
  defeat: { label: "Defeat", icon: "xCircle", cls: "bg-[var(--bad-soft)] text-[var(--bad-ink)] ring-[var(--bad-line)]" },
};

// Outcome always carries an icon + label, never color alone.
export function OutcomeBadge({ outcome }) {
  const o = OUTCOMES[outcome] || { label: outcome || "Unknown", icon: null, cls: "bg-[var(--surface-muted)] text-[var(--ink-secondary)] ring-[var(--border)]" };
  return (
    <span className={`inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${o.cls}`}>
      {o.icon && <Icon name={o.icon} className="h-3 w-3" strokeWidth={2.4} />}
      <span className="capitalize">{o.label.replace("_", " ")}</span>
    </span>
  );
}

// Each level belongs to one guardian, and the guardian's hue marks it everywhere. The name is always printed beside the colour.
export function LevelBadge({ level }) {
  return (
    <span className="lvl" data-level={level || undefined}>
      {level || "Unknown"}
    </span>
  );
}

// Four stream states collapse to the three the UI names.
const CONNECTION = {
  live: { label: "Connected", dot: "bg-[var(--good)] status-live", text: "text-[var(--good-ink)]", bg: "bg-[var(--good-soft)] ring-[var(--good-line)]" },
  connecting: { label: "Reconnecting", dot: "bg-[var(--warn)] status-live", text: "text-[var(--warn-ink)]", bg: "bg-[var(--warn-soft)] ring-[var(--warn-line)]" },
  offline: { label: "Offline", dot: "bg-[var(--bad)]", text: "text-[var(--bad-ink)]", bg: "bg-[var(--bad-soft)] ring-[var(--bad-line)]" },
};

export function ConnectionBadge({ state, compact = false, label }) {
  const c = CONNECTION[state] || CONNECTION.offline;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${c.bg} ${c.text}`}
      role="status"
      aria-label={`Backend connection: ${label || c.label}`}
    >
      <span className={`h-2 w-2 rounded-full ${c.dot}`} aria-hidden />
      {!compact && (label || c.label)}
    </span>
  );
}

export function Pill({ children, className = "" }) {
  return (
    <span className={`inline-flex items-center rounded-sm bg-[var(--surface-muted)] px-2 py-0.5 text-xs font-semibold text-[var(--ink-secondary)] ring-1 ring-inset ring-[var(--border)] ${className}`}>
      {children}
    </span>
  );
}
