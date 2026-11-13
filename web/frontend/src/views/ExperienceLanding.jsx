import { useCallback, useEffect, useRef, useState } from "react";
import { useNearViewport } from "../hooks/useNearViewport.js";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { startSmoothScroll, stopSmoothScroll, captureScrollTo } from "../motion/smoothScroll.js";
import { splitWords } from "../motion/splitText.js";
import { useUiStore } from "../store/ui.js";
import { audio } from "../audio/engine.js";
import { prefersReducedMotion } from "../hooks/motion.js";
import { usePauseOffscreen } from "../motion/index.js";
import { LEVELS, LEVEL_KEYS, swingBands } from "../lib/game.js";
import { guardianForKey } from "../lib/story.js";
import Preloader from "../components/chrome/Preloader.jsx";
import Hud from "../components/chrome/Hud.jsx";
import StrikeMark from "../components/chrome/StrikeMark.jsx";
import TechMarquee from "../components/landing/TechMarquee.jsx";
import DemoVideo from "../components/ui/DemoVideo.jsx";
import ArenaOrbit from "../components/landing/ArenaOrbit.jsx";
import QuestScene from "../3d/QuestScene.jsx";
import MonsterScene from "../3d/MonsterScene.jsx";
import ArenaCircle from "../3d/ArenaCircle.jsx";
import LazyCanvas from "../3d/LazyCanvas.jsx";
import { preloadLandingAssets, warmQuestModelLater } from "../lib/preloadLanding.js";
import { preferLightMonsters, stageDpr, whenIdle } from "../lib/deviceTier.js";
import { MONSTER_IMAGES } from "../lib/monsters.js";
import { HEART_PATH, HEART_VIEWBOX } from "../motion/heartPath.js";
import { DEMO_CLIP } from "../content/showcaseShots.js";
import { THESIS } from "../components/landing/shared.jsx";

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

/** White clear — mounts WebGL only when near the viewport. */
function ClearStage({ children, className = "", camera, dpr = [1, 1.2], rootMargin = "140px 0px", placeholder, transparent = false }) {
  return (
    <LazyCanvas
      className={`sf-stage-live ${className}`}
      camera={camera}
      dpr={stageDpr(dpr)}
      rootMargin={rootMargin}
      placeholder={placeholder}
      transparent={transparent}
    >
      {children}
    </LazyCanvas>
  );
}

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
 * Portrait while waiting. Once the 3D mesh is ready, portrait is removed so
 * we never stack silhouette + WebGL (the Harbor Tyrant double-ghost glitch).
 * Footer brand uses the same SWING / HIT / LIVE steps without arrow glyphs.
 */
function ExpertStage({ lightMonsters }) {
  const wrap = useRef(null);
  const near = useNearViewport(wrap, { rootMargin: "120px 0px" });
  const [allowFbx, setAllowFbx] = useState(false);
  const [meshReady, setMeshReady] = useState(false);
  const onMeshReady = useCallback(() => setMeshReady(true), []);

  useEffect(() => {
    if (lightMonsters || !near) return undefined;
    // Only start the ~51MB mesh after the section is actually visible.
    return whenIdle(() => setAllowFbx(true), 600);
  }, [lightMonsters, near]);

  return (
    <div ref={wrap} className={`sf-expert-stage-wrap${meshReady ? " is-mesh-ready" : ""}`}>
      {!meshReady ? <ExpertPortrait /> : null}
      {allowFbx ? (
        <ClearStage
          className="sf-monster-stage sf-expert-canvas"
          dpr={[1, 1.2]}
          rootMargin="0px"
          transparent={!meshReady}
          camera={{ position: [0.3, 1.1, 3.4], fov: 32 }}
        >
          <MonsterScene focus="expert" idleMotion steady={false} onReady={onMeshReady} />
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

function MilestoneRail() {
  return (
    <section id="levels" className="sf-milestones" data-animate-from="03" aria-labelledby="milestones-title">
      <div className="sf-milestones-head">
        <p className="sf-mono sf-milestones-kicker">
          <span className="sf-strike">03</span>
          <span className="text-[var(--ink-3)]"> —— MILESTONES</span>
        </p>
        <h2 id="milestones-title" className="sf-milestones-title">
          Three arenas, each a step up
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
  const [heroReady, setHeroReady] = useState(false);
  const [mountQuest, setMountQuest] = useState(false);
  const lightMonsters = preferLightMonsters();
  const setChapter = useUiStore((s) => s.setChapter);
  const setScroll = useUiStore((s) => s.setScroll);
  const preloaderDone = useUiStore((s) => s.preloaderDone);
  const soundOn = useUiStore((s) => s.soundOn);

  useEffect(() => {
    document.title = "STRIKEFIT · Softwarica research prototype";
    document.documentElement.classList.add("sf-experience");
    // Portraits only — Quest FBX waits until after first paint.
    preloadLandingAssets();
    // Bridge for web/tools/readme-media/hero-frames.mjs (GIF capture).
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("readmeCapture")) {
      window.__SF_CAPTURE__ = { scrollTo: captureScrollTo };
    }
    return () => {
      document.documentElement.classList.remove("sf-experience");
      if (typeof window !== "undefined") delete window.__SF_CAPTURE__;
    };
  }, []);

  useEffect(() => {
    if (!preloaderDone) return undefined;
    // Mount WebGL one tick after the preloader so the hero copy paints first.
    // Mount ASAP after preloader; Quest FBX was already kicked off during preload.
    warmQuestModelLater();
    return whenIdle(() => setMountQuest(true), 120);
  }, [preloaderDone]);

  useEffect(() => {
    if (!preloaderDone) return undefined;
    const reduced = prefersReducedMotion();
    if (reduced) {
      setHeroReady(true);
      return undefined;
    }
    const tl = gsap.timeline({ onComplete: () => setHeroReady(true) });
    tl.fromTo(
      ".sf-hero-copy",
      { y: 36, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.85, stagger: 0.08, ease: "power3.out" }
    );
    // SWING → HIT → LIVE: each word enters L→R in black, then settles on strike red.
    tl.fromTo(
      ".sf-strike-mark-step .sf-strike-mark-word",
      { x: -22, opacity: 0, color: "#121210" },
      {
        x: 0,
        opacity: 1,
        color: "#121210",
        duration: 0.5,
        stagger: 0.2,
        ease: "power2.out",
      },
      "-=0.35"
    );
    tl.to(".sf-strike-mark-step .sf-strike-mark-word", {
      color: "var(--strike)",
      duration: 0.4,
      stagger: 0.1,
      ease: "power1.out",
    });
    return () => tl.kill();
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

      // Word splits everywhere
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

      // From §03 onward — richer scroll reveals for text + fonts
      const from03 = root.current?.querySelectorAll(
        "#your-turn .sf-reveal, #softwarica .sf-reveal, .sf-principles-row .sf-reveal, .sf-footer-block .sf-reveal"
      );
      if (from03?.length && !reduced) {
        gsap.from(from03, {
          y: 48,
          opacity: 0,
          filter: "blur(4px)",
          stagger: 0.08,
          duration: 0.9,
          ease: "power3.out",
          scrollTrigger: {
            trigger: ".sf-milestones",
            start: "top 78%",
            toggleActions: "play none none reverse",
          },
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

      // Hero copy: black → full ink as you scroll through the first section.
      if (!reduced) {
        root.current?.querySelectorAll(".sf-ink-fill").forEach((el) => {
          gsap.fromTo(
            el,
            { backgroundPosition: "100% 0" },
            {
              backgroundPosition: "0% 0",
              ease: "none",
              scrollTrigger: {
                trigger: ".sf-hero",
                start: "top top",
                end: "bottom top",
                scrub: 0.55,
              },
            }
          );
        });
      }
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
      <div ref={root} className="sf-landing">
        {/* HERO — larger type + dominant Quest (no box) */}
        <section className="sf-hero sf-hero-split relative min-h-[100svh] px-6 pb-16 pt-28 sm:px-10 lg:pb-20 lg:pt-32">
          <div className="sf-hero-copy">
            <StrikeMark size="hero" />
          </div>
          <div className="sf-hero-grid mt-6 lg:mt-8">
            <div className="flex flex-col gap-6 lg:gap-7">
              <h1 className="sf-display sf-hero-copy">
                <span className="sf-ink-fill">From a swing</span>{" "}
                <span className="sf-ink-fill sf-ink-fill--soft">to a score</span>
              </h1>
              <p className="sf-lede sf-hero-copy">
                <span className="sf-ink-fill sf-ink-fill--lede">
                  A Softwarica research prototype: Meta Quest swings become live telemetry on this site.
                </span>
              </p>
              {heroReady && (
                <div className="sf-hero-copy flex flex-wrap gap-3">
                  <Link to="/dashboard" data-cursor-text="PLAY" className="sf-cta" onClick={() => soundOn && audio.click()}>
                    Open dashboard
                  </Link>
                  <a href="#ch-monsters" data-cursor-text="OPEN" className="sf-cta-ghost">
                    See the monster
                  </a>
                </div>
              )}
            </div>
            {mountQuest ? (
              <ClearStage
                className="sf-hero-stage"
                dpr={[1, 1.2]}
                rootMargin="80px 0px"
                camera={{ position: [2.2, 1.05, 5.4], fov: 30 }}
              >
                <QuestScene scrollLinked />
              </ClearStage>
            ) : (
              <div className="sf-hero-stage sf-3d-placeholder" aria-hidden />
            )}
          </div>
        </section>

        {/* Built-with strip — scrolls left as the page moves */}
        <TechMarquee scrollLinked />

        {/* Heart-rate flow — white */}
        <FlowMarquee />

        {/* Level 3 chapter — portrait instantly; 3D upgrades only when this block is on-screen. */}
        <section id="ch-monsters" data-chapter={1} className="sf-chapter sf-chapter-monsters">
          <div className="sf-monster-split">
            <ExpertStage lightMonsters={lightMonsters} />
            <div className="sf-monster-copy">
              <p className="sf-mono">
                <span className="sf-strike">02</span>
                <span className="text-[var(--ink-3)]"> —— LEVEL · 03</span>
              </p>
              <h2 className="sf-h2" data-split>
                Harbor Tyrant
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

        <section id="your-turn" className="sf-your-turn border-t border-[var(--border)] px-6 py-14 sm:px-10">
          <div className="sf-your-turn-grid mx-auto max-w-6xl">
            <div className="sf-reveal">
              <p className="sf-mono text-[var(--strike)]">YOUR TURN</p>
              <h2 className="sf-your-turn-title mt-3">Put the Quest on. Finish a battle.</h2>
              <p className="sf-body mt-3 !max-w-[42ch]">Hits land on the dashboard the moment SessionReporter fires.</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 lg:justify-end sf-reveal">
              <Link to="/dashboard" className="sf-cta" data-cursor-text="PLAY" onClick={() => soundOn && audio.click()}>
                Open dashboard
              </Link>
              <Link to="/dashboard/live" className="sf-cta-ghost" data-cursor-text="LIVE">
                Live Arena
              </Link>
            </div>
          </div>
        </section>

        <section id="softwarica" className="sf-research border-t border-[var(--border)] px-6 py-24 sm:px-10">
          <div className="sf-research-inner mx-auto max-w-6xl">
            <p className="sf-mono mb-3 sf-reveal">
              <span className="sf-strike">04</span> —— RESEARCH
            </p>
            <p className="sf-research-course sf-reveal">Computing with Artificial Intelligence</p>
            <h2 className="sf-display-md mt-4" data-split>
              Softwarica College <span className="sf-ink-2">prototype</span>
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

        <section className="border-t border-[var(--border)] px-6 py-24 sm:px-10">
          <h2 className="sf-display-md" data-split>
            Built for the first <span className="sf-ink-2">honest hit</span>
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
