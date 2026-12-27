import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import PublicPage from "../components/landing/PublicPage.jsx";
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
  { id: "connecting", label: "Connecting" },
  { id: "negotiating", label: "Handshake" },
  { id: "live", label: "Live" },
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
            <p className="t-h3">{s.label}</p>
            <p className="mt-0.5 text-sm text-[var(--ink-3)]">{state === "done" ? "Done" : state === "current" ? "In progress" : "Waiting"}</p>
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
  if (!live || !stats) return { label: "No video", tone: "off" };
  const smooth = (stats.fps == null || stats.fps >= 24) && (stats.rttMs == null || stats.rttMs < 200);
  return smooth ? { label: "Smooth", tone: "ok" } : { label: "Unstable", tone: "warn" };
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
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 bg-[var(--surface)] px-4 py-2.5">
      <p className="text-[0.95rem] text-[var(--ink-2)]">
        Cheer for <span className="font-semibold text-[var(--ink)]">{fight.playerName}</span>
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
    <button type="button" onClick={onClick} disabled={disabled} className={`${solid ? "strike-btn strike-btn--sm" : "line-btn line-btn--sm"} disabled:pointer-events-none disabled:opacity-45`}>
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
      <span className="mr-2 inline-flex items-center gap-2 text-[0.95rem] font-semibold text-[var(--ink-2)]">
        <span className={`sf-live-dot ${live ? "" : "is-off"} ${live || phase === "connecting" || phase === "negotiating" ? "status-live" : ""}`} aria-hidden />
        {{ live: "Live", connecting: "Connecting", negotiating: "Handshake", disconnected: "Disconnected" }[phase] || phase}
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
          <StudioError title="Server unreachable" message={waitingText(phase, headsetOnline)} onRetry={retry} />
        </div>
      )}

      <div className="sf-panel mt-5 overflow-hidden">
        <div className="sf-panel-head">
          <p className="text-[0.95rem] font-semibold">
            Room {room} <span className="ml-3 tabular-nums text-[var(--ink-3)]">{fmtElapsed(elapsed)}</span>
          </p>
          <p className="text-[0.95rem] text-[var(--ink-2)]">{h.label}</p>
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
              <span className="absolute left-1/2 top-3 z-[3] -translate-x-1/2 inline-flex items-center gap-2 rounded-sm bg-black/75 px-3 py-1 text-sm font-semibold tabular-nums text-[var(--ink)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--strike)] status-live" aria-hidden />
                Live {fmtElapsed(elapsed)}
              </span>
            </>
          ) : phase !== "disconnected" ? (
            <div className="absolute inset-0 z-[1] flex flex-col items-center justify-center gap-4 px-6 text-center">
              <p className="t-h2 max-w-[18ch] !text-[clamp(1.6rem,1rem+2.4vw,3rem)] text-[var(--ink)]">{waitingTitle(phase, headsetOnline)}</p>
              <p className="hidden max-w-[52ch] text-base text-[var(--ink-2)] sm:block">{waitingText(phase, headsetOnline)}</p>
            </div>
          ) : null}
        </div>
      </div>

      {!live && <p className="mt-2 text-sm text-[var(--ink-2)] sm:hidden">{waitingText(phase, headsetOnline)}</p>}
      {!live && <CommentaryBelow />}
      <CheerBar />
      <div className="mt-3">
        <CommentaryControls />
      </div>

      {error && (
        <p className="mt-4 bg-[var(--bad-soft)] px-4 py-3 text-[0.95rem] text-[var(--bad-ink)]" role="alert">
          Stream error: {error}
        </p>
      )}

      <section className="sf-panel mt-5" aria-label="Stream health">
        <div className="sf-panel-head">
          <h2 className="t-h3">Stream health</h2>
          <span className="text-[0.95rem] text-[var(--ink-2)]">{h.label}</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
          {[
            ["Headset", headsetOnline == null ? "—" : headsetOnline ? "Online" : "Offline"],
            ["Resolution", stats?.width ? `${stats.width}×${stats.height}` : "—"],
            ["Frame rate", stats?.fps != null ? `${stats.fps} fps` : "—"],
            ["Bitrate", stats?.kbps != null ? `${(stats.kbps / 1000).toFixed(1)} Mbps` : "—"],
            ["Round trip", stats?.rttMs != null ? `${stats.rttMs} ms` : "—"],
            ["Packets lost", stats ? String(stats.packetsLost) : "—"],
          ].map(([k, v]) => (
            <div key={k} className="px-5 py-4">
              <p className="t-kicker">{k}</p>
              <p className="t-figure-sm mt-2 !text-2xl">{v}</p>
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
            <h1 className="text-[var(--ink)]">Broadcast</h1>
            <p className="t-body mt-5 max-w-[58ch]">{DESCRIPTION}</p>
          </div>
          {actions}
        </header>
      )}
    />
  );
}

export default function BroadcastView() {
  const room = useRoom();
  return (
    <PublicPage title="Broadcast" className="bc-page">
      <BroadcastPanel
        room={room}
        header={(actions) => (
          <div className="bc-head">
            <h1 className="h-page">Live broadcast</h1>
            <div>
              <p>{DESCRIPTION}</p>
              {actions}
            </div>
          </div>
        )}
      />
    </PublicPage>
  );
}
