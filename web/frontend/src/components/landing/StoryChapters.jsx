import { lazy } from "react";
import { Link } from "react-router-dom";
import ClearStage from "./ClearStage.jsx";
import { useReducedMotion } from "../../hooks/motion.js";
import { getDeviceTier } from "../../lib/deviceTier.js";
import { useUiStore } from "../../store/ui.js";
import { audio } from "../../audio/engine.js";

// Chapters 02, 03 and 06 of the landing story. Each one is: a label, one headline, one sentence and one dominant illustration.
// The illustration is a Three.js scene (lazy, mounts near the viewport) over an inline SVG that stays when WebGL is skipped
// (low-end devices, saved data) so the chapter never reads as empty.

const WeaponScene = lazy(() => import("../../3d/StoryScenes.jsx").then((m) => ({ default: m.WeaponScene })));
const ImpactScene = lazy(() => import("../../3d/StoryScenes.jsx").then((m) => ({ default: m.ImpactScene })));
const TelemetryScene = lazy(() => import("../../3d/StoryScenes.jsx").then((m) => ({ default: m.TelemetryScene })));

function Label({ n, children }) {
  return (
    <p className="sf-mono sf-chapter-label">
      <span className="sf-strike">{n}</span>
      <span> —— {children}</span>
    </p>
  );
}

function Stage({ scene: Scene, camera, fallback, reduced, caption, label }) {
  const live = getDeviceTier() !== "low";
  return (
    <div className="sf-chapter-stage" role="img" aria-label={label}>
      <div className="sf-story-fallback" aria-hidden>
        {fallback}
      </div>
      {live ? (
        <ClearStage className="sf-story-canvas" dpr={[1, 1.35]} rootMargin="120px 0px" camera={camera} frameloop={reduced ? "demand" : "always"}>
          <Scene reduced={reduced} />
        </ClearStage>
      ) : null}
      {caption ? <p className="sf-mono sf-story-caption">{caption}</p> : null}
    </div>
  );
}

const SwordSvg = (
  <svg viewBox="0 0 200 300" className="sf-fallback-svg">
    <g transform="rotate(32 100 150)">
      <path d="M100 8 L112 190 L88 190 Z" fill="var(--ink)" />
      <rect x="99" y="30" width="2" height="150" fill="var(--strike)" />
      <rect x="68" y="190" width="64" height="8" fill="var(--ink)" />
      <rect x="95" y="198" width="10" height="52" fill="var(--ink)" />
      <circle cx="100" cy="258" r="8" fill="var(--ink)" />
    </g>
  </svg>
);
const SlashSvg = (
  <svg viewBox="0 0 400 300" className="sf-fallback-svg">
    <path d="M30 40 C 130 30, 230 140, 350 250" stroke="var(--strike)" strokeWidth="14" strokeLinecap="round" fill="none" opacity="0.9" />
    <path d="M30 40 C 130 30, 230 140, 350 250" stroke="var(--paper)" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.8" />
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <circle key={i} cx={350 + Math.cos(i * 1.1) * 26} cy={250 - Math.sin(i * 1.1) * 26 - 8} r="3" fill="var(--strike)" />
    ))}
  </svg>
);
const BarsSvg = (
  <svg viewBox="0 0 400 200" className="sf-fallback-svg">
    {Array.from({ length: 30 }, (_, i) => {
      const h = 14 + 150 * Math.exp(-(((i - 18) / 3.2) ** 2)) + 22 * Math.sin(i * 0.7) ** 2;
      return <rect key={i} x={12 + i * 12.4} y={190 - h} width="8" height={h} fill={h > 100 ? "var(--strike)" : "var(--ink)"} />;
    })}
  </svg>
);

/** 02 — the weapon */
export function WeaponChapter() {
  const reduced = useReducedMotion();
  return (
    <section id="ch-weapon" data-chapter={2} className="sf-story-chapter sf-story-chapter--weapon">
      <div className="sf-story-copy">
        <Label n="02">THE WEAPON</Label>
        <h2 className="sf-chapter-title" data-split>
          The weapon is <em>your own arm.</em>
        </h2>
        <p className="sf-body sf-chapter-line" data-split>
          Dual hammers on the first level, dual swords on the second, whatever you can pick up on the dock for the third.
        </p>
      </div>
      <Stage scene={WeaponScene} reduced={reduced} camera={{ position: [0, 0.2, 7.6], fov: 27 }} fallback={SwordSvg} label="A stylised sword turning as the page scrolls" />
    </section>
  );
}

/** 03 — the impact (inked section: the one dark beat on the page) */
export function ImpactChapter() {
  const reduced = useReducedMotion();
  return (
    <section id="ch-impact" data-chapter={3} className="sf-story-chapter sf-story-chapter--impact sf-night">
      <Stage scene={ImpactScene} reduced={reduced} camera={{ position: [-0.1, 0.3, 8.4], fov: 36 }} fallback={SlashSvg} label="A swing trail ending in a burst of sparks" />
      <div className="sf-story-copy">
        <Label n="03">THE IMPACT</Label>
        <h2 className="sf-chapter-title" data-split>
          Speed at impact <em>is the damage.</em>
        </h2>
        <p className="sf-body sf-chapter-line" data-split>
          The game reads how fast the controller is moving when it connects. A tap barely registers; a full swing lands.
        </p>
      </div>
    </section>
  );
}

/** 06 — live telemetry (also the "your turn" call to action) */
export function TelemetryChapter() {
  const reduced = useReducedMotion();
  const soundOn = useUiStore((s) => s.soundOn);
  return (
    <section id="your-turn" data-chapter={6} className="sf-story-chapter sf-story-chapter--telemetry">
      <div className="sf-story-copy">
        <Label n="06">LIVE TELEMETRY</Label>
        <h2 className="sf-chapter-title" data-split>
          Every hit <em>lands live.</em>
        </h2>
        <p className="sf-body sf-chapter-line" data-split>
          Put the Quest on and finish a battle: SessionReporter streams each hit to the dashboard as it happens.
        </p>
        <div className="sf-cta-row">
          <Link to="/dashboard" className="sf-cta" data-cursor-text="PLAY" onClick={() => soundOn && audio.click()}>
            Open dashboard
          </Link>
          <Link to="/dashboard/live" className="sf-cta-ghost" data-cursor-text="LIVE">
            Live Arena
          </Link>
        </div>
      </div>
      <Stage
        scene={TelemetryScene}
        reduced={reduced}
        camera={{ position: [0, 3.4, 8.6], fov: 30 }}
        fallback={BarsSvg}
        caption="Illustration of the idea, not live data"
        label="Abstract bars carrying pulses, an illustration of hits streaming in"
      />
    </section>
  );
}
