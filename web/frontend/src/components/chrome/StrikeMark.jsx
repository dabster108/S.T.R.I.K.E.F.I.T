import { HEART_PATH, HEART_VIEWBOX } from "../../motion/heartPath.js";

const DEFAULT_STEPS = ["SWING", "HIT", "LIVE"];

/**
 * STRIKEFIT wordmark with the red ECG / heartbeat stroke from the brand mark.
 * size: "hero" | "nav" | "footer"
 * Hero line uses soft separators; SWING / HIT / LIVE highlight left → right.
 */
export default function StrikeMark({
  size = "hero",
  className = "",
  as: Tag = "p",
  line = size === "hero" ? DEFAULT_STEPS : "",
}) {
  const steps = Array.isArray(line)
    ? line
    : typeof line === "string" && line
      ? line
          .split(/\s*(?:→|->|—|–|\||\/|\·|\.)\s*/)
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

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
      {steps.length > 0 ? (
        <span className="sf-strike-mark-line" aria-label={steps.join(" to ")}>
          {steps.map((step, i) => (
            <span key={`${step}-${i}`} className="sf-strike-mark-step">
              {i > 0 ? <span className="sf-strike-mark-sep" aria-hidden /> : null}
              <span className="sf-strike-mark-word" style={{ "--i": i }}>
                {step}
              </span>
            </span>
          ))}
        </span>
      ) : null}
    </Tag>
  );
}
