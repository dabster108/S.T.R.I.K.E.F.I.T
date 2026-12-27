import { formatDuration, formatNumber, formatRelative } from "../../lib/format.js";
import { sessionTime } from "../../lib/derive.js";
import { LevelBadge, OutcomeBadge } from "../ui/Badge.jsx";
import Icon from "../ui/Icon.jsx";
import PbChip from "../records/PbChip.jsx";

const timeOfDay = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
};

function Metric({ icon, label, value }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)]" title={label}>
      <Icon name={icon} className="h-3.5 w-3.5 text-[var(--muted)]" />
      <span className="tabular-nums">{value}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

// One battle as a clickable row: who / which level / when, key numbers.
// pb: the metrics this fight set records in (a list of metric keys, from GET /api/players/:name/records), shown as a small PB chip.
export function SessionRow({ session: s, onSelect, compact = false, showTime = false, pb }) {
  const at = s.endedAt || s.startedAt;
  return (
    <button
      type="button"
      onClick={() => onSelect?.(s)}
      className="press group relative flex w-full items-center gap-4 px-3 py-3 text-left hover:bg-[var(--surface-muted)]"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface-3)] text-xs font-semibold text-[var(--ink)]">
        {s.playerName.slice(0, 2).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="truncate text-sm font-bold text-[var(--ink)]">{s.playerName}</span>
          <LevelBadge level={s.level} />
          <OutcomeBadge outcome={s.outcome} />
          <PbChip metrics={pb} />
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="text-xs font-medium text-[var(--muted)]">{showTime ? timeOfDay(at) : formatRelative(at)}</span>
          {!compact && (
            <>
              <Metric icon="bolt" label="hits" value={`${formatNumber(s.hitCount)} hits`} />
              <Metric icon="flame" label="damage dealt" value={`${formatNumber(s.damageDealt)} dmg`} />
              <Metric icon="clock" label="duration" value={formatDuration(s.durationSec)} />
            </>
          )}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="t-figure-sm block !text-2xl text-[var(--ink)]">{formatNumber(s.score)}</span>
        <span className="text-xs font-semibold text-[var(--muted)]">pts</span>
      </span>
      <Icon name="chevronRight" className="h-4 w-4 shrink-0 text-[var(--muted)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-[var(--accent)]" />
    </button>
  );
}

const dayKey = (t) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};
function dayLabel(t) {
  const today = new Date();
  const yesterday = new Date(Date.now() - 864e5);
  if (dayKey(t) === dayKey(today)) return "Today";
  if (dayKey(t) === dayKey(yesterday)) return "Yesterday";
  return new Date(t).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
}

// Day-grouped timeline: a heading per day, the day's battles as ruled rows.
export function SessionTimeline({ rows, onSelect, pbBySession }) {
  const groups = [];
  for (const s of rows) {
    const t = sessionTime(s);
    const key = dayKey(t);
    if (groups[groups.length - 1]?.key !== key) groups.push({ key, t, items: [] });
    groups[groups.length - 1].items.push(s);
  }
  return (
    <ol className="relative space-y-8">
      {groups.map((g) => {
        const wins = g.items.filter((s) => s.outcome === "victory").length;
        return (
          <li key={g.key} className="relative">
            <h3 className="t-h3 flex flex-wrap items-baseline gap-x-3 px-3 text-[var(--ink)]">
              {dayLabel(g.t)}
              <span className="text-xs font-semibold text-[var(--muted)]">
                {g.items.length} battle{g.items.length === 1 ? "" : "s"}, {wins} won
              </span>
            </h3>
            <ul className="stagger mt-2 divide-y divide-[var(--border)]">
              {g.items.map((s) => (
                <li key={s.id}>
                  <SessionRow session={s} onSelect={onSelect} showTime pb={pbBySession?.[s.id]} />
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}

// Flat list for non-chronological sorts (by score, hits, …).
export function SessionList({ rows, onSelect, compact = false, pbBySession }) {
  return (
    <ul className="stagger divide-y divide-[var(--border)]">
      {rows.map((s) => (
        <li key={s.id}>
          <SessionRow session={s} onSelect={onSelect} compact={compact} pb={pbBySession?.[s.id]} />
        </li>
      ))}
    </ul>
  );
}
