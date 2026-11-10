import { HEART_PATH, HEART_VIEWBOX } from "../../motion/heartPath.js";

/**
 * STRIKEFIT wordmark with the red ECG / heartbeat stroke from the brand mark.
 * size: "hero" | "nav" | "footer"
 */
export default function StrikeMark({ size = "hero", className = "", as: Tag = "p" }) {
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
    </Tag>
  );
}
