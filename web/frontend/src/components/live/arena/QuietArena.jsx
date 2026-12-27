import { useMemo } from "react";
import { Link } from "react-router-dom";
import { api } from "../../../lib/api.js";
import { useApi } from "../../../hooks/useApi.js";
import { useLiveMessages } from "../../../live/LiveProvider.jsx";
import { LEVEL_KEYS, resultLabel } from "../../../lib/arena.js";
import { monsterFor } from "../../../lib/arenaApp.js";
import { formatDuration, formatNumber, formatRelative } from "../../../lib/format.js";
import GuardianTile from "../../studio/GuardianTile.jsx";
import { LEVELS } from "../../../lib/game.js";
import { Skeleton } from "../../ui/Feedback.jsx";
import { OutcomeBadge } from "../../ui/Badge.jsx";

function LastFight() {
  const { data, error, reload } = useApi(() => api.sessions({ status: "finished", limit: 12 }), []);
  useLiveMessages((type) => type === "session_finished" && reload());
  const last = useMemo(() => (data || []).find((s) => s.status === "finished" && s.outcome !== "in_progress"), [data]);
  if (error && !data) return <p className="sf-mono text-[var(--ink-3)]">Last fight appears when the server answers.</p>;
  if (!data) return <Skeleton className="h-20 w-full" />;
  if (!last) return <p className="sf-mono text-[var(--ink-3)]">No fight has finished yet.</p>;
  const m = monsterFor(last.level);
  const r = resultLabel(last.outcome);
  return (
    <Link
      to={`/dashboard/session/${encodeURIComponent(last.id)}`}
      className="press group flex flex-wrap items-center gap-x-6 gap-y-3 bg-[var(--surface)] p-5 hover:bg-[var(--surface-muted)]"
    >
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-[var(--ink-3)]">{formatRelative(last.endedAt)}</p>
        <p className="mt-1 truncate font-[family-name:var(--font-display)] text-2xl font-extrabold text-[var(--ink)]">
          {last.playerName} <span className="text-[var(--ink-3)]">vs</span> {m ? m.name : last.level}
        </p>
      </div>
      <OutcomeBadge outcome={last.outcome} />
      <dl className="flex gap-6">
        <div>
          <dt className="text-xs font-medium text-[var(--ink-3)]">Score</dt>
          <dd className="font-[family-name:var(--font-display)] text-xl font-bold tabular-nums">{formatNumber(last.score)}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-[var(--ink-3)]">Length</dt>
          <dd className="font-[family-name:var(--font-display)] text-xl font-bold tabular-nums">{formatDuration(last.durationSec)}</dd>
        </div>
      </dl>
      <span className="sr-only">{r.title}</span>
    </Link>
  );
}

export default function QuietArena() {
  return (
    <div className="space-y-10">
      <section aria-labelledby="quiet-title">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
          <h1 id="quiet-title" className="t-h1">
            The arena is quiet
          </h1>
          <p className="max-w-[38ch] text-[var(--ink-2)]">When a player starts a fight on the Quest, the stage lights up here with their name, the monster&apos;s health and every swing.</p>
        </div>
        <ul className="gt-row mt-6">
          {LEVEL_KEYS.map((k) => (
            <GuardianTile key={k} as="li" levelKey={k}>
              <p className="gt-stat">Waiting with {(monsterFor(k)?.weapon || LEVELS[k].weapons).toLowerCase()}</p>
            </GuardianTile>
          ))}
        </ul>
      </section>

      <section aria-labelledby="last-title">
        <h2 id="last-title" className="t-h3 mb-3">
          Last result
        </h2>
        <LastFight />
      </section>
    </div>
  );
}
