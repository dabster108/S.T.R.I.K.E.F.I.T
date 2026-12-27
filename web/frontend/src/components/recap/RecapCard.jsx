import { forwardRef, useEffect, useMemo, useState } from "react";
import { api } from "../../lib/api.js";
import { clampSpeed, levelName } from "../../lib/game.js";
import { formatKcal } from "../../lib/fitness.js";
import { formatDateTime, formatNumber } from "../../lib/format.js";
import { useApi } from "../../hooks/useApi.js";
import { useElementWidth } from "../charts/useElementWidth.js";
import Button from "../ui/Button.jsx";
import Icon from "../ui/Icon.jsx";
import ShareChallenge from "../engage/ShareChallenge.jsx";
import { toast } from "../../lib/toast.js";
import Poster, { PosterFacts, PosterFigure, PosterName, levelHue } from "../share/Poster.jsx";

// A shareable 1080 x 1350 recap of one session. Everything on it comes from the stored session,
// its events, the player's other sessions and their unlocked badges; a number that doesn't exist is
// left off the card, never filled in. Calories always carry the word "estimated".

export const CARD_W = 1080;
export const CARD_H = 1350;

const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const P = (e) => (e.payload && typeof e.payload === "object" && !Array.isArray(e.payload) ? e.payload : {});
const OUTCOME = { victory: "Victory", defeat: "Defeat" };

// Peak swing speed and best combo from the stored events; null when the session has none.
export function sessionPeaks(events) {
  let speed = null;
  let combo = null;
  for (const e of events || []) {
    const p = P(e);
    if (e.type === "hit" && isNum(p.swingSpeed)) speed = Math.max(speed ?? 0, clampSpeed(p.swingSpeed)); // the game caps at 8 m/s; the stored speed is raw
    if ((e.type === "hit" || e.type === "hp") && isNum(p.combo)) combo = Math.max(combo ?? 0, p.combo);
  }
  return { peakSpeed: speed, bestCombo: combo };
}

// This session against the mean of the player's other finished sessions. Needs 2+ sessions with data.
export function versusAverage(series, sessionId) {
  const done = (series || []).filter((s) => s.status !== "live");
  const me = done.find((s) => s.id === sessionId);
  const others = done.filter((s) => s.id !== sessionId);
  if (!me || !others.length) return null;
  const row = (label, pick, fmt) => {
    const mine = pick(me);
    const rest = others.map(pick).filter(isNum);
    if (!isNum(mine) || !rest.length) return null;
    const avg = rest.reduce((a, v) => a + v, 0) / rest.length;
    return { label, mine: fmt(mine), avg: fmt(avg), diff: mine - avg, count: rest.length };
  };
  const rows = [
    row("Score", (s) => s.score, (v) => formatNumber(v)),
    row("Estimated energy", (s) => s.estimatedCalories, (v) => formatKcal(v)),
  ].filter(Boolean);
  return rows.length ? rows : null;
}

// "Daily goal: 42 / 100 kcal (estimated), 42%" for the local day (Asia/Kathmandu, the API's default) the session started on.
const GOAL_UNIT = { kcal: "kcal (estimated)", fullSwings: "full-power swings", activeMinutes: "active minutes", xp: "XP" };
export function goalRecapLine(days, startedAt) {
  if (!days?.length || !startedAt) return null;
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(startedAt));
  const d = days.find((x) => x.date === day);
  if (!d || !d.goal || !d.progress) return null;
  const v = d.goal.metric === "kcal" ? Math.round(d.progress.value * 10) / 10 : Math.round(d.progress.value);
  return { met: d.met, text: d.met ? `Daily goal reached: ${v} / ${d.goal.target} ${GOAL_UNIT[d.goal.metric]}` : `Daily goal: ${v} / ${d.goal.target} ${GOAL_UNIT[d.goal.metric]} (${d.progress.percent}%)` };
}

// Fixed-size card. No transforms on this element: the preview scales a parent, so exporting this node is pixel-exact.
export const RecapCard = forwardRef(function RecapCard({ session, kcal, peakSpeed, bestCombo, badges = [], versus, goalLine = null }, ref) {
  const tiles = [
    isNum(peakSpeed) && { label: "Peak swing speed", value: peakSpeed.toFixed(1), sub: "metres per second" },
    isNum(bestCombo) && { label: "Best combo", value: formatNumber(bestCombo), sub: "hits in a row" },
    session.xp > 0 && { label: "XP gained", value: `+${formatNumber(session.xp)}` },
    { label: "Score", value: formatNumber(session.score), sub: `${formatNumber(session.hitCount)} hits` },
  ].filter(Boolean);
  const won = session.outcome === "victory";
  return (
    <Poster
      ref={ref}
      w={CARD_W}
      h={CARD_H}
      hue={levelHue(session.level)}
      meta={formatDateTime(session.startedAt)}
      foot={<>Calories are estimated from fight length and swing strength with an assumed body mass, not measured. · strikefit.vercel.app</>}
    >
      <PosterName style={{ marginTop: 54 }}>{session.playerName}</PosterName>
      <div style={{ display: "flex", gap: 22, marginTop: 20, fontSize: 36, fontWeight: 600 }}>
        <span style={{ color: won ? "var(--good-ink)" : "var(--bad-ink)" }}>{OUTCOME[session.outcome] || session.outcome}</span>
        <span style={{ color: "var(--ink-2)" }}>on {levelName(session.level)}</span>
      </div>

      <PosterFigure
        style={{ marginTop: 50 }}
        label="Estimated energy use"
        value={isNum(kcal) ? (kcal < 10 ? kcal.toFixed(1) : Math.round(kcal)) : "—"}
        unit="kcal (estimated)"
      />

      <PosterFacts items={tiles} style={{ marginTop: 44 }} />

      {badges.length > 0 && (
        <div style={{ marginTop: 6, fontSize: 28, lineHeight: 1.35 }}>
          <span style={{ color: "var(--ink-2)" }}>Badges unlocked: </span>
          <span style={{ fontWeight: 600, color: "var(--warn-ink)" }}>
            {badges.slice(0, 4).map((b) => b.name).join(", ")}
            {badges.length > 4 ? ` and ${badges.length - 4} more` : ""}
          </span>
        </div>
      )}

      {versus && (
        <div style={{ marginTop: 28, fontSize: 26, fontWeight: 600, color: "var(--ink-secondary)", lineHeight: 1.35 }}>
          <span style={{ color: "var(--muted)" }}>vs your average of {versus[0].count} other session{versus[0].count === 1 ? "" : "s"}: </span>
          {versus.map((r, i) => (
            <span key={r.label}>
              {i > 0 && " · "}
              {r.label} {r.mine} <span style={{ color: r.diff >= 0 ? "var(--good-ink)" : "var(--bad-ink)", fontWeight: 700 }}>({r.diff >= 0 ? "+" : "−"}{r.label === "Score" ? formatNumber(Math.abs(r.diff)) : Math.abs(r.diff).toFixed(1)})</span>
            </span>
          ))}
        </div>
      )}

      {goalLine && (
        <div style={{ marginTop: 24, fontSize: 28, fontWeight: 700, color: goalLine.met ? "var(--good-ink)" : "var(--ink-secondary)" }}>
          {goalLine.text}
        </div>
      )}
    </Poster>
  );
});

// Waits for web fonts, renders the node to a PNG blob.
export async function renderPng(node) {
  if (document.fonts?.ready) await document.fonts.ready;
  const { toBlob } = await import("html-to-image");
  const opts = { width: CARD_W, height: CARD_H, pixelRatio: 1, cacheBust: true };
  // The first pass can miss images/fonts that were still being fetched; the second is the real one.
  await toBlob(node, opts);
  return toBlob(node, opts);
}

// Preview of the card with Export / Share. data: GET /api/sessions/:id
export default function RecapPanel({ data }) {
  const s = data.session;
  const [ref, width] = useElementWidth(CARD_W);
  const [node, setNode] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const player = useApi(() => api.player(s.playerName), [s.playerName]);
  const ach = useApi(() => api.playerAchievements(s.playerName), [s.playerName]);
  const goals = useApi(() => api.playerGoals(s.playerName, 30), [s.playerName]);

  const { peakSpeed, bestCombo } = useMemo(() => sessionPeaks(data.events), [data.events]);
  const versus = useMemo(() => versusAverage(player.data?.series, s.id), [player.data, s.id]);
  const badges = (ach.data?.badges || []).filter((b) => b.unlocked && b.sessionId === s.id);
  const goalLine = useMemo(() => goalRecapLine(goals.data?.days, s.startedAt), [goals.data, s.startedAt]);
  const scale = Math.min(1, width / CARD_W);
  const ready = !player.loading && !ach.loading && !goals.loading; // export only once the badges and averages have loaded (or failed)

  useEffect(() => setNote(null), [s.id]);

  const file = async () => new File([await renderPng(node)], `strikefit-${s.playerName.replace(/[^a-z0-9]+/gi, "_")}-${s.id.slice(0, 8)}.png`, { type: "image/png" });
  const download = (f) => {
    const url = URL.createObjectURL(f);
    const a = Object.assign(document.createElement("a"), { href: url, download: f.name });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const run = async (share) => {
    if (!node || busy) return;
    setBusy(true);
    setNote(null);
    try {
      const f = await file();
      if (share && navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], title: "My STRIKEFIT session" });
      else {
        download(f);
        toast.good("Image saved", f.name);
      }
    } catch (err) {
      if (err?.name !== "AbortError") {
        setNote("Couldn't create the image. Try again.");
        toast.bad("Couldn't create the image", "Try again in a moment.");
      }
    } finally {
      setBusy(false);
    }
  };
  const canShare = typeof navigator !== "undefined" && typeof navigator.canShare === "function";

  return (
    <div>
      <div ref={ref} className="mx-auto w-full max-w-[540px]">
        <div className="overflow-hidden rounded-2xl border border-[var(--border)] shadow-[var(--shadow-lift)]" style={{ height: CARD_H * scale }}>
          <div style={{ width: CARD_W, height: CARD_H, transform: `scale(${scale})`, transformOrigin: "top left" }}>
            <RecapCard ref={setNode} session={s} kcal={data.fitness?.estimatedCalories} peakSpeed={peakSpeed} bestCombo={bestCombo} badges={badges} versus={versus} goalLine={goalLine} />
          </div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <Button variant="primary" size="md" icon="download" onClick={() => run(false)} disabled={!node || busy || !ready}>
          {busy ? "Creating image…" : "Download PNG"}
        </Button>
        {canShare && (
          <Button size="md" icon="external" onClick={() => run(true)} disabled={!node || busy || !ready}>
            Share
          </Button>
        )}
        <ShareChallenge sessionId={s.id} playerName={s.playerName} level={levelName(s.level)} size="md" />
      </div>
      {note && (
        <p role="alert" className="mt-3 flex items-center justify-center gap-2 text-sm font-semibold text-[var(--bad)]">
          <Icon name="info" className="h-4 w-4" /> {note}
        </p>
      )}
      <p className="mt-3 text-center text-xs font-medium text-[var(--muted)]">1080 × 1350 px. Only numbers recorded for this session appear on the card.</p>
    </div>
  );
}
