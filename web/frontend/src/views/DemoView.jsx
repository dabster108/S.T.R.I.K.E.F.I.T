import { useEffect } from "react";
import { Link } from "react-router-dom";
import Hud from "../components/chrome/Hud.jsx";
import StrikeMark from "../components/chrome/StrikeMark.jsx";
import DemoVideo from "../components/ui/DemoVideo.jsx";
import { DEMO_CLIP } from "../content/showcaseShots.js";
import { demoCredit } from "../lib/demoCredit.js";

/** Standalone gameplay clip at `/demo` — avoids hash-scroll issues with `/monsters#demo`. */
export default function DemoView() {
  useEffect(() => {
    document.title = "Demo · STRIKEFIT";
    document.documentElement.classList.add("sf-experience");
    return () => document.documentElement.classList.remove("sf-experience");
  }, []);

  return (
    <div className="sf-monsters-page">
      <Hud mode="landing" />
      <main className="px-6 pb-16 pt-24 sm:px-10">
        <Link to="/" className="sf-mono text-[var(--strike)] hover:underline">
          ← HOME
        </Link>
        <div className="mt-8">
          <StrikeMark size="hero" as="h1" />
        </div>
        <p className="sf-mono mt-8">
          <span className="sf-strike">04</span>
          <span className="text-[var(--ink-3)]"> —— GAMEPLAY</span>
        </p>
        <h2 className="sf-h2 mt-3 !max-w-[16ch]">A Level 2 fight</h2>
        <p className="sf-body mt-4">Scripted Unity capture against the Crimson Warden.</p>
        <div className="mt-8 max-w-4xl overflow-hidden rounded-[var(--radius-m)] border border-[var(--border)] bg-[var(--night)] aspect-video">
          <DemoVideo
            mp4={DEMO_CLIP.mp4}
            webm={DEMO_CLIP.webm}
            poster={DEMO_CLIP.poster}
            label={DEMO_CLIP.alt}
            fallback={
              <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-2 px-6 text-center text-[var(--paper)]">
                <p className="sf-mono text-[10px] text-[var(--strike)]">DEMO CLIP</p>
                <p className="text-sm font-semibold">Missing public/video/level2-demo.*</p>
              </div>
            }
          />
        </div>
        <p className="mt-3 text-xs font-medium text-[var(--ink-3)]">{demoCredit()}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/monsters" className="sf-cta-ghost">
            All monsters
          </Link>
          <Link to="/dashboard" className="sf-cta">
            Open dashboard
          </Link>
        </div>
      </main>
    </div>
  );
}
