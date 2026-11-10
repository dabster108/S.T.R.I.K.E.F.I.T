import { useEffect, useRef } from "react";
import { usePauseOffscreen } from "../../motion/index.js";
import { useUiStore } from "../../store/ui.js";

const TECH = [
  ["Unity", "game engine"],
  ["Meta XR SDK", "hand + controller tracking"],
  ["Meta Quest 2", "headset"],
  ["Node", "API + live stream"],
  ["Postgres", "every session and hit"],
  ["Render", "API hosting"],
  ["Vercel", "this site"],
];

function Row({ hidden }) {
  return (
    <ul className="sf-tech-row" aria-hidden={hidden || undefined}>
      {TECH.map(([name, role]) => (
        <li key={name} className="sf-tech-item">
          <span className="sf-tech-name">{name}</span>
          <span className="sf-tech-role">{role}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Built-with strip. With `scrollLinked`, the track drifts left as the page scrolls
 * (horizontal scrub / parallax) — left, left, left with the scroll.
 */
export default function TechMarquee({ scrollLinked = false }) {
  const pause = usePauseOffscreen();
  const track = useRef(null);

  useEffect(() => {
    if (!scrollLinked) return undefined;
    return useUiStore.subscribe((s) => {
      if (!track.current) return;
      track.current.style.transform = `translate3d(${-(s.scrollProgress * 58)}%, 0, 0)`;
    });
  }, [scrollLinked]);

  return (
    <section ref={pause} aria-label="Built with" className={`sf-tech ${scrollLinked ? "sf-tech-scroll" : ""}`}>
      <div className="sf-tech-label">
        <p className="sf-mono">
          <span className="sf-strike">BUILT WITH</span>
        </p>
        <p className="sf-tech-count">
          <span className="tabular-nums">{String(TECH.length).padStart(2, "0")}</span> tools · Quest → site
        </p>
      </div>
      <div className="sf-tech-marquee" tabIndex={0} aria-label={`Technologies: ${TECH.map(([n]) => n).join(", ")}`}>
        <div ref={track} className={`sf-tech-track ${scrollLinked ? "sf-tech-track--scrub" : ""}`}>
          <Row />
          <Row hidden />
          {scrollLinked && <Row hidden />}
        </div>
      </div>
    </section>
  );
}
