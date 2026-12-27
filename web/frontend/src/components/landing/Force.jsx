import { useEffect, useRef, useState } from "react";
import { useScroll } from "../../hooks/motion.js";
import { SWING_SPEED_CAP, TIER_LABEL, simulateHit, swingBands } from "../../lib/game.js";
import { heatCss } from "../../3d/heat.js";
import { FORCE_LEN, actsAt, speedAt } from "../../motion/worldState.js";

const BANDS = swingBands("Easy", SWING_SPEED_CAP);
const SAYS = {
  none: `Under ${BANDS[0].to} m/s the game ignores you.`,
  tap: "A tap. It counts, barely.",
  light: "A light hit. Every extra m/s adds damage from here.",
  medium: "A real swing. Bonus XP from here up.",
  full: "Full power. This is the workout.",
};

/**
 * Scroll swings the hammer: 0 to 8 m/s, with the tier, the damage and the figure's own width and colour all following the speed.
 * Pinned over the 3D stage; without it (reduced motion, no WebGL) the same readout is driven by a slider.
 */
export default function Force({ pinned }) {
  const root = useRef(null);
  const [v, setV] = useState(pinned ? 0 : 5.4);
  const last = useRef(-1);

  useScroll((y) => {
    if (!pinned) return;
    const next = Math.round(speedAt(actsAt(y / Math.max(1, window.innerHeight)).force) * 10) / 10;
    if (next !== last.current) {
      last.current = next;
      setV(next);
    }
  });
  useEffect(() => {
    if (!pinned) setV(5.4);
  }, [pinned]);

  const hit = simulateHit(v, "Easy");
  const k = v / SWING_SPEED_CAP;
  return (
    <section ref={root} className={`force ${pinned ? "is-pinned" : ""}`} id="force" aria-labelledby="force-title" style={{ "--len": FORCE_LEN, "--k": k.toFixed(3), "--heat": heatCss(Math.max(0.2, k)) }}>
      <div className="force-pin">
        <div className="force-copy">
          <h2 id="force-title" className="h-section">
            Speed at impact is the damage
          </h2>
          <p>The game reads how fast the controller is moving at the moment it connects. No gestures, no button to mash.</p>
        </div>
        <div className="force-read">
          <p className="force-speed">
            <b style={{ fontStretch: `${Math.round(56 + k * 64)}%` }}>{v.toFixed(1)}</b>
            <span>m/s</span>
          </p>
          <div className="force-out">
            <p className="force-tier">{TIER_LABEL[hit.tier]}</p>
            <p>
              <strong className="tabular-nums">{Math.round(hit.damage)}</strong> damage on Level 1
            </p>
            <p className="force-says">{SAYS[hit.tier]}</p>
          </div>
          <div className="force-bands" role="img" aria-label={`Swing bands on Level 1: ${BANDS.map((b) => `${b.label} from ${b.from}`).join(", ")} metres per second`}>
            {BANDS.map((b) => (
              <span key={b.id} data-band={b.id} className={b.id === hit.tier ? "is-on" : ""} style={{ flexGrow: b.to - b.from }}>
                <em>{b.id === "tap" ? "" : b.label}</em>
              </span>
            ))}
            <i aria-hidden />
          </div>
          {!pinned && (
            <label className="force-slider">
              Swing speed
              <input type="range" min="0" max={SWING_SPEED_CAP} step="0.1" value={v} onChange={(e) => setV(Number(e.target.value))} />
            </label>
          )}
        </div>
      </div>
    </section>
  );
}
