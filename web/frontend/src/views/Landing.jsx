import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { warmUp } from "../lib/api.js";
import { prefersReducedMotion } from "../hooks/motion.js";
import { captureScrollTo, startSmoothScroll, stopSmoothScroll } from "../motion/smoothScroll.js";
import { setupLandingScroll } from "../motion/landingScroll.js";
import { warmLandingModels } from "../lib/preloadLanding.js";
import { getDeviceTier } from "../lib/deviceTier.js";
import { useUiStore } from "../store/ui.js";
import Preloader from "../components/chrome/Preloader.jsx";
import LandingNav from "../components/landing/LandingNav.jsx";
import { FinalCta, Footer } from "../components/landing/FinalCta.jsx";
import WorldStage from "../components/landing/WorldStage.jsx";
import FightFilm from "../components/landing/FightFilm.jsx";
import GuardianSelect from "../components/story/GuardianSelect.jsx";
import Scoreboard from "../components/landing/Scoreboard.jsx";
import Research from "../components/landing/Research.jsx";

gsap.registerPlugin(ScrollTrigger);

/**
 * The public front page. The order is the game's own: feel the swing, see what speed is worth, pick a weapon, watch a fight, meet
 * who you fight, see where the numbers go, then the research behind it and the way in.
 */
export default function Landing() {
  const loaded = useUiStore((s) => s.preloaderDone);

  useEffect(() => {
    document.title = "STRIKEFIT · Swing like you mean it";
    warmUp();
    if (getDeviceTier() !== "low" && !prefersReducedMotion()) warmLandingModels();
    // Bridge for web/tools/readme-media/hero-frames.mjs (GIF capture).
    if (new URLSearchParams(window.location.search).has("readmeCapture")) window.__SF_CAPTURE__ = { scrollTo: captureScrollTo };
    return () => {
      delete window.__SF_CAPTURE__;
    };
  }, []);

  useEffect(() => {
    if (!loaded) return undefined;
    const reduced = prefersReducedMotion();
    startSmoothScroll({ enabled: !reduced });
    const ctx = gsap.context(() => setupLandingScroll({ reduced }));
    return () => {
      ctx.revert();
      stopSmoothScroll();
    };
  }, [loaded]);

  return (
    <div className={`landing ${loaded ? "is-loaded" : ""}`}>
      <a href="#footage" className="skip-link">
        Skip the 3D intro
      </a>
      <Preloader />
      <LandingNav overlay />
      <main id="main">
        <WorldStage />

        <section className="section footage" id="footage" aria-labelledby="footage-title">
          <div className="footage-head wrap">
            <h2 id="footage-title" className="h-section">
              Twenty-one seconds with the Warden
            </h2>
            <p>A Level 2 fight, straight from the game. Press a mark on the strip to jump to that moment.</p>
          </div>
          <FightFilm />
        </section>

        <section className="section guardians" id="guardians" aria-labelledby="guardians-title">
          <div className="wrap">
            <h2 id="guardians-title" className="h-section">
              Three guardians remain
            </h2>
            <GuardianSelect />
          </div>
        </section>

        <Scoreboard />
        <Research />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
