import { useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Footer } from "../components/landing/FinalCta.jsx";
import MonsterPortrait from "../components/ui/MonsterPortrait.jsx";
import DemoVideo from "../components/ui/DemoVideo.jsx";
import { Stars } from "../components/engage/Mastery.jsx";
import { api } from "../lib/api.js";
import { shortName } from "../lib/engage.js";
import { useApi } from "../hooks/useApi.js";
import { LEVELS, LEVEL_KEYS } from "../lib/game.js";
import { MONSTER_LABEL } from "../lib/monsters.js";
import { guardianForKey } from "../lib/story.js";
import { DEMO_CLIP } from "../content/showcaseShots.js";
import { demoCredit } from "../lib/demoCredit.js";
import StrikeMark from "../components/chrome/StrikeMark.jsx";
import Hud from "../components/chrome/Hud.jsx";

function PlayerStars({ entry, player }) {
  if (!entry) return null;
  return (
    <div className="mt-5 border-t border-[var(--border)] pt-4">
      <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-[var(--ink)]">
        {shortName(player, 24)}: <Stars stars={entry.stars} size="h-5 w-5" label={`${entry.starsEarned} of 3 stars`} />
        <span className="text-xs font-semibold text-[var(--muted)]">
          {entry.played ? `${entry.wins} win${entry.wins === 1 ? "" : "s"} in ${entry.played}` : "not fought yet"}
        </span>
      </p>
    </div>
  );
}

/** Alternating rows: odd = monster left / text right; even = flipped. */
function MonsterRow({ levelKey, index, mastery = null, player = "" }) {
  const l = LEVELS[levelKey];
  const guardian = guardianForKey(levelKey);
  const flip = index % 2 === 1;
  const facts = [
    ["Weapons", l.weapons],
    ["Arena", l.environment],
    ["Health", l.hp.toLocaleString("en-US")],
    ...(l.attacks ? [["Attacks", String(l.attacks)]] : []),
    ...(l.phases ? [["Phases", String(l.phases)]] : []),
  ];

  return (
    <section id={levelKey} className={`sf-monster-row ${flip ? "sf-monster-row--flip" : ""}`} aria-labelledby={`${levelKey}-title`}>
      <div className="sf-monster-row-media">
        <MonsterPortrait level={levelKey} size="lg" eager={index === 0} />
      </div>
      <div className="sf-monster-row-copy">
        <p className="sf-mono">
          <span className="sf-strike">{String(index + 1).padStart(2, "0")}</span>
          <span className="text-[var(--ink-3)]"> —— {MONSTER_LABEL[levelKey].toUpperCase()}</span>
        </p>
        <h2 id={`${levelKey}-title`} className="mt-3">
          {guardian?.name || l.monster}
        </h2>
        {guardian?.title && <p className="mt-2 text-sm font-semibold text-[var(--ink-2)]">{guardian.title}</p>}
        {guardian?.lore && <p className="sf-body mt-4 !max-w-[44ch]">{guardian.lore}</p>}
        <PlayerStars entry={mastery?.levels.find((x) => x.level === levelKey)} player={player} />
        <dl className="sf-monster-facts">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {(guardian?.tips?.length ?? 0) > 0 && (
          <>
            <h3 className="mt-8 text-base font-bold tracking-tight text-[var(--ink)]">How to beat it</h3>
            <ol className="mt-3 space-y-2.5">
              {guardian.tips.map((tip, i) => (
                <li key={tip} className="flex gap-3 text-sm font-medium leading-relaxed text-[var(--ink-2)]">
                  <span className="sf-mono shrink-0 text-[var(--strike)]">{String(i + 1).padStart(2, "0")}</span>
                  <span>{tip}</span>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </section>
  );
}

function usePlayerMastery() {
  const [params, setParams] = useSearchParams();
  const player = params.get("player") || "";
  const players = useApi(() => api.players().catch(() => []), []);
  const ach = useApi(() => (player ? api.playerAchievements(player) : Promise.resolve(null)), [player]);
  const mastery = ach.data && ach.data.playerName === player ? ach.data.mastery : null;
  const names = (players.data || []).map((p) => p.playerName).sort((x, y) => x.localeCompare(y));
  const choose = (v) => setParams(v ? { player: v } : {}, { replace: true });
  return { player, mastery, names, choose };
}

export default function MonstersView() {
  const navigate = useNavigate();
  useEffect(() => {
    document.title = "Monsters · STRIKEFIT";
    document.documentElement.classList.add("sf-experience");
    // Legacy `/monsters#demo` → dedicated `/demo` page (hash links are unreliable in the SPA).
    if (window.location.hash === "#demo") navigate("/demo", { replace: true });
    return () => document.documentElement.classList.remove("sf-experience");
  }, [navigate]);
  const { player, mastery, names, choose } = usePlayerMastery();

  return (
    <div className="sf-monsters-page">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:font-semibold"
      >
        Skip to content
      </a>
      {/* Same thin HUD as landing — no full site navbar */}
      <Hud mode="landing" />
      <main id="main">
        <header className="px-6 pb-10 pt-20 sm:px-10 lg:pt-24">
          <Link to="/" className="sf-mono text-[var(--strike)] hover:underline">
            ← HOME
          </Link>
          <div className="mt-8">
            <StrikeMark size="hero" as="h1" />
          </div>
          <p className="sf-lede mt-6 max-w-[42ch]">
            Three guardians from the Unity build. Portraits are the real models; facts and tips match the headset.
          </p>
          <nav aria-label="Jump to monster" className="mt-8 flex flex-wrap gap-4">
            {LEVEL_KEYS.map((k) => (
              <a key={k} href={`#${k}`} className="sf-mono text-xs font-semibold text-[var(--ink-2)] hover:text-[var(--strike)]">
                {String(LEVELS[k].number).padStart(2, "0")} · {LEVELS[k].difficulty.toUpperCase()}
              </a>
            ))}
          </nav>
          {names.length > 0 && (
            <div className="mt-6 flex flex-wrap items-center gap-2 text-sm font-semibold text-[var(--ink-2)]">
              <label htmlFor="stars-player">Stars for</label>
              <select
                id="stars-player"
                value={player}
                onChange={(e) => choose(e.target.value)}
                className="rounded-lg border border-[var(--border)] bg-white px-2.5 py-1.5 text-sm font-semibold text-[var(--ink)]"
              >
                <option value="">No player</option>
                {names.map((n) => (
                  <option key={n} value={n}>
                    {shortName(n, 28)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </header>

        {LEVEL_KEYS.map((k, i) => (
          <MonsterRow key={k} levelKey={k} index={i} mastery={player ? mastery : null} player={player} />
        ))}

        {/* Gameplay demo — Level 2 capture; linked from landing “Watch the fight” */}
        <section id="demo" className="sf-demo-band scroll-mt-24" aria-labelledby="demo-title">
          <p className="sf-mono">
            <span className="sf-strike">04</span>
            <span className="text-[var(--ink-3)]"> —— GAMEPLAY</span>
          </p>
          <h2 id="demo-title" className="sf-h2 mt-3 !max-w-[14ch]">
            A Level 2 fight
          </h2>
          <p className="sf-body mt-4">Scripted Unity capture against the Crimson Warden — the same clip the dashboard walkthrough uses.</p>
          <div className="relative mt-8 max-w-3xl overflow-hidden rounded-[var(--radius-m)] border border-[var(--border)] bg-[var(--night)] aspect-video">
            <DemoVideo
              mp4={DEMO_CLIP.mp4}
              webm={DEMO_CLIP.webm}
              poster={DEMO_CLIP.poster}
              label={DEMO_CLIP.alt}
              fallback={
                <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-2 px-6 text-center text-[var(--paper)]">
                  <p className="sf-mono text-[10px] text-[var(--strike)]">DEMO CLIP</p>
                  <p className="text-sm font-semibold">Level 2 capture lives in public/video/</p>
                </div>
              }
            />
          </div>
          <p className="mt-3 text-xs font-medium text-[var(--ink-3)]">{demoCredit()}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/demo" className="sf-cta">
              Open demo page
            </Link>
            <Link to="/dashboard" className="sf-cta-ghost">
              Open dashboard
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
