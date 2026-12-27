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
import Reveal from "../motion/Reveal.jsx";
import { OutcomeMeter, LevelBars } from "../components/charts/GlanceCharts.jsx";
import BossThumbRow from "../components/studio/BossThumb.jsx";
import { StudioEmpty } from "../components/studio/StudioEmpty.jsx";

const OverviewMore = lazy(() => import("./OverviewMore.jsx"));

const link = "text-link";

// The session list carries hit counts, not speeds, so the third headline figure is the hits that landed at full power.
function fullPowerHits(sessions) {
  return sessions.reduce((n, s) => n + (Number(s.fullSwings) || 0), 0);
}

function PlayingNow() {
  const ids = useLiveIds();
  if (!ids.length) return null;
  return (
    <section aria-label="Playing now" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="t-h3 inline-flex items-center gap-2.5">
          <span className="status-live inline-block h-2 w-2 rounded-full bg-[var(--strike)]" aria-hidden /> Now playing
        </h2>
        <Link to="/dashboard/live" className={link}>
          Open live arena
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

function StatStrip({ stats, full }) {
  const win = stats.winRateKnown ? `${Math.round(stats.winRate * 10) / 10}` : "—";
  return (
    <div className="sf-stat-grid" aria-label="Headline figures">
      <div className="sf-stat-cell">
        <p className="t-kicker">Battles</p>
        <p className="sf-stat-value">{formatNumber(stats.sessions)}</p>
      </div>
      <div className="sf-stat-cell">
        <p className="t-kicker">Win rate</p>
        <p className="sf-stat-value">
          {win}
          {stats.winRateKnown && <span className="sf-unit">%</span>}
        </p>
      </div>
      <div className="sf-stat-cell">
        <p className="t-kicker">Full-power hits</p>
        <p className="sf-stat-value">{formatNumber(full)}</p>
      </div>
    </div>
  );
}

function OutcomePanel({ sessions, stats, levels, rangeLabel }) {
  return (
    <section className="sf-panel" aria-label="At a glance">
      <div className="sf-panel-head">
        <h2 className="t-h3">Won, lost and walked away, {rangeLabel}</h2>
        <Link to="/dashboard/players" className={link}>
          All players
        </Link>
      </div>
      {sessions.length ? (
        <div className="grid lg:grid-cols-12">
          <div className="min-w-0 px-5 py-5 lg:col-span-4">
            <h3 className="t-kicker mb-4">Outcomes</h3>
            <OutcomeMeter stats={stats} />
          </div>
          <div className="min-w-0 px-5 py-5 lg:col-span-8">
            <h3 className="t-kicker mb-4">Battles by level</h3>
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
  const full = useMemo(() => fullPowerHits(sessions), [sessions]);
  const rangeLabel = RANGES.find((r) => r.id === range)?.label.toLowerCase();
  const noHitData = sessions.length > 0 && stats.totalHits === 0;

  return (
    <div className="overview-scroll sf-dash space-y-8">
      <Reveal>
        <StatStrip stats={stats} full={full} />
      </Reveal>

      <Reveal delay={40}>
        <OutcomePanel sessions={sessions} stats={stats} levels={levels} rangeLabel={rangeLabel} />
      </Reveal>

      <Reveal delay={80}>
        <div>
          <div className="mb-3 flex items-end justify-between gap-3">
            <h2 className="t-h3">The three guardians</h2>
            <Link to="/monsters" className={link}>
              Meet all three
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

      <LazyBlock minHeight={900} fallback={<OverviewMoreSkeleton />}>
        <Suspense fallback={<OverviewMoreSkeleton />}>
          <OverviewMore sessions={sessions} stats={stats} levels={levels} recs={recs} trend={trend} openSession={openSession} events={events} eventsReady={eventsReady} noHitData={noHitData} />
        </Suspense>
      </LazyBlock>
    </div>
  );
}
