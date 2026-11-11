import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Brand } from "../components/landing/LandingNav.jsx";
import { useDocTitle } from "../hooks/useDocTitle.js";
import { useBroadcast } from "../hooks/useBroadcast.js";
import { LiveOverlay } from "../components/live/LiveHud.jsx";
import { ReactionBar, ReactionLayer } from "../components/live/Reactions.jsx";
import { CaptionBar, CommentaryOverlay, useStageCommentary } from "../components/live/arena/Commentary.jsx";
import CommentaryControls from "../components/live/arena/CommentaryControls.jsx";
import { useLiveIds, useLiveSession } from "../live/LiveProvider.jsx";
import { copyText } from "../lib/toast.js";
import { StudioError } from "../components/studio/StudioEmpty.jsx";

const STEPS = [
  { id: "connecting", label: "CONNECTING" },
  { id: "negotiating", label: "HANDSHAKE" },
  { id: "live", label: "LIVE" },
];

function waitingText(phase, headsetOnline) {
  if (phase === "disconnected") return "Can't reach the STRIKEFIT server. Retrying automatically…";
  if (phase === "connecting" && headsetOnline === false) return "Server connected. Waiting for the headset: start the STRIKEFIT game on the Quest.";
  if (phase === "connecting") return "Connecting to the STRIKEFIT server… (a sleeping server can take up to a minute to wake)";
  return "Headset found. Exchanging the WebRTC handshake…";
}

function waitingTitle(phase, headsetOnline) {
  if (phase === "disconnected") return "Server unreachable";
  if (phase === "connecting" && headsetOnline === false) return "Waiting for the headset";
  if (phase === "connecting") return "Connecting to the server";
  return "Starting the stream";
}

function Timeline({ phase }) {
  const idx = STEPS.findIndex((s) => s.id === phase);
  const current = phase === "disconnected" ? -1 : idx;
  return (
    <ol className="sf-bc-timeline" aria-label="Connection progress">
      {STEPS.map((s, i) => {
        const state = current > i || (current === i && phase === "live") ? "done" : current === i ? "current" : "todo";
        return (
          <li key={s.id} className={`sf-bc-step is-${state}`} aria-current={state === "current" ? "step" : undefined}>
            <p className="sf-mono">
              <span className="text-[var(--strike)]">{String(i + 1).padStart(2, "0")}</span> / {s.label}
            </p>
            <p className="sf-mono mt-1 text-[10px] text-[var(--ink-3)]">
              {state === "done" ? "DONE" : state === "current" ? "IN PROGRESS" : "WAITING"}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

function fmtElapsed(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  const h = Math.floor(m / 60);
  if (h > 0) return `${String(h).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function useElapsedSec(running) {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    if (!running) return setSec(0);
    const t0 = Date.now();
    const id = setInterval(() => setSec(Math.floor((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(id);
  }, [running]);
  return sec;
}

function health(live, stats) {
  if (!live || !stats) return { label: "NO VIDEO", tone: "off" };
  const smooth = (stats.fps == null || stats.fps >= 24) && (stats.rttMs == null || stats.rttMs < 200);
  return smooth ? { label: "SMOOTH", tone: "ok" } : { label: "UNSTABLE", tone: "warn" };
}

function useFirstFight() {
  const ids = useLiveIds();
  const entry = useLiveSession(ids[0] || "__none__");
  return entry && entry.session.status === "live" ? entry.session : null;
}
function CheerBar() {
  const fight = useFirstFight();
  if (!fight) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border border-[var(--border)] px-4 py-2.5">
      <p className="sf-mono text-[var(--ink-2)]">
        CHEERING · <span className="text-[var(--ink)]">{fight.playerName}</span>
      </p>
      <ReactionBar sessionId={fight.id} />
    </div>
  );
}
function CheerLayer() {
  const fight = useFirstFight();
  return fight ? <ReactionLayer sessionId={fight.id} tone="overlay" /> : null;
}
function CommentaryLayer() {
  const fight = useFirstFight();
  return fight ? <CommentaryOverlay id={fight.id} /> : null;
}
function CommentaryBar({ id }) {
  const entry = useLiveSession(id);
  const commentary = useStageCommentary(id, entry, { speak: true });
  return (
    <div className="mt-3">
      <CaptionBar commentary={commentary} />
    </div>
  );
}
function CommentaryBelow() {
  const fight = useFirstFight();
  return fight ? <CommentaryBar id={fight.id} /> : null;
}

function Pill({ children, onClick, disabled, solid = false }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={solid ? "sf-cta disabled:opacity-40" : "sf-cta-ghost disabled:opacity-40"}>
      {children}
    </button>
  );
}

function BroadcastPanel({ room, header }) {
  const { phase, headsetOnline, error, stream, stats, retry } = useBroadcast(room);
  const video = useRef(null);
  const frame = useRef(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (video.current && video.current.srcObject !== stream) video.current.srcObject = stream;
  }, [stream]);

  const live = phase === "live";
  const elapsed = useElapsedSec(live);
  const h = health(live, stats);

  const copyLink = async () => {
    const url = `${window.location.origin}/broadcast${room === "strikefit" ? "" : `?room=${encodeURIComponent(room)}`}`;
    if (await copyText(url, "Broadcast link")) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const actions = (
    <div className="flex flex-wrap items-center gap-2">
      <span className="sf-mono inline-flex items-center gap-2">
        <span className={`sf-live-dot ${live ? "" : "is-off"} ${live || phase === "connecting" || phase === "negotiating" ? "status-live" : ""}`} aria-hidden />
        {live ? "LIVE" : phase.toUpperCase()}
      </span>
      <Pill onClick={copyLink}>{copied ? "Copied" : "Copy link"}</Pill>
      <Pill onClick={retry} disabled={phase === "disconnected"}>
        Reconnect
      </Pill>
      <Pill solid onClick={() => frame.current?.requestFullscreen?.()} disabled={!live}>
        Fullscreen
      </Pill>
    </div>
  );

  return (
    <>
      {header(actions)}

      {!live && phase !== "disconnected" && <Timeline phase={phase} />}

      {phase === "disconnected" && (
        <div className="mt-5">
          <StudioError code="E_UNREACHABLE" title="Server unreachable" message={waitingText(phase, headsetOnline)} onRetry={retry} />
        </div>
      )}

      <div className="sf-panel mt-5 overflow-hidden">
        <div className="sf-panel-head">
          <p className="sf-mono">
            <span className="text-[var(--strike)]">LIVE</span> · ROOM {String(room).toUpperCase()} · {fmtElapsed(elapsed)}
          </p>
          <p className="sf-mono text-[var(--ink-3)]">
            {stats?.width ? `${stats.width}×${stats.height}` : "—"} · {stats?.rttMs != null ? `${stats.rttMs} MS` : "— LATENCY"} · {h.label}
          </p>
        </div>

        <div
          ref={frame}
          className={`bc-stage relative aspect-video w-full overflow-hidden ${live ? "bg-[var(--night)]" : "bg-[var(--paper)]"} ${live ? "" : "max-sm:aspect-auto max-sm:min-h-[18rem]"}`}
        >
          <video ref={video} autoPlay playsInline muted className={`relative h-full w-full object-contain ${live ? "" : "invisible"}`} />
          {live && <LiveOverlay />}
          {live && <CheerLayer />}
          {live && <CommentaryLayer />}

          {live ? (
            <>
              <span className="pointer-events-none absolute left-3 top-3 z-[3] sf-mono text-[10px] text-white/70">TL · ROOM/{room}</span>
              <span className="pointer-events-none absolute right-3 top-3 z-[3] sf-mono text-[10px] text-white/70">
                TR · {headsetOnline ? "HMD ONLINE" : headsetOnline === false ? "HMD OFFLINE" : "HMD …"}
              </span>
              <span className="absolute left-1/2 top-3 z-[3] -translate-x-1/2 sf-mono inline-flex items-center gap-2 rounded bg-black/45 px-2.5 py-1 text-[10px] text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--strike)] status-live" aria-hidden />
                LIVE {fmtElapsed(elapsed)}
              </span>
            </>
          ) : phase !== "disconnected" ? (
            <div className="absolute inset-0 z-[1] flex flex-col items-center justify-center gap-4 px-6 text-center">
              <p className="sf-mono text-[var(--strike)]">03 — BROADCAST</p>
              <p className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight text-[var(--ink)] sm:text-4xl">{waitingTitle(phase, headsetOnline)}</p>
              <p className="sf-mono hidden max-w-md text-[11px] text-[var(--ink-3)] sm:block">{waitingText(phase, headsetOnline)}</p>
            </div>
          ) : null}
        </div>
      </div>

      {!live && <p className="mt-2 sf-mono text-[var(--ink-3)] sm:hidden">{waitingText(phase, headsetOnline)}</p>}
      {!live && <CommentaryBelow />}
      <CheerBar />
      <div className="mt-3">
        <CommentaryControls />
      </div>

      {error && (
        <p className="mt-4 border border-[var(--border)] px-4 py-3 sf-mono text-[var(--bad)]" role="alert">
          E_STREAM · {error}
        </p>
      )}

      <section className="sf-panel mt-5" aria-label="Stream health">
        <div className="sf-panel-head">
          <div>
            <p className="sf-mono text-[var(--strike)]">04 — HEALTH</p>
            <h2 className="mt-1 font-[family-name:var(--font-display)] text-xl font-bold tracking-tight">Stream health</h2>
          </div>
          <span className="sf-mono">{h.label}</span>
        </div>
        <div className="grid grid-cols-2 gap-px bg-[var(--border)] md:grid-cols-3 xl:grid-cols-6">
          {[
            ["HEADSET", headsetOnline == null ? "—" : headsetOnline ? "ONLINE" : "OFFLINE"],
            ["RESOLUTION", stats?.width ? `${stats.width}×${stats.height}` : "—"],
            ["FRAME RATE", stats?.fps != null ? `${stats.fps} FPS` : "—"],
            ["BITRATE", stats?.kbps != null ? `${(stats.kbps / 1000).toFixed(1)} MBPS` : "—"],
            ["ROUND TRIP", stats?.rttMs != null ? `${stats.rttMs} MS` : "—"],
            ["PKT LOST", stats ? String(stats.packetsLost) : "—"],
          ].map(([k, v]) => (
            <div key={k} className="bg-[var(--paper)] px-4 py-3.5">
              <p className="sf-mono text-[10px] text-[var(--ink-3)]">{k}</p>
              <p className="mt-1 font-[family-name:var(--font-display)] text-lg font-bold tracking-tight tabular-nums">{v}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function useRoom() {
  const [params] = useSearchParams();
  return (params.get("room") || "strikefit").trim() || "strikefit";
}

const DESCRIPTION = "The player's headset view, streamed straight from the Quest over WebRTC. Opening this page starts the stream; nothing needs to be pressed on the headset.";

export function DashboardBroadcastView() {
  const room = useRoom();
  useDocTitle("Broadcast");
  return (
    <BroadcastPanel
      room={room}
      header={(actions) => (
        <header className="sf-overview-hero !border-b-0 !pb-2 !mb-0">
          <div>
            <p className="sf-mono">
              <span className="text-[var(--strike)]">03</span> — REALTIME · BROADCAST
            </p>
            <h1 className="mt-3 text-[var(--ink)]">
              Broadcast
            </h1>
            <p className="sf-lede mt-4 max-w-[42ch]">{DESCRIPTION}</p>
          </div>
          <div className="flex flex-col items-start gap-3 sm:items-end">{actions}</div>
        </header>
      )}
    />
  );
}

export default function BroadcastView() {
  const room = useRoom();
  useEffect(() => {
    document.title = "Broadcast · STRIKEFIT";
  }, []);

  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)]">
      <header className="border-b border-[var(--border)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/" aria-label="STRIKEFIT home">
            <Brand />
          </Link>
          <Link to="/dashboard" className="sf-cta-ghost !min-h-10 !px-4 text-sm">
            Open dashboard
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <BroadcastPanel
          room={room}
          header={(actions) => (
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="sf-mono text-[var(--strike)]">LIVE BROADCAST</p>
                <h1 className="mt-2 font-[family-name:var(--font-display)] text-[length:var(--fs-h1)] font-bold tracking-tight">Live broadcast</h1>
                <p className="sf-lede mt-2">{DESCRIPTION}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">{actions}</div>
            </div>
          )}
        />
      </main>
    </div>
  );
}
