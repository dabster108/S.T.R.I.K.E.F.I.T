// The wordmark is a swing: each letter is set wider than the one before it, so the word speeds up as you read it.
// (Anybody's width axis, 50% at rest to 150% at contact.) One text node per letter, hidden from readers behind the label.
const LETTERS = [..."STRIKEFIT"];
const WIDTHS = [52, 58, 66, 74, 84, 96, 112, 128, 150];

/** size: "nav" | "footer" | "hero" */
export default function StrikeMark({ size = "nav", as: Tag = "span", className = "" }) {
  return (
    <Tag className={`mark mark--${size} ${className}`}>
      <span className="sr-only">STRIKEFIT</span>
      <span className="mark-word" aria-hidden>
        {LETTERS.map((ch, i) => (
          <span key={i} style={{ fontStretch: `${WIDTHS[i]}%`, "--i": i }}>
            {ch}
          </span>
        ))}
      </span>
    </Tag>
  );
}
