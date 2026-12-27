import { forwardRef } from "react";

// The one frame behind every exported picture (fight recap, week, fingerprint, Wrapped, practice): steel ground, a beam cut at the strike
// angle in the colour of whoever the card is about, the wordmark, and a line at the foot. Inline styles on purpose: the PNG is rendered
// from this exact node. No transform on the node itself, so exporting it is pixel-exact.

export const display = (size, stretch = 72, weight = 840) => ({
  fontFamily: "var(--font-display)",
  fontStretch: `${stretch}%`,
  fontWeight: weight,
  fontSize: size,
  lineHeight: 0.92,
  fontVariantNumeric: "tabular-nums",
});

const Wordmark = ({ size }) => (
  <div style={{ ...display(size, 118, 900), textTransform: "uppercase" }}>
    Strike<span style={{ color: "var(--strike)" }}>fit</span>
  </div>
);

const Poster = forwardRef(function Poster({ w, h, hue = "var(--strike)", meta, foot, pad = 72, mark = 42, beam = [62, 100], children, style }, ref) {
  const lean = (h * 0.25) / w; // tan(14deg), as a share of the width
  const [from, to] = beam;
  const poly = `polygon(${from + lean * 50}% 0, ${to + lean * 50}% 0, ${to - lean * 50}% 100%, ${from - lean * 50}% 100%)`;
  return (
    <div
      ref={ref}
      style={{ position: "relative", width: w, height: h, boxSizing: "border-box", padding: `${pad * 0.86}px ${pad}px ${pad * 0.7}px`, background: "var(--bg)", color: "var(--ink)", fontFamily: "var(--font-ui)", display: "flex", flexDirection: "column", overflow: "hidden", ...style }}
    >
      <div aria-hidden style={{ position: "absolute", inset: 0, clipPath: poly, background: `linear-gradient(180deg, color-mix(in srgb, ${hue} 7%, var(--bg)), color-mix(in srgb, ${hue} 34%, var(--bg)))` }} />
      <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24 }}>
        <Wordmark size={mark} />
        {meta && <div style={{ fontSize: mark * 0.66, fontWeight: 500, color: "var(--ink-2)" }}>{meta}</div>}
      </div>
      <div style={{ position: "relative", flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>{children}</div>
      {foot && <div style={{ position: "relative", fontSize: 22, fontWeight: 400, color: "var(--ink-2)", lineHeight: 1.4, paddingTop: 20 }}>{foot}</div>}
    </div>
  );
});
export default Poster;

export const PosterName = ({ children, size = 84, style }) => <div style={{ ...display(size, 122, 860), textTransform: "uppercase", overflowWrap: "anywhere", ...style }}>{children}</div>;

// The number the card is about, in heat.
export const PosterFigure = ({ label, value, unit, note, style }) => (
  <div style={style}>
    <div style={{ fontSize: 30, fontWeight: 600, color: "var(--ink-2)" }}>{label}</div>
    <div style={{ display: "flex", alignItems: "baseline", gap: 18, marginTop: 10 }}>
      <span style={{ ...display(190), color: "var(--strike)" }}>{value}</span>
      <span style={{ fontSize: 40, fontWeight: 600 }}>{unit}</span>
    </div>
    {note && <div style={{ fontSize: 28, fontWeight: 500, color: "var(--ink-2)", marginTop: 12 }}>{note}</div>}
  </div>
);

// A ruled pair of columns; the figures carry it, so nothing is boxed.
export const PosterFacts = ({ items, size = 62, style }) => (
  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: 48, ...style }}>
    {items.map((t) => (
      <div key={t.label} style={{ borderTop: "2px solid var(--border-strong)", padding: "18px 0 24px" }}>
        <div style={{ fontSize: 25, fontWeight: 500, color: "var(--ink-2)" }}>{t.label}</div>
        <div style={{ ...display(size), marginTop: 10 }}>{t.value}</div>
        {t.sub && <div style={{ fontSize: 23, fontWeight: 400, color: "var(--ink-2)", marginTop: 8 }}>{t.sub}</div>}
      </div>
    ))}
  </div>
);

export const levelHue = (level) => ({ Easy: "var(--level-1)", Medium: "var(--level-2)", Hard: "var(--level-3)" })[level] || "var(--strike)";
