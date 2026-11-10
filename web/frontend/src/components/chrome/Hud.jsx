import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useUiStore } from "../../store/ui.js";
import { audio, unlockAudio } from "../../audio/engine.js";

const KTM = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kathmandu",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

function pad(n, w = 2) {
  return String(n).padStart(w, "0");
}

export default function Hud({ mode = "landing" }) {
  const soundOn = useUiStore((s) => s.soundOn);
  const progress = useUiStore((s) => s.scrollProgress);
  const velocity = useUiStore((s) => s.scrollVelocity);
  const clock = useUiStore((s) => s.clock);
  const setClock = useUiStore((s) => s.setClock);
  const toggleSound = useUiStore((s) => s.toggleSound);

  useEffect(() => {
    const tick = () => {
      // Real Kathmandu wall time (UTC+5:45), not the browser's local zone.
      setClock(`GMT+5:45 ${KTM.format(new Date())}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [setClock]);

  const onSound = async () => {
    await unlockAudio();
    const next = !soundOn;
    toggleSound();
    audio.setMaster(next);
  };

  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  const jitter = Math.min(2.2, Math.abs(velocity) * 0.35);
  const lat = (27.7172 + (Math.sin(progress * 40) * jitter) / 1000).toFixed(4);
  const lon = (85.324 + (Math.cos(progress * 40) * jitter) / 1000).toFixed(4);

  return (
    <div className={`sf-hud ${mode === "landing" ? "sf-hud-landing" : "sf-hud-app"}`}>
      <div className="sf-hud-top">
        <Link to="/" className="sf-mono sf-hud-brand" data-cursor-text="HOME">
          STRIKEFIT®
        </Link>
        {mode === "landing" && (
          <p className="sf-mono sf-hud-progress" aria-live="polite">
            {pad(pct, 3)}%
          </p>
        )}
        <div className="sf-hud-right">
          <button type="button" className="sf-mono sf-sound" data-cursor-text="AUDIO" onClick={onSound} aria-pressed={soundOn}>
            <span className={`sf-eq ${soundOn ? "is-on" : ""}`} aria-hidden>
              <i />
              <i />
              <i />
            </span>
            SOUND {soundOn ? "ON" : "OFF"}
          </button>
          <time className="sf-mono sf-hud-clock" dateTime={new Date().toISOString()} aria-label="Kathmandu time">
            {clock || "GMT+5:45 --:--:--"}
          </time>
        </div>
      </div>
      {mode === "landing" && (
        <p className="sf-mono sf-hud-coords" style={{ transform: `translate3d(${jitter}px, ${-jitter}px, 0)` }}>
          {lat}° N {lon}° E
        </p>
      )}
    </div>
  );
}
