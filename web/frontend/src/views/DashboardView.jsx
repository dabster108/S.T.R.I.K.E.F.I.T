import { lazy, Suspense, useMemo } from "react";
import { Link } from "react-router-dom";
import { RANGES, byLevel, records, sessionTime, summarize } from "../lib/derive.js";
import { useLiveIds } from "../live/LiveProvider.jsx";
import { GoalsMetToday } from "../components/fitness/DailyGoal.jsx";
import { LiveArenaCard } from "../components/live/LiveFight.jsx";
import { formatNumber } from "../lib/format.js";
import LazyBlock from "../components/ui/LazyBlock.jsx";
import { OverviewMoreSkeleton } from "../components/ui/Skeletons.jsx";
import Highlights from "../components/engage/Highlights.jsx";
import { SectionRule } from "../components/ui/Card.jsx";
import Reveal from "../motion/Reveal.jsx";
import { OutcomeMeter, LevelBars } from "../components/charts/GlanceCharts.jsx";
import BossThumbRow from "../components/studio/BossThumb.jsx";
import { StudioEmpty } from "../components/studio/StudioEmpty.jsx";

const OverviewMore = lazy(() => import("./OverviewMore.jsx"));

const link = "sf-mono text-[var(--strike)] hover:underline";

function avgSwingSpeed(sessions) {
  const vals = sessions.map((s) => Number(s.avgSwingSpeed ?? s.peakSwingSpeed)).filter((n) => Number.isFinite(n) && n > 0);
  if (!vals.length) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

function PlayingNow() {
  const ids = useLiveIds();
  if (!ids.length) return null;
  return (
    <section aria-label="Playing now" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="sf-mono text-[var(--strike)]">
          <span className="status-live inline-block h-1.5 w-1.5 rounded-full bg-[var(--strike)]" aria-hidden /> NOW PLAYING
        </h2>
        <Link to="/dashboard/live" className={link}>
          / OPEN LIVE ARENA
        </Link>
      </div>
      <div className="stagger grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {ids.map((id) => (
          <LiveArenaCard key={id} id={id} compact />
        ))}
      </div>
    </section>
  );
}

function StatStrip({ stats, swing }) {
  const win = stats.winRateKnown ? `${Math.round(stats.winRate * 10) / 10}` : "—";
  const speed = Number.isFinite(swing) ? swing.toFixed(1) : "—";
  return (
    <div className="sf-stat-grid" aria-label="Headline figures">
      <div className="sf-stat-cell">
        <p className="sf-mono">BATTLES</p>
        <p className="sf-stat-value">{formatNumber(stats.sessions)}</p>
      </div>
      <div className="sf-stat-cell">
        <p className="sf-mono">WIN RATE</p>
        <p className="sf-stat-value">
          {win}
          {stats.winRateKnown && <span className="sf-unit">%</span>}
        </p>
      </div>
      <div className="sf-stat-cell">
        <p className="sf-mono">AVG SWING</p>
        <p className="sf-stat-value">
          {speed}
          {Number.isFinite(swing) && <span className="sf-unit">M/S</span>}
        </p>
      </div>
    </div>
  );
}

function OutcomePanel({ sessions, stats, levels, rangeLabel }) {
  return (
    <section className="sf-panel" aria-label="At a glance">
      <div className="sf-panel-head">
        <div>
          <p className="sf-mono text-[var(--strike)]">02 — OUTCOMES</p>
          <h2 className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight text-[var(--ink)] mt-1">
            At a glance · {rangeLabel}
          </h2>
        </div>
        <Link to="/dashboard/players" className={link}>
          / ALL PLAYERS
        </Link>
      </div>
      {sessions.length ? (
        <div className="grid divide-y divide-[var(--border)] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          <div className="min-w-0 px-5 py-5 lg:col-span-4">
            <h3 className="sf-mono mb-4 text-[var(--ink-3)]">OUTCOMES</h3>
            <OutcomeMeter stats={stats} />
          </div>
          <div className="min-w-0 px-5 py-5 lg:col-span-8">
            <h3 className="sf-mono mb-4 text-[var(--ink-3)]">BATTLES BY LEVEL</h3>
            <LevelBars levels={levels} />
          </div>
        </div>
      ) : (
        <StudioEmpty />
      )}
    </section>
  );
}

export default function DashboardView({ sessions, allSessions, events, eventsReady = true, range, openSession }) {
  const stats = useMemo(() => summarize(sessions), [sessions]);
  const levels = useMemo(() => byLevel(sessions), [sessions]);
  const recs = useMemo(() => records(sessions), [sessions]);
  const chrono = useMemo(() => [...sessions].sort((a, b) => sessionTime(a) - sessionTime(b)), [sessions]);
  const trend = chrono.slice(-30);
  const swing = useMemo(() => avgSwingSpeed(sessions), [sessions]);
  const rangeLabel = RANGES.find((r) => r.id === range)?.label.toLowerCase();
  const noHitData = sessions.length > 0 && stats.totalHits === 0;

  return (
    <div className="overview-scroll sf-dash space-y-8">
      <Reveal>
        <StatStrip stats={stats} swing={swing} />
      </Reveal>

      <Reveal delay={40}>
        <OutcomePanel sessions={sessions} stats={stats} levels={levels} rangeLabel={rangeLabel} />
      </Reveal>

      <Reveal delay={80}>
        <div>
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <p className="sf-mono text-[var(--strike)]">03 — GUARDIANS</p>
              <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight text-[var(--ink)] mt-1">Bosses by level</h2>
            </div>
            <Link to="/monsters" className={link}>
              / ALL THREE
            </Link>
          </div>
          <BossThumbRow levels={levels} />
        </div>
      </Reveal>

      <Reveal delay={60} className="empty:hidden">
        <PlayingNow />
      </Reveal>

      <Reveal delay={80}>
        <section aria-label="Highlights">
          <Highlights sessions={allSessions} openSession={openSession} />
        </section>
      </Reveal>

      <Reveal delay={40}>
        <GoalsMetToday />
      </Reveal>

      <SectionRule index="04" title={`Deeper · ${rangeLabel}`} className="mt-2" />

      <LazyBlock minHeight={900} fallback={<OverviewMoreSkeleton />}>
        <Suspense fallback={<OverviewMoreSkeleton />}>
          <OverviewMore sessions={sessions} stats={stats} levels={levels} recs={recs} trend={trend} openSession={openSession} events={events} eventsReady={eventsReady} noHitData={noHitData} />
        </Suspense>
      </LazyBlock>
    </div>
  );
}
