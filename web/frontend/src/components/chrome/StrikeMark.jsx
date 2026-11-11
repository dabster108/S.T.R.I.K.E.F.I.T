import { HEART_PATH, HEART_VIEWBOX } from "../../motion/heartPath.js";

/**
 * STRIKEFIT wordmark with the red ECG / heartbeat stroke from the brand mark.
 * size: "hero" | "nav" | "footer"
 * Hero line is a game-status readout, not a quote.
 */
export default function StrikeMark({ size = "hero", className = "", as: Tag = "p", line = size === "hero" ? "SWING → HIT → LIVE" : "" }) {
  return (
    <Tag className={`sf-strike-mark sf-strike-mark--${size} ${className}`} aria-label="STRIKEFIT">
      <svg className="sf-strike-mark-ecg" viewBox={HEART_VIEWBOX} aria-hidden preserveAspectRatio="none">
        <path
          className="sf-strike-mark-ecg-path"
          d={HEART_PATH}
          fill="none"
          stroke="var(--strike)"
          strokeWidth={size === "hero" ? 3.2 : 2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength="1"
        />
      </svg>
      <span className="sf-strike-mark-text">STRIKEFIT</span>
      {line ? <span className="sf-strike-mark-line">{line}</span> : null}
    </Tag>
  );
}
