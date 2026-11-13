import { lazy, Suspense, useMemo } from "react";
import { Link } from "react-router-dom";
import { api } from "../../../lib/api.js";
import { useApi } from "../../../hooks/useApi.js";
import { useLiveMessages } from "../../../live/LiveProvider.jsx";
import { LEVEL_KEYS, resultLabel } from "../../../lib/arena.js";
import { monsterFor } from "../../../lib/arenaApp.js";
import { formatDuration, formatNumber, formatRelative } from "../../../lib/format.js";
import { LEVELS } from "../../../lib/game.js";
import { guardianForKey } from "../../../lib/story.js";
import { Skeleton } from "../../ui/Feedback.jsx";
import { OutcomeBadge } from "../../ui/Badge.jsx";

const ArenaCircle = lazy(() => import("../../../3d/ArenaCircle.jsx"));

function BossWaiting({ levelKey }) {
  const l = LEVELS[levelKey];
  const g = guardianForKey(levelKey) || {};
  const m = monsterFor(levelKey);
  const name = (g.name || m?.name || l?.monster || levelKey).replace(/^The\s+/i, "");
  const tone = String(levelKey || "Easy").toLowerCase();
  return (
    <li className={`sf-boss-card sf-boss-card--${tone} min-w-0`}>
      <div className={`sf-boss-stage sf-boss-stage--${tone}`}>
        <div className="sf-boss-medal" aria-hidden>
          <span className="sf-boss-halo" />
          <div className="sf-boss-ring">
            <Suspense fallback={<div className="sf-boss-ring-fallback" />}>
              <ArenaCircle level={levelKey} className="sf-boss-circle" />
            </Suspense>
          </div>
        </div>
      </div>
      <div className="sf-boss-meta">
        <p className="sf-mono">
          <span className="text-[var(--strike)]">{String(l?.number || 0).padStart(2, "0")}</span>
          {" — WAITING"}
        </p>
        <h3>{name}</h3>
        <p className="sf-mono mt-2 text-[var(--ink-3)]">{m?.weapon || l?.weapons}</p>
      </div>
    </li>
  );
}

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
      className="press group flex flex-wrap items-center gap-x-6 gap-y-3 border border-[var(--border)] p-4 hover:border-[var(--ink)]"
    >
      <div className="min-w-0 flex-1">
        <p className="sf-mono text-[var(--strike)]">LAST FIGHT · {formatRelative(last.endedAt)}</p>
        <p className="mt-1 truncate font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight text-[var(--ink)]">
          {last.playerName} <span className="text-[var(--ink-3)]">vs</span> {m ? m.name : last.level}
        </p>
      </div>
      <OutcomeBadge outcome={last.outcome} />
      <dl className="flex gap-6">
        <div>
          <dt className="sf-mono text-[10px] text-[var(--ink-3)]">SCORE</dt>
          <dd className="font-[family-name:var(--font-display)] text-xl font-bold tabular-nums">{formatNumber(last.score)}</dd>
        </div>
        <div>
          <dt className="sf-mono text-[10px] text-[var(--ink-3)]">LENGTH</dt>
          <dd className="font-[family-name:var(--font-display)] text-xl font-bold tabular-nums">{formatDuration(last.durationSec)}</dd>
        </div>
      </dl>
      <span className="sf-mono text-[var(--strike)] opacity-0 transition-opacity group-hover:opacity-100">/</span>
      <span className="sr-only">{r.title}</span>
    </Link>
  );
}

export default function QuietArena() {
  return (
    <div className="space-y-8">
      <section className="sf-panel overflow-hidden" aria-label="The arena is quiet">
        <div className="sf-panel-head !items-end">
          <div>
            <p className="sf-mono text-[var(--strike)]">
              <span className="status-live inline-block h-1.5 w-1.5 rounded-full bg-[var(--ink-3)]" aria-hidden /> 02 — LIVE ARENA
            </p>
            <h1 className="mt-2 font-[family-name:var(--font-display)] text-[clamp(2.4rem,5vw,4.25rem)] font-bold tracking-[-0.05em] leading-[0.92] text-[var(--ink)]">
              Arena is
              <br />
              <span className="text-[var(--ink-2)]">quiet</span>
            </h1>
          </div>
          <p className="sf-mono max-w-[28ch] text-[var(--ink-3)]">
            When a player starts a fight on the Quest, the stage lights up here — name, boss HP, swing speed.
          </p>
        </div>
        <div className="sf-boss-row !border-0 !rounded-none">
          {LEVEL_KEYS.map((k) => (
            <BossWaiting key={k} levelKey={k} />
          ))}
        </div>
      </section>

      <section aria-label="The last finished fight">
        <p className="sf-mono mb-3 text-[var(--ink-3)]">LAST RESULT</p>
        <LastFight />
      </section>
    </div>
  );
}
