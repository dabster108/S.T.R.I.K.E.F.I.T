import { useEffect, useRef, useState } from "react";
import DemoVideo from "../ui/DemoVideo.jsx";
import timeline from "../../content/level2DemoTimeline.json";
import { DEMO_CLIP } from "../../content/showcaseShots.js";
import { demoCredit } from "../../lib/demoCredit.js";

const TOTAL = timeline.durationSeconds;
const MARKS = timeline.markers.filter((m) => m.type !== "start");
const HEAT = { hit: "var(--heat-3)", guardedHit: "var(--heat-1)", guard: "var(--ice)", dodge: "var(--ice)", clash: "var(--heat-4)", warning: "var(--level-2)", low: "var(--heat-2)" };
const pct = (t) => `${(t / TOTAL) * 100}%`;

/**
 * The real Level 2 capture with its fight log under it: every mark is an event from the recorded take, and pressing one jumps
 * the clip there. The caption follows playback.
 */
export default function FightFilm({ className = "" }) {
  const video = useRef(null);
  const head = useRef(null);
  const [now, setNow] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const v = video.current;
    if (!v) return undefined;
    let raf = 0;
    const tick = () => {
      const t = v.currentTime;
      if (head.current) head.current.style.transform = `translateX(${pct(t)})`;
      let m = null;
      for (const x of MARKS) if (x.t <= t + 0.05) m = x;
      setNow((c) => (c === m ? c : m));
      raf = v.paused ? 0 : requestAnimationFrame(tick);
    };
    const start = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    v.addEventListener("play", start);
    v.addEventListener("seeked", start);
    start();
    return () => {
      cancelAnimationFrame(raf);
      v.removeEventListener("play", start);
      v.removeEventListener("seeked", start);
    };
  }, [ready]);

  const jump = (t) => {
    const v = video.current;
    if (v) v.currentTime = Math.max(0, t - 0.35);
  };

  return (
    <figure className={`film ${className}`}>
      <div className="film-frame">
        <DemoVideo
          mp4={DEMO_CLIP.mp4}
          webm={DEMO_CLIP.webm}
          poster={DEMO_CLIP.poster}
          label={DEMO_CLIP.alt}
          onVideoRef={(v) => {
            video.current = v;
            setReady(Boolean(v));
          }}
          fallback={<p className="film-missing">The clip could not be loaded. It is a 21 second Level 2 fight against the Crimson Warden.</p>}
        />
      </div>
      {ready && (
        <div className="film-log">
          <p className="film-now">{now ? now.label : "Fight starts"}</p>
          <div className="film-track">
            <span ref={head} className="film-head" aria-hidden />
            {MARKS.map((m) => (
              <button key={m.t} type="button" style={{ left: pct(m.t), "--c": HEAT[m.type] }} data-type={m.type} aria-label={`${m.label}, at ${m.t.toFixed(1)} seconds`} title={m.label} className={now === m ? "is-on" : ""} onClick={() => jump(m.t)} />
            ))}
          </div>
        </div>
      )}
      <figcaption>{demoCredit()}</figcaption>
    </figure>
  );
}
