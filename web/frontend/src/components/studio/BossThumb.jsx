import { lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import { LEVELS } from "../../lib/game.js";
import { guardianForKey } from "../../lib/story.js";

const ArenaCircle = lazy(() => import("../../3d/ArenaCircle.jsx"));

const ORDER = ["Easy", "Medium", "Hard"];

/** Three guardian medals — same circle, same crop, soft level wash behind. */
export default function BossThumbRow({ levels = [] }) {
  const byKey = Object.fromEntries(levels.map((l) => [l.level, l]));
  return (
    <section aria-label="Guardians by level" className="sf-boss-row">
      {ORDER.map((key) => {
        const l = LEVELS[key];
        const g = guardianForKey?.(key) || guardianForKey?.(l?.key) || {};
        const stats = byKey[key];
        const name = g.name || l?.monster || key;
        return (
          <article key={key} className={`sf-boss-card sf-boss-card--${key.toLowerCase()}`}>
            <div className={`sf-boss-stage sf-boss-stage--${key.toLowerCase()}`}>
              <div className="sf-boss-medal" aria-hidden>
                <span className="sf-boss-halo" />
                <div className="sf-boss-ring">
                  <Suspense fallback={<div className="sf-boss-ring-fallback" />}>
                    <ArenaCircle level={key} className="sf-boss-circle" />
                  </Suspense>
                </div>
              </div>
            </div>
            <div className="sf-boss-meta">
              <p className="sf-mono">
                <span className="text-[var(--strike)]">{String(l.number).padStart(2, "0")}</span>
                {" — LEVEL · "}
                {String(l.number).padStart(2, "0")}
              </p>
              <h3>{name.replace(/^The\s+/i, "")}</h3>
              <p className="sf-mono mt-2 text-[var(--ink-3)]">
                {stats?.sessions
                  ? `${stats.sessions} battles · ${stats.winRateKnown ? `${Math.round(stats.winRate)}% win` : "—"}`
                  : "No battles yet"}
              </p>
              <Link to={`/monsters#${key}`} className="sf-mono mt-3 inline-block text-[var(--strike)] hover:underline">
                / SEE GUARDIAN
              </Link>
            </div>
          </article>
        );
      })}
    </section>
  );
}
