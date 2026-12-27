import { useCallback, useRef, useState } from "react";
import { Link } from "react-router-dom";
import SwingLayer from "./SwingLayer.jsx";
import { demoSpeed } from "../../lib/practice.js";
import { TIER_LABEL, simulateHit } from "../../lib/game.js";
import { heatCss } from "../../3d/heat.js";
import { audio } from "../../audio/engine.js";
import { useUiStore } from "../../store/ui.js";

const touch = () => typeof window !== "undefined" && window.matchMedia("(hover: none)").matches;

/**
 * The thesis in one gesture: the page reads how fast you sweep across it, the way the game reads a controller, and shows what
 * that swing would have done on Level 1 (lib/game.js simulateHit).
 */
export default function Hero({ reduced }) {
  const section = useRef(null);
  const layer = useRef(null);
  const live = useRef(null);
  const n = useRef(1);
  const [hit, setHit] = useState(null);

  const onSpeed = useCallback((v) => {
    const el = live.current;
    if (!el) return;
    el.style.setProperty("--v", Math.min(1, v / 8).toFixed(3));
    el.style.setProperty("--heat", heatCss(Math.min(1, v / 7)));
  }, []);
  const onSwing = useCallback(({ speed, x, y }) => {
    const r = simulateHit(speed, "Easy");
    setHit((h) => ({ id: (h?.id || 0) + 1, speed, x, y, tier: r.tier, damage: Math.round(r.damage) }));
    if (useUiStore.getState().soundOn) audio.click?.();
  }, []);

  return (
    <section ref={section} className="hero" id="top">
      <SwingLayer target={section} handle={layer} onSwing={onSwing} onSpeed={onSpeed} still={reduced} />
      {hit && hit.damage > 0 && (
        <span key={hit.id} className="hero-pop" style={{ left: hit.x, top: hit.y, color: heatCss(0.35 + hit.speed / 13), fontSize: `${2.6 + hit.speed * 0.55}rem` }} aria-hidden>
          {hit.damage}
        </span>
      )}
      <div className="hero-copy">
        <h1>
          <span>Swing</span> <span>like you</span> <span>mean it</span>
        </h1>
        <p className="lede">A VR monster fight on Meta Quest where the speed of your arm is the damage. Tap, and it barely registers.</p>
        <div className="cta-row">
          <Link to="/dashboard" className="strike-btn">
            Open the dashboard
          </Link>
          <a href="#footage" className="line-btn">
            Watch a fight
          </a>
        </div>
      </div>
      <div className="hero-read">
        <div className="hero-meter" ref={live} aria-hidden>
          <i />
        </div>
        {hit ? (
          <p className="hero-hit" aria-live="polite">
            <b className="tabular-nums">{hit.speed.toFixed(1)}</b>
            <span>
              m/s, {TIER_LABEL[hit.tier].toLowerCase()}
              <br />
              {hit.damage ? `${hit.damage} damage on Level 1` : "too slow to count on Level 1"}
            </span>
          </p>
        ) : (
          <p className="hero-hint">{reduced ? "Throw a swing to see its damage." : touch() ? "Swipe across it, hard." : "Whip your cursor across it."}</p>
        )}
        <p className="hero-note">
          {hit && <span>Estimated from your pointer. </span>}
          <button type="button" onClick={() => layer.current?.demo(demoSpeed(n.current++, "Easy"))}>
            Throw one for me
          </button>
        </p>
      </div>
    </section>
  );
}
