import { useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../lib/api.js";
import { levelName } from "../lib/game.js";
import { formatKcal } from "../lib/fitness.js";
import { formatDuration, formatNumber, formatShortDate } from "../lib/format.js";
import { beatTips, cleanName, NAME_MAX, shortName } from "../lib/engage.js";
import { useApi } from "../hooks/useApi.js";
import PublicPage from "../components/landing/PublicPage.jsx";
import { EmptyState, Skeleton } from "../components/ui/Feedback.jsx";
import Icon from "../components/ui/Icon.jsx";
import Confetti from "../components/ui/Confetti.jsx";
import { MONSTER_IMAGES } from "../lib/monsters.js";

// strikefit.vercel.app/challenge/<sessionId>: a friend's stored fight, and a check whether a typed name has beaten it.
// The link carries only the session id; the score comes from the API, so it can't be forged in the URL. No accounts:
// the check matches the exact name typed on the headset.

const OUTCOME = { victory: "won", defeat: "lost", abandoned: "left", timeout: "ran out of time on" };

function Result({ r }) {
  if (!r) return null;
  if (!r.found) {
    return (
      <div className="mt-4 bg-[var(--surface-muted)] px-4 py-3 text-sm font-medium text-[var(--ink-secondary)]" role="status">
        No fights under <span className="font-bold text-[var(--ink)]">{shortName(r.name, 32)}</span> yet. Names must match the one picked on the headset exactly, capitals included.
      </div>
    );
  }
  if (r.beaten) {
    return (
      <div className="pop-in mt-4 bg-[var(--good-soft)] px-4 py-3 text-sm font-semibold text-[var(--good-ink)]" role="status">
        <p className="flex items-center gap-2 text-base font-extrabold">
          <Icon name="trophy" className="h-5 w-5" /> Challenge beaten!
        </p>
        <p className="mt-1">
          {shortName(r.name, 32)}'s best on {levelName(r.level)} is {formatNumber(r.bestScore)}, {formatNumber(r.gap)} above the target.
        </p>
      </div>
    );
  }
  return (
    <div className="mt-4 bg-[var(--accent-soft)] px-4 py-3 text-sm font-semibold text-[var(--ink)]" role="status">
      <p className="text-base font-extrabold">Not beaten yet, and that's fine.</p>
      <p className="mt-1">
        {r.sessionsOnLevel
          ? `${shortName(r.name, 32)}'s best on ${levelName(r.level)} so far is ${formatNumber(r.bestScore)} (${formatNumber(Math.abs(r.gap))} below the target). The tips below can help.`
          : `${shortName(r.name, 32)} hasn't fought ${levelName(r.level)} yet. Give it a go when you're ready.`}
      </p>
    </div>
  );
}

export default function ChallengeView() {
  const { sessionId } = useParams();
  const { data, error } = useApi(() => api.challengeCard(sessionId), [sessionId]);
  const [name, setName] = useState("");
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState(null);
  const [problem, setProblem] = useState(null);
  const [burst, setBurst] = useState(0);

  const s = data?.session;
  const check = async (e) => {
    e.preventDefault();
    const typed = cleanName(name, NAME_MAX);
    if (!typed) return setProblem("Type the name you use on the headset.");
    setChecking(true);
    setProblem(null);
    try {
      const r = await api.challengeCheck(sessionId, typed);
      setResult(r);
      if (r.beaten) setBurst(Date.now());
    } catch (err) {
      setProblem(err.status === 400 ? err.message : "Couldn't check right now. Try again in a moment.");
    } finally {
      setChecking(false);
    }
  };

  const title = s ? `Beat ${shortName(s.playerName, 20)} on ${levelName(s.level)}` : "Challenge";
  return (
    <PublicPage title={title}>
      {error ? (
        <div className="wrap py-20">
          <EmptyState
            icon="search"
            title={error.status === 404 ? "This challenge doesn't exist" : error.status === 409 ? "This fight is still being played" : "The challenge will appear here"}
            description={error.status === 404 ? "The fight may have been deleted. Ask your friend for a new link." : error.status === 409 ? "Open the link again once it has finished." : "It loads as soon as the server answers (a sleeping server can take a minute)."}
          />
        </div>
      ) : !s ? (
        <div className="wrap grid gap-8 py-16 lg:grid-cols-2" aria-busy="true">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      ) : (
        <>
          {/* the target: the guardian, the name to beat and the one number that matters */}
          <section className="duel" data-level={s.level} aria-labelledby="duel-title">
            <img src={MONSTER_IMAGES[s.level]?.webp[960]} alt="" className="duel-art" />
            <div className="duel-copy">
              <h1 id="duel-title">
                Beat {shortName(s.playerName, 28)} on {levelName(s.level)}
              </h1>
              <p>
                {shortName(s.playerName, 28)} {OUTCOME[s.outcome] || "fought"} {levelName(s.level)} on {formatShortDate(s.startedAt)}.
              </p>
              <p className="duel-score">
                <b>{formatNumber(s.score)}</b> score to beat
              </p>
              <dl>
                {[
                  ["Fight length", formatDuration(s.durationSec)],
                  ["Energy", data.estimatedCalories != null ? formatKcal(data.estimatedCalories) : "—", data.estimatedCalories != null ? "estimated" : "no swings recorded"],
                  ["Full-power swings", formatNumber(data.fullSwings)],
                ].map(([k, v, sub]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>
                      {v}
                      {sub && <small>{sub}</small>}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>

          <div className="wrap duel-rest">
            <div>
              <form onSubmit={check} className="relative">
                <Confetti fire={burst} />
                <label htmlFor="challenger" className="t-h2 block !text-[clamp(1.5rem,1rem+1.8vw,2.4rem)]">
                  Already played? Check your name
                </label>
                <p className="mt-3 max-w-[46ch] leading-relaxed text-[var(--ink-2)]">Looks for any of your finished fights on {levelName(s.level)} with a higher score.</p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <input
                    id="challenger"
                    value={name}
                    onChange={(e) => setName(e.target.value.slice(0, NAME_MAX))}
                    maxLength={NAME_MAX}
                    autoComplete="nickname"
                    placeholder="Your headset name"
                    className="field min-w-0 flex-1"
                  />
                  <button type="submit" className="strike-btn" disabled={checking}>
                    <span>{checking ? "Checking…" : "Check"}</span>
                  </button>
                </div>
                {problem && (
                  <p role="alert" className="mt-2 text-sm font-semibold text-[var(--bad)]">
                    {problem}
                  </p>
                )}
                <Result r={result} />
              </form>

            </div>

            <section aria-labelledby="tips-title">
              <h2 id="tips-title" className="t-h2 !text-[clamp(1.5rem,1rem+1.8vw,2.4rem)]">
                How to beat this score
              </h2>
              <ul className="duel-tips">
                {beatTips(s.level).map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
                <li>Stop if you feel dizzy or in pain.</li>
              </ul>
              <p className="mt-6 max-w-[60ch] text-sm leading-relaxed text-[var(--ink-3)]">
                Tips come from the game's design notes; tuning is still in progress. kcal is an estimate from fight length and swing strength, not a measurement.
              </p>
            </section>
          </div>
        </>
      )}
    </PublicPage>
  );
}
