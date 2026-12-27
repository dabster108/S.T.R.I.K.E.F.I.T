import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useOnScreen, useReducedMotion } from "../../hooks/motion.js";
import { getDeviceTier } from "../../lib/deviceTier.js";
import { MONSTER_IMAGES } from "../../lib/monsters.js";
import ErrorBoundary from "../../3d/ErrorBoundary.jsx";
import Hero from "./Hero.jsx";
import Force from "./Force.jsx";
import Armory from "./Armory.jsx";

// three.js and the scene live in their own chunk: the headline paints first and the stage fades in when it is ready.
const World = lazy(() => import("../../3d/World.jsx"));

function hasWebGL() {
  try {
    return Boolean(document.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
}

/** The still stand-in for the hero: the game's own Harbor Tyrant render in front of the same cut. */
function StillStage() {
  const img = MONSTER_IMAGES.Hard;
  return (
    <div className="still" aria-hidden>
      <picture>
        <source type="image/avif" srcSet={`${img.avif[480]} 480w, ${img.avif[960]} 960w, ${img.avif[1440]} 1440w`} sizes="(max-width: 900px) 100vw, 60vw" />
        <img src={img.webp[960]} width={img.width} height={img.height} alt="" fetchpriority="high" />
      </picture>
    </div>
  );
}

/**
 * Hero, Force and Armory share one sticky 3D stage behind them. When the stage cannot or should not run (reduced motion, Calm
 * mode, low-end device, Data Saver, no WebGL 2, a crash), the same three sections render on their own, unpinned.
 */
export default function WorldStage() {
  const reduced = useReducedMotion();
  const [capable] = useState(() => getDeviceTier() !== "low" && hasWebGL());
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [box, near] = useOnScreen("20% 0px");
  const [awake, setAwake] = useState(() => !document.hidden);
  const live = capable && !reduced && !failed;
  const root = useRef(null);

  useEffect(() => {
    const on = () => setAwake(!document.hidden);
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);

  return (
    <div ref={root} className={`world ${live ? "is-live" : "is-still"} ${ready ? "is-ready" : ""}`}>
      <div ref={box} className="world-stage">
        {live ? (
          <ErrorBoundary onError={() => setFailed(true)}>
            <Suspense fallback={null}>
              <div className="world-canvas" aria-hidden>
                <World active={near && awake} onReady={() => setReady(true)} />
              </div>
            </Suspense>
          </ErrorBoundary>
        ) : (
          <StillStage />
        )}
        <div className="world-shade" aria-hidden />
      </div>
      <div className="world-acts">
        <Hero reduced={reduced} />
        <Force pinned={live} />
        <Armory pinned={live} />
      </div>
    </div>
  );
}
