import { lazy, useCallback, useEffect, useRef, useState } from "react";
import { useNearViewport } from "../hooks/useNearViewport.js";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { startSmoothScroll, stopSmoothScroll, captureScrollTo } from "../motion/smoothScroll.js";
import { splitWords } from "../motion/splitText.js";
import { setupLandingScroll } from "../motion/landingScroll.js";
import { useUiStore } from "../store/ui.js";
import { audio } from "../audio/engine.js";
import { prefersReducedMotion, useReducedMotion } from "../hooks/motion.js";
import { usePauseOffscreen } from "../motion/index.js";
import { LEVELS, LEVEL_KEYS, swingBands } from "../lib/game.js";
import { guardianForKey } from "../lib/story.js";
import Preloader from "../components/chrome/Preloader.jsx";
import Hud from "../components/chrome/Hud.jsx";
import StrikeMark from "../components/chrome/StrikeMark.jsx"; // footer brand
import TechMarquee from "../components/landing/TechMarquee.jsx";
import ClearStage from "../components/landing/ClearStage.jsx";
import { WeaponChapter, ImpactChapter, TelemetryChapter } from "../components/landing/StoryChapters.jsx";
import DemoVideo from "../components/ui/DemoVideo.jsx";
import ArenaOrbit from "../components/landing/ArenaOrbit.jsx";
import ArenaCircle from "../3d/ArenaCircle.jsx"; // portrait only, no three.js
import { preloadLandingAssets, warmExpertModelLater, warmQuestModelLater } from "../lib/preloadLanding.js";
import { preferLightMonsters, expertStageDpr, getDeviceTier } from "../lib/deviceTier.js";
import { MONSTER_IMAGES } from "../lib/monsters.js";
import { HEART_PATH, HEART_VIEWBOX } from "../motion/heartPath.js";
import { DEMO_CLIP } from "../content/showcaseShots.js";
import { THESIS } from "../components/landing/shared.jsx";

// three.js + react-three-fiber live in their own chunks: text, hero copy and portraits paint first,
// and the 3D code downloads in parallel with the model files (see warmQuestModelLater / warmExpertModelLater).
const QuestScene = lazy(() => import("../3d/QuestScene.jsx"));
const MonsterScene = lazy(() => import("../3d/MonsterScene.jsx"));
const JourneyField = lazy(() => import("../3d/JourneyField.jsx"));

gsap.registerPlugin(ScrollTrigger);

const THESIS_SCOPE =
  "Applying Immersive Virtual Reality and Gamification Techniques to Deliver Interactive, Movement-Based Gameplay Experiences to Promote Physical Activity and Long-Term Fitness Engagement Among Young Adults Aged 18-24";

const THESIS_PUNCH = "A fitness game that only rewards you when you actually move like you mean it.";

const FLOW = ["SWING", "HIT", "TRACK", "LIVE"];

const TEAM = [
  ["Dikshanta Chapagain", "Product · web · Unity telemetry bridge"],
  ["Softwarica College", "Host · BSc (Hons) Computing with Artificial Intelligence"],
  ["SessionReporter", "Unity → API: hits, HP, scores, live stream"],
  ["STRIKEFIT web", "Landing, Live Arena, thesis charts, export"],
];

const RESEARCH_PILLARS = [
  ["Effort as damage", "Controller velocity at impact — not gesture detection."],
  ["Live telemetry", "Every hit streams to the public dashboard in real time."],
  ["Thesis surface", "Analytics, compare, lab and CSV export for the write-up."],
];

const PRINCIPLES = [
  ["Measure effort", "Swing speed at impact — not gestures."],
  ["Show it live", "Every hit streams to a public arena."],
  ["Keep paper quiet", "Bone paper, ink type, one strike accent."],
  ["Respect the body", "Clear space. Stop if dizzy. No medical claims."],
];

const BAND_COLOR = {
  none: "var(--border)",
  tap: "var(--tier-tap, #9CA3AF)",
  light: "var(--tier-light, #60A5FA)",
  medium: "var(--tier-medium, #F59E0B)",
  full: "var(--tier-full, #121210)",
};

/** Instant Harbor Tyrant stand-in (~30KB webp) — always paints while the heavy FBX is away. */
function ExpertPortrait() {
  const img = MONSTER_IMAGES.Hard;
  return (
    <div className="sf-expert-portrait" aria-hidden>
      <picture>
        <source type="image/webp" srcSet={`${img.webp[480]} 480w, ${img.webp[960]} 960w`} sizes="(max-width: 900px) 80vw, 420px" />
        <img
          src={img.webp[480]}
          alt=""
          width={img.width}
          height={img.height}
          decoding="async"
          loading="eager"
          fetchPriority="high"
          draggable={false}
        />
      </picture>
    </div>
  );
}

/**
 * Portrait while waiting. Once the 3D FBX is ready, portrait is removed so
 * we never stack silhouette + WebGL. Same high-detail black executioner as before.
 */
function ExpertStage({ lightMonsters }) {
  const wrap = useRef(null);
  const near = useNearViewport(wrap, { rootMargin: "80px 0px" });
  const [meshReady, setMeshReady] = useState(false);
  const onMeshReady = useCallback(() => setMeshReady(true), []);

  const allowModel = near && !lightMonsters;

  useEffect(() => {
    if (near) return;
    setMeshReady(false);
  }, [near]);

  return (
    <div ref={wrap} className={`sf-expert-stage-wrap${meshReady ? " is-mesh-ready" : ""}${lightMonsters ? " is-light" : ""}`}>
      {/* The static silhouette is only for devices that skip the 3D model; everywhere else the stage waits and fades the real model in. */}
      {lightMonsters ? <ExpertPortrait /> : null}
      {allowModel && !meshReady ? (
        <p className="sf-mono sf-expert-loading" role="status">
          Loading model
        </p>
      ) : null}
      {allowModel ? (
        <ClearStage
          className="sf-monster-stage sf-expert-canvas"
          dpr={expertStageDpr()}
          rootMargin="0px"
          transparent
          frameloop="demand"
          flat
          camera={{ position: [0.3, 1.1, 3.4], fov: 32 }}
        >
          <MonsterScene focus="expert" idleMotion steady={false} lean onReady={onMeshReady} />
        </ClearStage>
      ) : null}
    </div>
  );
}

/** Heart-rate style beat — white field, red ECG, words drift L→R. */
function FlowMarquee() {
  const pause = usePauseOffscreen();
  const line = Array.from({ length: 6 }, () => FLOW).flat();
  return (
    <div ref={pause} className="sf-flow sf-flow-pulse" aria-hidden>
      <svg className="sf-flow-ecg" viewBox={HEART_VIEWBOX} preserveAspectRatio="none">
        <path d={HEART_PATH} className="sf-flow-ecg-path" />
      </svg>
      <div className="sf-flow-track sf-flow-track--ltr">
        {line.map((w, i) => (
          <span key={`${w}-${i}`} className="sf-flow-word">
            {w}
            <span className="sf-flow-sep">/</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * The particle field that travels with the reader through every chapter (3d/JourneyField.jsx). One fixed canvas under the
 * page. Skipped for reduced motion / Calm mode (it is scroll-driven motion by nature) and on low-tier devices; the page
 * reads the same without it.
 */
function JourneyLayer() {
  const reduced = useReducedMotion();
  const ready = useUiStore((s) => s.preloaderDone);
  if (reduced || !ready || getDeviceTier() === "low") return null;
  return (
    <div className="sf-journey" aria-hidden>
      <ClearStage className="sf-journey-canvas" dpr={[1, 1.5]} rootMargin="0px" camera={{ position: [0, 0, 10], fov: 40 }}>
        <JourneyField />
      </ClearStage>
    </div>
  );
}

function MilestoneRail() {
  return (
    <section id="levels" className="sf-milestones" data-animate-from="05" aria-labelledby="milestones-title">
      <div className="sf-milestones-head">
        <p className="sf-mono sf-milestones-kicker">
          <span className="sf-strike">05</span>
          <span className="text-[var(--ink-3)]"> —— THE LEVELS</span>
        </p>
        <h2 id="milestones-title" className="sf-milestones-title">
          Three arenas, <em>each a step up</em>
        </h2>
        <p className="sf-milestones-lede">
          Unity guardians in each circle — hammers, swords and twin axes orbit outside. L1 Gatekeeper · L2 Crimson Warden · L3 Harbor Tyrant.
        </p>
      </div>

      <ol className="sf-arena-grid">
        {LEVEL_KEYS.map((key) => {
          const l = LEVELS[key];
          const g = guardianForKey(key);
          const bands = swingBands(key, 8);
          return (
            <li key={key} className="sf-arena-card">
              {/* Weapons circle outside; movable 3D guardian inside */}
              <ArenaOrbit level={key}>
                <ArenaCircle level={key} />
              </ArenaOrbit>
              <p className="sf-mono sf-arena-num">
                <span className="sf-strike">{String(l.number).padStart(2, "0")}</span>
                <span className="text-[var(--ink-3)]"> · {l.difficulty.toUpperCase()}</span>
              </p>
              <h3 className="sf-arena-name">{g?.name || l.monster}</h3>
              <p className="sf-arena-weapons">
                <span className="sf-arena-you">You: {l.weapons}</span>
                <span className="sf-arena-foe">Foe: {g?.weapon || "—"}</span>
              </p>
              <p className="sf-arena-meta">
                {l.environment} · {l.hp.toLocaleString("en-US")} HP
              </p>
              <div className="sf-milestone-bands" role="img" aria-label={`Swing bands for ${l.name}`}>
                {bands.map((b) => (
                  <span
                    key={b.id}
                    style={{
                      width: `${((b.to - b.from) / 8) * 100}%`,
                      background: BAND_COLOR[b.id],
                    }}
                    title={`${b.label} ${b.from}–${b.to} m/s`}
                  />
                ))}
              </div>
              <p className="sf-mono sf-milestone-scale">0 —— 8 m/s</p>
            </li>
          );
        })}
      </ol>

      <a href="#demo" className="sf-cta-ghost mt-10 inline-flex w-fit" data-cursor-text="PLAY">
        Watch the fight
      </a>
    </section>
  );
}

export default function ExperienceLanding() {
  const root = useRef(null);
  const lightMonsters = preferLightMonsters();
  const setChapter = useUiStore((s) => s.setChapter);
  const setScroll = useUiStore((s) => s.setScroll);
  const preloaderDone = useUiStore((s) => s.preloaderDone);
  const soundOn = useUiStore((s) => s.soundOn);

  useEffect(() => {
    document.title = "STRIKEFIT · Softwarica research prototype";
    document.documentElement.classList.add("sf-experience");
    // Start tiny image warm-up and critical 3D warm-up immediately.
    preloadLandingAssets();
    warmQuestModelLater();
    warmExpertModelLater();
    // Download the 3D chunks now, in parallel with the model files (the stages mount them when scrolled near).
    import("../3d/LazyCanvas.jsx");
    import("../3d/QuestScene.jsx");
    import("../3d/MonsterScene.jsx");
    // Bridge for web/tools/readme-media/hero-frames.mjs (GIF capture).
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("readmeCapture")) {
      window.__SF_CAPTURE__ = { scrollTo: captureScrollTo };
    }
    return () => {
      document.documentElement.classList.remove("sf-experience");
      if (typeof window !== "undefined") delete window.__SF_CAPTURE__;
    };
  }, []);

  // Hero entrance: the headline rises word by word under a mask, then the rest of the copy and the stage settle in. Opacity and
  // transform only; with reduced motion / Calm mode everything is simply there.
  useEffect(() => {
    if (!preloaderDone || prefersReducedMotion()) return undefined;
    const ctx = gsap.context(() => {
      const words = splitWords(root.current.querySelector(".sf-hero h1"));
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.fromTo(".sf-hero-eyebrow", { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6 })
        .fromTo(words, { yPercent: 115 }, { yPercent: 0, duration: 1.0, stagger: 0.09 }, "-=0.35")
        .fromTo(".sf-hero-copy:not(h1)", { y: 22, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, stagger: 0.1 }, "-=0.55")
        .fromTo(".sf-hero-stage", { opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1, duration: 1.2, ease: "power2.out", clearProps: "scale" }, 0.15);
    }, root);
    return () => ctx.revert();
  }, [preloaderDone]);

  useEffect(() => {
    if (!preloaderDone) return undefined;
    const reduced = prefersReducedMotion();
    startSmoothScroll({ enabled: !reduced });

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: root.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => setScroll(self.progress, self.getVelocity?.() || 0),
      });

      root.current?.querySelectorAll("[data-chapter]").forEach((el) => {
        const idx = Number(el.getAttribute("data-chapter"));
        ScrollTrigger.create({
          trigger: el,
          start: "top 55%",
          end: "bottom 45%",
          onEnter: () => setChapter(idx),
          onEnterBack: () => setChapter(idx),
        });
      });

      // Word splits: rise in as the line reaches the lower fifth of the screen, sink back if the reader scrolls up past it.
      if (!reduced) {
        root.current?.querySelectorAll("[data-split]").forEach((el) => {
          const words = splitWords(el);
          gsap.fromTo(
            words,
            { yPercent: 110, opacity: 0 },
            {
              yPercent: 0,
              opacity: 1,
              stagger: 0.02,
              ease: "power3.out",
              scrollTrigger: { trigger: el, start: "top 82%", toggleActions: "play none none reverse" },
            }
          );
        });
      }

      // Text blocks: each one is triggered by its own position (they used to share one trigger far above them), and they
      // reverse when scrolled back below the fold. clamp() keeps the start inside the scrollable range, so the last footer
      // row, which never climbs far up the screen, still plays.
      if (!reduced) {
        root.current?.querySelectorAll(".sf-reveal").forEach((el) => {
          gsap.fromTo(
            el,
            { y: 48, opacity: 0, filter: "blur(4px)" },
            {
              y: 0,
              opacity: 1,
              filter: "blur(0px)",
              duration: 0.9,
              ease: "power3.out",
              clearProps: "filter",
              scrollTrigger: { trigger: el, start: "clamp(top 94%)", toggleActions: "play none none reverse" },
            }
          );
        });
      }

      // Arenas — animate in once; never reverse to opacity 0 (that hid the portraits).
      gsap.from(".sf-arena-card", {
        y: 40,
        opacity: 0,
        stagger: 0.12,
        duration: 0.85,
        ease: "power3.out",
        scrollTrigger: { trigger: ".sf-arena-grid", start: "top 85%", toggleActions: "play none none none" },
      });

      // Scroll-linked parallax, stage reveals and velocity lean (see motion/landingScroll.js).
      setupLandingScroll(root.current, { reduced });
    }, root);

    return () => {
      ctx.revert();
      stopSmoothScroll();
    };
  }, [preloaderDone, setChapter, setScroll]);

  return (
    <>
      <Preloader />
      <Hud mode="landing" />
      <div className="sf-grid-guides" aria-hidden />
      <JourneyLayer />
      <div ref={root} className="sf-landing">
        {/* HERO — one headline, one line, one CTA group, one dominant Quest */}
        <section className="sf-hero sf-hero-split relative min-h-[100svh]">
          <div className="sf-hero-grid">
            <div className="sf-hero-text">
              <p className="sf-mono sf-hero-eyebrow">
                <span className="sf-strike">01</span> —— STRIKEFIT® · Softwarica research prototype
              </p>
              <h1 className="sf-display">
                From a swing <em>to a score.</em>
              </h1>
              <p className="sf-lede sf-hero-copy">Meta Quest swings become live telemetry on this site. The harder you hit, the more it counts.</p>
              <div className="sf-cta-row sf-hero-copy">
                <Link to="/dashboard" data-cursor-text="PLAY" className="sf-cta" onClick={() => soundOn && audio.click()}>
                  Open dashboard
                </Link>
                <a href="#ch-weapon" data-cursor-text="OPEN" className="sf-cta-ghost">
                  See how it plays
                </a>
              </div>
            </div>
            <ClearStage className="sf-hero-stage" dpr={[1, 1.2]} rootMargin="80px 0px" camera={{ position: [2.2, 1.05, 5.4], fov: 30 }}>
              <QuestScene scrollLinked />
            </ClearStage>
          </div>
        </section>

        {/* Built-with strip — scrolls left as the page moves */}
        <TechMarquee scrollLinked />

        {/* Heart-rate flow — white */}
        <FlowMarquee />

        <WeaponChapter />
        <ImpactChapter />

        {/* Level 3 chapter — portrait instantly; 3D upgrades only when this block is on-screen. */}
        <section id="ch-monsters" data-chapter={1} className="sf-chapter sf-chapter-monsters">
          <div className="sf-monster-split">
            <ExpertStage lightMonsters={lightMonsters} />
            <div className="sf-monster-copy">
              <p className="sf-mono">
                <span className="sf-strike">04</span>
                <span className="text-[var(--ink-3)]"> —— THE ARENA · LEVEL 03</span>
              </p>
              <h2 className="sf-h2" data-split>
                Harbor <em>Tyrant</em>
              </h2>
              <p className="sf-body" data-split>
                The Hard arena boss — twin axes, dock lighting, 5,600 HP. Drag the black guardian. Expert AI drives phases and enrage behind this fight.
              </p>
              <dl className="sf-monster-statgrid">
                <div>
                  <dt>Role</dt>
                  <dd>Level 3 guardian</dd>
                </div>
                <div>
                  <dt>Weapon</dt>
                  <dd>Twin axes</dd>
                </div>
                <div>
                  <dt>Arena</dt>
                  <dd>Old Sea Port</dd>
                </div>
                <div>
                  <dt>HP</dt>
                  <dd>5,600</dd>
                </div>
              </dl>
              <a href="#levels" className="sf-cta mt-2 w-fit" data-cursor-text="OPEN">
                See all three arenas
              </a>
            </div>
          </div>
        </section>

        <MilestoneRail />

        <TelemetryChapter />

        <section id="softwarica" className="sf-research border-t border-[var(--border)] px-6 py-24 sm:px-10">
          <div className="sf-research-inner mx-auto max-w-6xl">
            <p className="sf-mono mb-3 sf-reveal">
              <span className="sf-strike">07</span> —— RESEARCH
            </p>
            <p className="sf-research-course sf-reveal">Computing with Artificial Intelligence</p>
            <h2 className="sf-display-md mt-4" data-split>
              Softwarica College <em>prototype</em>
            </h2>
            <p className="sf-body mt-5 max-w-[52ch] sf-reveal">
              STRIKEFIT is a VR fitness research build for Softwarica College: Unity on Meta Quest reports every hit through SessionReporter; this React site is the live and thesis-facing surface.
            </p>

            <div className="sf-research-pillars mt-12">
              {RESEARCH_PILLARS.map(([t, d], i) => (
                <article key={t} className="sf-research-card sf-reveal">
                  <p className="sf-mono mb-3">
                    <span className="sf-strike">{String(i + 1).padStart(2, "0")}</span>
                  </p>
                  <h3>{t}</h3>
                  <p>{d}</p>
                </article>
              ))}
            </div>

            <ul className="sf-team mt-12">
              {TEAM.map(([who, what]) => (
                <li key={who} className="sf-reveal">
                  <p className="font-semibold text-[var(--ink)]">{who}</p>
                  <p className="mt-1 text-sm text-[var(--ink-2)]">{what}</p>
                </li>
              ))}
            </ul>
            <div className="mt-10 flex flex-wrap gap-3 sf-reveal">
              <Link to="/about/method" className="sf-cta-ghost">
                Method
              </Link>
              <Link to="/dashboard/guide" className="sf-cta-ghost">
                User guide
              </Link>
              <Link to="/dashboard/lab" className="sf-cta">
                Thesis Lab
              </Link>
            </div>
          </div>
        </section>

        <section className="sf-principles-sec border-t border-[var(--border)]">
          <h2 className="sf-display-md" data-split>
            Built for the first <em>honest hit</em>
          </h2>
          <div className="sf-principles-row mt-12">
            {PRINCIPLES.map(([t, d], i) => (
              <article key={t} className="sf-reveal">
                <p className="sf-mono mb-2">
                  <span className="sf-strike">{String(i + 1).padStart(2, "0")}</span>
                </p>
                <h3 className="text-xl font-bold tracking-tight text-[var(--ink)]">{t}</h3>
                <p className="mt-2 text-sm text-[var(--ink-2)]">{d}</p>
              </article>
            ))}
          </div>
        </section>

        <footer id="demo" className="sf-footer-block border-t border-[var(--border)] scroll-mt-20">
          <div className="sf-footer-demo sf-reveal">
            {/* Brand + thesis left · larger demo clip mid-right */}
            <div className="sf-footer-brand">
              <StrikeMark size="footer" line={["SWING", "HIT", "LIVE"]} />
              <div className="sf-footer-thesis">
                <span className="sf-footer-heart" aria-hidden>
                  <svg viewBox="0 0 32 28" className="sf-footer-heart-svg">
                    <path
                      className="sf-footer-heart-path"
                      d="M16 26 C16 26 2 16.5 2 9.2 C2 4.8 5.4 2 9.2 2 C12 2 14.2 3.5 16 6 C17.8 3.5 20 2 22.8 2 C26.6 2 30 4.8 30 9.2 C30 16.5 16 26 16 26 Z"
                    />
                  </svg>
                </span>
                <h2 className="sf-footer-thesis-title">{THESIS}</h2>
                <p className="sf-footer-thesis-scope">{THESIS_SCOPE}</p>
                <p className="sf-footer-thesis-punch">{THESIS_PUNCH}</p>
              </div>
            </div>
            <div className="sf-footer-video">
              <p className="sf-mono mb-2 text-[10px] tracking-widest text-[var(--ink-3)]">DEMO · LEVEL 2</p>
              <div className="sf-footer-video-frame">
                <DemoVideo mp4={DEMO_CLIP.mp4} webm={DEMO_CLIP.webm} poster={DEMO_CLIP.poster} label={DEMO_CLIP.alt} />
              </div>
            </div>
          </div>
          <div className="sf-footer-row sf-reveal">
            <p className="sf-mono">SOFTWARICA · KATHMANDU · 27.7172° N 085.3240° E</p>
            <div className="sf-footer-links">
              <Link to="/dashboard">Dashboard</Link>
              <Link to="/monsters">Monsters</Link>
              <Link to="/about/method">Method</Link>
              <Link to="/dashboard/guide">Guide</Link>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
}
