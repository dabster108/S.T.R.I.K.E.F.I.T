import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import PublicPage from "../components/landing/PublicPage.jsx";
import Poster, { PosterName, display, levelHue } from "../components/share/Poster.jsx";
import { buttonClass } from "../components/ui/Button.jsx";
import { SegmentedControl } from "../components/ui/Controls.jsx";
import Icon from "../components/ui/Icon.jsx";
import MonsterPortrait from "../components/ui/MonsterPortrait.jsx";
import { downloadBlob } from "../components/wrapped/exportPng.js";
import { useReducedMotion } from "../hooks/motion.js";
import { LEVELS, SWING_SPEED_CAP, TIER_LABEL, roundToInt, swingBands } from "../lib/game.js";
import { MONSTER_IMAGES } from "../lib/monsters.js";
import {
  GUARD,
  PRACTICE_LEVELS,
  applySwing,
  createDragTracker,
  createGravityFilter,
  createMotionEstimator,
  demoSpeed,
  guardAt,
  liveCombo,
  loadPrefs,
  newSession,
  savePrefs,
  summary,
} from "../lib/practice.js";
import { guardianForKey } from "../lib/story.js";

// /practice: swing at a guardian without a headset. Phone motion (DeviceMotion), a mouse / touch drag, or a demo swing; the
// damage, tiers, XP, combo and guard are the game's own numbers (lib/practice.js). Nothing is sent anywhere: the page makes no
// network request of its own, and only a best speed and the calibration are kept, in this browser's localStorage when allowed.

const TIER_COLOR = { none: "var(--border-strong)", tap: "var(--tier-tap)", light: "var(--tier-light)", medium: "var(--tier-medium)", full: "var(--tier-full)" };
const fmt = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : "-");
const LEVEL_OPTS = PRACTICE_LEVELS.map((k) => ({ id: k, label: `${LEVELS[k].name} · ${LEVELS[k].weapons.replace("Dual ", "").toLowerCase()}` }));
const MODE_OPTS = [
  { id: "drag", label: "Mouse / touch" },
  { id: "motion", label: "Phone motion" },
];

// A floating damage number over the guardian. Rises and fades (just fades under reduced motion / Calm mode).
function Pop({ pop, reduced, onDone }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !el.animate) {
      const t = setTimeout(onDone, 900);
      return () => clearTimeout(t);
    }
    const frames = reduced
      ? [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }]
      : [
          { opacity: 0, transform: "translate(-50%, 8px) scale(0.85)" },
          { opacity: 1, transform: "translate(-50%, -6px) scale(1.08)", offset: 0.18 },
          { opacity: 1, transform: "translate(-50%, -34px) scale(1)", offset: 0.7 },
          { opacity: 0, transform: "translate(-50%, -52px) scale(0.96)" },
        ];
    const a = el.animate(frames, { duration: 1000, easing: "cubic-bezier(.2,.7,.2,1)", fill: "forwards" });
    a.onfinish = onDone;
    return () => a.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <span
      ref={ref}
      className="pointer-events-none absolute whitespace-nowrap font-[family-name:var(--font-display)] text-5xl font-black leading-none [font-stretch:72%] sm:text-6xl"
      style={{ left: `${pop.x}%`, top: `${pop.y}%`, color: pop.tier === "none" ? "var(--muted)" : TIER_COLOR[pop.tier], transform: "translate(-50%, 0)", opacity: 0 }}
      aria-hidden
    >
      {pop.text}
    </span>
  );
}

// 0-8 m/s ruler with this level's bands; the marker sits at the last swing's estimate.
function SpeedRuler({ level, speed }) {
  const bands = swingBands(level, SWING_SPEED_CAP);
  return (
    <div>
      <div className="relative">
        <div className="hp-cut flex h-4 gap-[3px] overflow-hidden" aria-hidden>
          {bands.map((b) => (
            <span key={b.id} style={{ width: `${((b.to - b.from) / SWING_SPEED_CAP) * 100}%`, background: TIER_COLOR[b.id] }} />
          ))}
        </div>
        {Number.isFinite(speed) && (
          <span
            className="absolute -top-1.5 h-7 w-1.5 -translate-x-1/2 bg-[var(--ink)] ring-2 ring-[var(--surface)] transition-[left] duration-300"
            style={{ left: `${(Math.min(speed, SWING_SPEED_CAP) / SWING_SPEED_CAP) * 100}%` }}
            aria-hidden
          />
        )}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-[var(--muted)]">
        {bands.map((b) => (
          <li key={b.id} className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full" style={{ background: TIER_COLOR[b.id] }} aria-hidden />
            {b.label} {b.id === "none" ? `< ${b.from + b.to}` : `${fmt(b.from)}+`}
          </li>
        ))}
        <li>m/s</li>
      </ul>
    </div>
  );
}

function Stat({ label, value, hint }) {
  return (
    <div className="min-w-0">
      <dt className="t-kicker">{label}</dt>
      <dd className="t-figure-sm mt-1.5 whitespace-nowrap text-[var(--ink)]">
        {value}
        {hint && <span className="ml-1.5 font-[family-name:var(--font-ui)] text-sm font-medium text-[var(--ink-3)]">{hint}</span>}
      </dd>
    </div>
  );
}

// The shareable result card, rendered off screen at its exact size (1200 x 630) and turned into a PNG on demand.
function ResultCard({ cardRef, session, guardian }) {
  const s = summary(session);
  const l = LEVELS[session.level];
  return (
    <div aria-hidden style={{ position: "fixed", left: -20000, top: 0, pointerEvents: "none" }}>
      <Poster ref={cardRef} w={1200} h={630} hue={levelHue(session.level)} beam={[58, 94]} meta={`${l.name}, practice`} foot="Speeds are estimates from a phone or a mouse, not a VR controller. Practice only: not study data." pad={56} mark={38}>
        <img src={MONSTER_IMAGES[session.level].webp[480]} alt="" style={{ position: "absolute", right: 20, bottom: -60, height: 520, width: 420, objectFit: "contain", objectPosition: "50% 100%" }} />
        <PosterName size={62} style={{ marginTop: 40, maxWidth: 700 }}>
          {s.defeated ? `${guardian?.name || l.monster} is down` : `${roundToInt(s.damage)} damage to ${guardian?.name || l.monster}`}
        </PosterName>
        <div style={{ marginTop: 18, fontSize: 26, color: "var(--ink-2)" }}>
          {s.hits} hits in {s.swings} swings, best combo {s.bestCombo}
        </div>
        <div style={{ marginTop: "auto", display: "flex", gap: 56 }}>
          {[
            ["Best swing (est.)", `${fmt(s.bestSpeed)} m/s`],
            ["Full power", String(s.fullPower)],
            ["XP", String(s.xp)],
          ].map(([k, v]) => (
            <div key={k}>
              <div style={{ fontSize: 22, color: "var(--ink-2)" }}>{k}</div>
              <div style={{ ...display(60), marginTop: 8 }}>{v}</div>
            </div>
          ))}
        </div>
      </Poster>
    </div>
  );
}

export default function PracticeView() {
  const reduced = useReducedMotion();
  const [prefs, setPrefs] = useState(() => loadPrefs());
  const [level, setLevel] = useState(() => (PRACTICE_LEVELS.includes(prefs.level) ? prefs.level : "Easy"));
  const [session, setSession] = useState(() => newSession(level));
  const sessionRef = useRef(session);
  const [last, setLast] = useState(null);
  const [pops, setPops] = useState([]);
  // a touch screen is most likely a phone: start on phone motion (it still needs the safety tick); otherwise the mouse
  const [mode, setMode] = useState(() => (typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches ? "motion" : "drag"));
  const [clock, setClock] = useState(0);
  const t0 = useRef(typeof performance !== "undefined" ? performance.now() : 0);
  const now = () => (performance.now() - t0.current) / 1000;
  const n = useRef(0);
  const guardian = guardianForKey(level);
  const sens = prefs.sensitivity ?? 1;
  const scale = prefs.motionScale ?? 1;

  // the guard and the combo run on the session clock
  useEffect(() => {
    const id = setInterval(() => setClock(now()), 100);
    return () => clearInterval(id);
  }, []);
  const guard = guardAt(clock);

  const updatePrefs = (patch) =>
    setPrefs((p) => {
      const next = { ...p, ...patch };
      savePrefs(next);
      return next;
    });

  const startOver = useCallback(
    (lv = level) => {
      const s = newSession(lv);
      sessionRef.current = s;
      setSession(s);
      setLast(null);
      setPops([]);
      t0.current = performance.now();
      setClock(0);
    },
    [level]
  );

  const pickLevel = (lv) => {
    setLevel(lv);
    updatePrefs({ level: lv });
    startOver(lv);
  };

  // one swing from any input
  const swing = useCallback(
    (speed, source) => {
      const t = now();
      const { session: s, hit } = applySwing(sessionRef.current, speed, { now: t, guarding: guardAt(t).guarding });
      if (!hit) return;
      sessionRef.current = s;
      setSession(s);
      setLast({ ...hit, source, at: t });
      const id = ++n.current;
      const text = !hit.counts ? "No hit" : hit.guarded ? `Blocked ${roundToInt(hit.damage)}` : String(roundToInt(hit.damage));
      setPops((p) => [...p.slice(-5), { id, text, tier: hit.tier, x: 38 + ((id * 37) % 26), y: 30 + ((id * 23) % 22) }]);
      if (hit.counts && hit.speed > (prefs.best?.[s.level] ?? 0)) updatePrefs({ best: { ...(prefs.best || {}), [s.level]: +hit.speed.toFixed(2) } });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [prefs]
  );

  const demo = useCallback(() => swing(demoSpeed(n.current, sessionRef.current.level), "demo"), [swing]);

  // S: a demo swing (not while typing, not with a modifier)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "s" && e.key !== "S") return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const tag = (e.target?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || e.target?.isContentEditable) return;
      e.preventDefault();
      demo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [demo]);

  const s = summary(session);
  const combo = liveCombo(session, clock);
  const hpPct = Math.round((session.hpLeft / session.hp) * 100);
  const cardRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const saveCard = async () => {
    if (!cardRef.current) return;
    setSaving(true);
    try {
      if (document.fonts?.ready) await document.fonts.ready;
      const { toBlob } = await import("html-to-image");
      const opts = { width: 1200, height: 630, pixelRatio: 1, cacheBust: true };
      await toBlob(cardRef.current, opts); // first pass loads the image and fonts
      const blob = await toBlob(cardRef.current, opts);
      if (blob) downloadBlob(blob, `strikefit-practice-${session.level.toLowerCase()}.png`);
    } finally {
      setSaving(false);
    }
  };

  const liveText = last
    ? last.counts
      ? `${TIER_LABEL[last.tier]} hit at an estimated ${fmt(last.speed)} metres per second: ${roundToInt(last.damage)} damage${last.guarded ? " (guarded, 70 percent less)" : ""}, ${last.xp} XP${last.combo > 1 ? `, combo ${last.combo}` : ""}.${session.defeated ? ` ${guardian?.name || "The monster"} is down.` : ""}`
      : `No hit: an estimated ${fmt(last.speed)} metres per second is under the ${LEVELS[session.level].swing.min} minimum.`
    : "";

  return (
    <PublicPage title="Practice your swing" className="practice">
      <header className="pub-head">
        <h1 className="h-page">Practice your swing, no headset needed</h1>
        <div className="pub-head-side">
          <p>
            Swing your phone, flick your mouse, or press a demo swing. The damage, tiers, XP, combo and guard are the game&apos;s own numbers. Speeds here are{" "}
            <strong className="text-[var(--ink)]">estimates</strong>: a phone or a mouse is not a VR controller.
          </p>
          <div className="cta-row">
            <Link to="/#force" className="line-btn line-btn--sm">
              How force works
            </Link>
            <Link to="/dashboard" className="line-btn line-btn--sm">
              Real fights
            </Link>
          </div>
        </div>
      </header>

      <div className="practice-body">
        <div className="practice-grid">
          {/* the arena */}
          <section aria-labelledby="arena-title" className="arena" data-level={level}>
            <div className="arena-head">
              <h2 id="arena-title">{guardian?.name || LEVELS[level].monster}</h2>
              <SegmentedControl label="Level" options={LEVEL_OPTS} value={level} onChange={pickLevel} />
            </div>

            <div className="arena-hp">
              <div className="hp-cut h-5 overflow-hidden bg-[var(--surface-3)]" role="progressbar" aria-label={`${guardian?.name || "Monster"} health`} aria-valuemin={0} aria-valuemax={session.hp} aria-valuenow={roundToInt(session.hpLeft)}>
                <div className="h-full origin-left bg-[var(--strike)] transition-transform duration-300" style={{ transform: `scaleX(${hpPct / 100})` }} />
              </div>
              <span className="tabular-nums">
                <b>{roundToInt(session.hpLeft)}</b> / {session.hp}
              </span>
            </div>

            <div className="arena-stage" data-guard={guard.guarding || undefined}>
              <MonsterPortrait level={level} size="lg" glow={!reduced} className="arena-monster" />
              {pops.map((p) => (
                <Pop key={p.id} pop={p} reduced={reduced} onDone={() => setPops((all) => all.filter((x) => x.id !== p.id))} />
              ))}
              <div className="absolute left-4 top-4 flex flex-col items-start gap-2">
                <span
                  className={`inline-flex items-center gap-2 rounded-sm px-3 py-1.5 text-sm font-semibold ${
                    guard.guarding ? "bg-[var(--ice)] text-[var(--on-accent)]" : guard.warning ? "bg-[var(--warn)] text-[var(--on-accent)]" : "bg-[var(--night)] text-[var(--ink)]"
                  }`}
                >
                  <Icon name={guard.guarding ? "shield" : "swords"} className="h-4 w-4" />
                  {guard.guarding ? "Guard up: 70% less damage" : guard.warning ? "Guard rising…" : "Open: hit now"}
                </span>
                {combo > 1 && <span className="t-figure-md text-[var(--heat-4)]">{combo} combo</span>}
              </div>
              {session.defeated && (
                <div className="absolute inset-x-4 bottom-4 flex flex-wrap items-center justify-between gap-3 bg-[var(--night)] px-5 py-4">
                  <p className="t-h3 text-[var(--ink)]">{guardian?.name || "The monster"} is down.</p>
                  <button type="button" onClick={() => startOver()} className="strike-btn strike-btn--sm">
                    Fight again
                  </button>
                </div>
              )}
            </div>

            {/* the last swing */}
            <div className="arena-read grid gap-6 sm:grid-cols-[auto_1fr] sm:items-center">
              <div className="min-w-[10rem]">
                <p className="t-kicker">Last swing (estimate)</p>
                <p className="t-figure mt-1 text-[var(--ink)]">
                  {last ? fmt(last.speed) : "-"}
                  <span className="ml-2 font-[family-name:var(--font-ui)] text-lg font-semibold text-[var(--ink-3)]">m/s</span>
                </p>
                <p className="mt-1 text-sm font-bold" style={{ color: last ? (last.tier === "none" ? "var(--muted)" : TIER_COLOR[last.tier]) : "var(--muted)" }}>
                  {last ? (last.counts ? `${TIER_LABEL[last.tier]}${last.guarded ? ", guarded" : ""}` : "No hit") : "Waiting for a swing"}
                </p>
              </div>
              <div>
                <SpeedRuler level={level} speed={last?.speed} />
                <dl className="mt-5 grid grid-cols-3 gap-4">
                  <Stat label="Damage" value={last ? roundToInt(last.damage) : "-"} hint={last?.guarded ? `of ${roundToInt(last.fullDamage)}` : null} />
                  <Stat label="XP" value={last ? `+${last.xp}` : "-"} />
                  <Stat label="Combo" value={combo || "-"} />
                </dl>
              </div>
            </div>
            <p className="sr-only" aria-live="polite" aria-atomic="true">
              {liveText}
            </p>
          </section>

          {/* the input */}
          <section aria-labelledby="input-title" className="practice-input">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="input-title" className="t-h2 !text-[clamp(1.5rem,1.1rem+1.4vw,2.2rem)] text-[var(--ink)]">
                Swing
              </h2>
              <SegmentedControl label="Input" options={MODE_OPTS} value={mode} onChange={setMode} />
            </div>
            {mode === "drag" ? (
              <DragPad onSwing={(v) => swing(v, "drag")} sensitivity={sens} onSensitivity={(v) => updatePrefs({ sensitivity: v })} />
            ) : (
              <MotionInput onSwing={(v) => swing(v, "motion")} scale={scale} onScale={(v) => updatePrefs({ motionScale: v })} onFallback={() => setMode("drag")} />
            )}
            <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-4">
              <button type="button" onClick={demo} className="strike-btn" aria-keyshortcuts="S">
                Demo swing
              </button>
              <span className="text-sm text-[var(--ink-2)]">
                or press <kbd className="rounded border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-xs">S</kbd>: one swing from each band in turn
              </span>
            </div>
          </section>
        </div>

        {/* the session */}
        <section aria-labelledby="session-title" className="practice-session">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="session-title" className="t-h2 !text-[clamp(1.5rem,1.1rem+1.4vw,2.2rem)] text-[var(--ink)]">
              This session
            </h2>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={saveCard} disabled={!s.swings || saving} className={buttonClass("secondary", "md")}>
                <Icon name={saving ? "loader" : "download"} className={`h-4 w-4 ${saving ? "animate-spin" : ""}`} /> Save result card (PNG)
              </button>
              <button type="button" onClick={() => startOver()} disabled={!s.swings} className={buttonClass("ghost", "md")}>
                <Icon name="refresh" className="h-4 w-4" /> Start over
              </button>
            </div>
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-4 lg:grid-cols-8">
            <Stat label="Swings" value={s.swings} />
            <Stat label="Hits" value={s.hits} hint={s.swings ? `${Math.round(s.accuracy * 100)}%` : null} />
            <Stat label="Best (est.)" value={s.swings ? fmt(s.bestSpeed) : "-"} hint="m/s" />
            <Stat label="Average (est.)" value={s.swings ? fmt(s.avgSpeed) : "-"} hint="m/s" />
            <Stat label="Damage" value={roundToInt(s.damage)} />
            <Stat label="XP" value={s.xp} />
            <Stat label="Best combo" value={s.bestCombo} />
            <Stat label="Full power" value={s.fullPower} hint={s.guardedHits ? `${s.guardedHits} guarded` : null} />
          </dl>
          <p className="mt-6 max-w-[80ch] text-sm leading-relaxed text-[var(--ink-3)]">
            This is not study data. Nothing here is sent anywhere; your best speed and settings stay in this browser only (if it allows local storage). Best ever on {LEVELS[level].name} in this browser: {prefs.best?.[level] ? `${fmt(prefs.best[level])} m/s (estimate)` : "none yet"}. Level 3&apos;s weapons use values this page does not model, so it is not here.
          </p>
        </section>
        <ResultCard cardRef={cardRef} session={session} guardian={guardian} />
      </div>
    </PublicPage>
  );
}

// ───────────────────────── mouse / touch ─────────────────────────
function DragPad({ onSwing, sensitivity, onSensitivity }) {
  const tracker = useRef(null);
  const [active, setActive] = useState(false);
  const [lastPx, setLastPx] = useState(null);
  const sid = useId();
  if (!tracker.current) tracker.current = createDragTracker({ sensitivity });
  useEffect(() => tracker.current.setSensitivity(sensitivity), [sensitivity]);
  const pt = (e) => ({ t: e.timeStamp, x: e.clientX, y: e.clientY });
  return (
    <div className="mt-4">
      <div
        role="img"
        aria-label="Drag area: press, then flick across it fast, like a swing. Keyboard: use the Demo swing button or the S key."
        className={`relative grid h-64 cursor-grab touch-none select-none place-items-center overflow-hidden text-center transition-colors active:cursor-grabbing sm:h-80 ${
          active ? "bg-[var(--surface-3)]" : "bg-[var(--surface-muted)]"
        }`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          tracker.current.start(pt(e));
          setActive(true);
        }}
        onPointerMove={(e) => active && tracker.current.move(pt(e))}
        onPointerUp={(e) => {
          if (!active) return;
          setActive(false);
          const r = tracker.current.end(pt(e));
          if (r) {
            setLastPx(r.pxPerSec);
            onSwing(r.speed);
          }
        }}
        onPointerCancel={() => setActive(false)}
        data-drag-pad
      >
        <span className="pointer-events-none flex flex-col items-center gap-2 px-4 text-lg font-semibold text-[var(--ink)]">
          <Icon name="pointer" className="h-6 w-6 text-[var(--accent)]" />
          Press and flick across this box
          <span className="text-sm font-normal text-[var(--ink-2)]">{lastPx ? `last drag ${Math.round(lastPx)} px/s` : "faster flick, harder hit"}</span>
        </span>
      </div>
      <label htmlFor={sid} className="mt-4 flex items-center justify-between text-xs font-semibold text-[var(--muted)]">
        <span>Drag calibration</span>
        <span className="tabular-nums text-[var(--ink)]">{sensitivity.toFixed(1)}×</span>
      </label>
      <input id={sid} type="range" min="0.5" max="2" step="0.1" value={sensitivity} onChange={(e) => onSensitivity(+e.target.value)} className="mt-1 w-full accent-[var(--accent)]" aria-describedby={`${sid}-h`} />
      <p id={`${sid}-h`} className="mt-1 text-xs font-medium text-[var(--muted)]">
        1× reads 900 px of screen per second as 1 m/s. Raise it on a small screen, lower it on a large one.
      </p>
    </div>
  );
}

// ───────────────────────── phone motion ─────────────────────────
function MotionInput({ onSwing, scale, onScale, onFallback }) {
  const [agreed, setAgreed] = useState(false);
  const [state, setState] = useState("off"); // off | asking | waiting | on | denied | unsupported | nosensor
  const est = useRef(null);
  const grav = useRef(null);
  const seen = useRef(false);
  const handler = useRef(null);
  const sid = useId();
  if (!est.current) est.current = createMotionEstimator({ scale });
  useEffect(() => est.current.setScale(scale), [scale]);
  useEffect(() => () => handler.current && window.removeEventListener("devicemotion", handler.current), []);

  const supported = typeof window !== "undefined" && "DeviceMotionEvent" in window;

  const enable = async () => {
    if (!supported) return setState("unsupported");
    const DME = window.DeviceMotionEvent;
    if (typeof DME.requestPermission === "function") {
      // iOS: only after a tap, which this is
      setState("asking");
      try {
        if ((await DME.requestPermission()) !== "granted") return setState("denied");
      } catch {
        return setState("denied");
      }
    }
    seen.current = false;
    grav.current = createGravityFilter(0.1);
    est.current.reset();
    const onMotion = (e) => {
      let a = e.acceleration;
      let sample = null;
      if (a && a.x != null) sample = { t: e.timeStamp, x: a.x, y: a.y, z: a.z };
      else if (e.accelerationIncludingGravity && e.accelerationIncludingGravity.x != null) sample = { t: e.timeStamp, ...grav.current(e.accelerationIncludingGravity) };
      if (!sample) return;
      if (!seen.current) {
        seen.current = true;
        setState("on");
      }
      const r = est.current.push(sample);
      if (r) onSwing(r.speed);
    };
    handler.current = onMotion;
    window.addEventListener("devicemotion", onMotion);
    setState("waiting");
    setTimeout(() => {
      if (!seen.current) setState("nosensor");
    }, 2000);
  };

  const stop = () => {
    if (handler.current) window.removeEventListener("devicemotion", handler.current);
    handler.current = null;
    setState("off");
  };

  const on = state === "on" || state === "waiting";
  return (
    <div className="mt-4">
      <div id={`${sid}-safety`} className="rounded-xl border border-[var(--warn-line)] bg-[var(--warn-soft)] px-4 py-3 text-sm font-medium leading-relaxed text-[var(--warn-ink)]">
        <p className="flex items-center gap-2 font-extrabold">
          <Icon name="shield" className="h-4 w-4" /> Swing safely
        </p>
        <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
          <li>Hold the phone firmly; use a wrist strap or a grippy case if you have one.</li>
          <li>Clear the space around you: no people, pets, screens or anything fragile within reach.</li>
          <li>Start gently, and stop if anything hurts.</li>
        </ul>
      </div>
      <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-sm font-semibold text-[var(--ink)]">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--accent)]" aria-describedby={`${sid}-safety`} disabled={on} />
        I have cleared the space and have a firm grip on my phone.
      </label>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!on ? (
          <button type="button" onClick={enable} disabled={!agreed || state === "asking"} className={buttonClass("primary", "md")}>
            <Icon name="phone" className="h-4 w-4" /> Enable motion
          </button>
        ) : (
          <button type="button" onClick={stop} className={buttonClass("secondary", "md")}>
            Stop motion
          </button>
        )}
        <span className="text-xs font-semibold text-[var(--muted)]" role="status">
          {
            {
              off: agreed ? "Ready when you are." : "Tick the box to enable motion.",
              asking: "Waiting for your browser's permission…",
              waiting: "Listening for the motion sensor…",
              on: "Motion on: swing the phone like a sword.",
              denied: "Motion permission was refused. You can still use the mouse / touch drag.",
              unsupported: "This browser has no motion sensor access.",
              nosensor: "No motion data arrived (a desktop, or the sensor is blocked).",
            }[state]
          }
        </span>
      </div>
      {(state === "unsupported" || state === "nosensor" || state === "denied") && (
        <button type="button" onClick={onFallback} className={buttonClass("secondary", "sm", "mt-3")}>
          <Icon name="pointer" className="h-3.5 w-3.5" /> Use the mouse / touch drag instead
        </button>
      )}
      <label htmlFor={`${sid}-scale`} className="mt-4 flex items-center justify-between text-xs font-semibold text-[var(--muted)]">
        <span>Motion scale</span>
        <span className="tabular-nums text-[var(--ink)]">{scale.toFixed(1)}×</span>
      </label>
      <input id={`${sid}-scale`} type="range" min="0.5" max="2" step="0.1" value={scale} onChange={(e) => onScale(+e.target.value)} className="mt-1 w-full accent-[var(--accent)]" />
      <p className="mt-1 text-xs font-medium text-[var(--muted)]">
        The speed is the phone&apos;s acceleration added up over one swing (reset to zero before each swing, capped at {SWING_SPEED_CAP} m/s). A phone in the hand moves slower than a sword tip;
        raise the scale if your hardest swings read low.
      </p>
      <p className="mt-2 text-xs font-medium text-[var(--muted)]">Guard: {GUARD.duration} s every {GUARD.cooldown} s, as the monsters in the game.</p>
    </div>
  );
}
