import { useState } from "react";
import { Link } from "react-router-dom";
import { LEVELS } from "../../lib/game.js";
import SwingDemo from "./SwingDemo.jsx";
import { Reveal, SectionHead, card } from "./shared.jsx";

const PAINS = [
  ["Gestures, not effort", "A flick registers the same as a full-body swing in most VR games."],
  ["The lazy move wins", "Scores rise without measuring how hard you actually moved."],
  ["Effort goes unrewarded", "When fitness is the goal, unmetered effort stops feeling worth it."],
];

const STEPS = [
  ["Swing", "Track both hands independently."],
  ["Measure", "Use the faster of controller and weapon speed (m/s)."],
  ["Scale", `Damage from ${LEVELS.Easy.swing.min} m/s up to ×${LEVELS.Easy.swing.maxMul} at the cap.`],
  ["Feedback", "Tiered hits, XP, and a live dashboard stream."],
];

// One editorial block: the problem in three lines, then the pipeline with the interactive demo (replaces separate Problem + HowItWorks scroll).
export default function LandingPitch() {
  const [demo, setDemo] = useState({ level: "Easy", speed: 3.4 });
  return (
    <section id="why" aria-labelledby="why-title" className="border-y border-[var(--border)] bg-[var(--surface)]/70 backdrop-blur-sm">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:grid lg:grid-cols-12 lg:gap-12 lg:py-24">
        <div className="lg:col-span-5">
          <Reveal from="left" className="reveal-slow">
            <SectionHead id="why-title" index="01" eyebrow="The idea" title="Movement is not effort." layout="stack" from="left">
              STRIKEFIT ties damage to swing speed captured at impact, so the only way to hit harder is to swing harder.
            </SectionHead>
          </Reveal>
          <ul className="mt-8 space-y-4">
            {PAINS.map(([title, body], i) => (
              <Reveal key={title} from="left" index={i + 1} delay={100} className="reveal-slow flex gap-3">
                <span className="t-index shrink-0 pt-0.5">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <p className="text-sm font-extrabold text-[var(--ink)]">{title}</p>
                  <p className="mt-1 text-sm font-medium leading-relaxed text-[var(--ink-secondary)]">{body}</p>
                </div>
              </Reveal>
            ))}
          </ul>
        </div>

        <div id="how" className="mt-14 lg:col-span-7 lg:mt-0">
          <Reveal from="right" className="reveal-slow">
            <p className="t-kicker">How it works</p>
            <p className="t-h3 mt-2 text-[var(--ink)]">Four steps, one frame</p>
          </Reveal>
          <Reveal from="right" delay={80} className="reveal-slow mt-6">
            <SwingDemo step={1} onChange={setDemo} />
          </Reveal>
          <ol className="mt-6 grid gap-2 sm:grid-cols-2">
            {STEPS.map(([title, body], i) => (
              <Reveal key={title} from="right" index={i} delay={120} className={`reveal-slow ${card} px-4 py-3`}>
                <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--accent-strong)]">{title}</p>
                <p className="mt-1 text-xs font-medium leading-relaxed text-[var(--ink-secondary)]">{body}</p>
              </Reveal>
            ))}
          </ol>
          <p className="mt-5 text-sm font-semibold text-[var(--muted)]">
            Full damage curves and study method{" "}
            <Link to="/about/method" className="font-bold text-[var(--accent)] hover:underline">
              on the method page
            </Link>
            .
          </p>
        </div>
      </div>
    </section>
  );
}
