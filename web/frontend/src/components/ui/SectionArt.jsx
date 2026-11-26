// Small animated illustrations, one per dashboard section. Pure SVG + CSS (transform / opacity / stroke-dashoffset only),
// so they cost no JS per frame, honour reduced-motion and Calm mode (styles/studio-art.css), and need no image downloads.
// Colours come from the theme: ink for structure, --strike for the one thing that moves.

const S = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" };

const ART = {
  "": (
    <>
      <path d="M12 66h96" {...S} opacity=".35" />
      {[18, 38, 58, 78].map((x, i) => (
        <rect key={x} x={x} y={66 - [18, 30, 22, 40][i]} width="14" height={[18, 30, 22, 40][i]} rx="2" className="art-rise" style={{ "--d": `${i * 120}ms` }} fill="currentColor" opacity=".16" />
      ))}
      <path d="M14 52l22-14 20 8 26-26 14 6" {...S} className="art-draw" stroke="var(--strike)" pathLength="1" />
      <circle cx="96" cy="26" r="4" fill="var(--strike)" className="art-pop" />
    </>
  ),
  live: (
    <>
      <circle cx="60" cy="40" r="6" fill="var(--strike)" className="art-beat" />
      {[0, 1, 2].map((i) => (
        <circle key={i} cx="60" cy="40" r="10" {...S} stroke="var(--strike)" className="art-ripple" style={{ "--d": `${i * 700}ms` }} />
      ))}
      <path d="M14 40h20l6-14 8 28 6-14h46" {...S} opacity=".35" />
    </>
  ),
  broadcast: (
    <>
      <rect x="28" y="30" width="64" height="38" rx="5" {...S} />
      <path d="M48 30l-8-12M72 30l8-12" {...S} />
      <circle cx="60" cy="49" r="7" fill="var(--strike)" className="art-beat" />
      <path d="M12 26a28 28 0 000 28M108 26a28 28 0 010 28" {...S} className="art-wave" stroke="var(--strike)" />
      <path d="M4 18a40 40 0 000 44M116 18a40 40 0 010 44" {...S} className="art-wave art-wave-2" stroke="var(--strike)" />
    </>
  ),
  players: (
    <>
      {[28, 60, 92].map((x, i) => (
        <g key={x} className="art-bob" style={{ "--d": `${i * 220}ms` }}>
          <circle cx={x} cy="30" r="9" {...S} stroke={i === 1 ? "var(--strike)" : "currentColor"} />
          <path d={`M${x - 14} 60a14 14 0 0128 0`} {...S} stroke={i === 1 ? "var(--strike)" : "currentColor"} />
        </g>
      ))}
    </>
  ),
  player: (
    <>
      <circle cx="60" cy="40" r="26" {...S} strokeDasharray="3 7" opacity=".4" className="art-spin" />
      <circle cx="60" cy="33" r="9" {...S} />
      <path d="M44 58a16 16 0 0132 0" {...S} />
      <circle cx="60" cy="14" r="4" fill="var(--strike)" className="art-orbit" />
    </>
  ),
  sessions: (
    <>
      {[0, 1, 2, 3].map((i) => (
        <g key={i} className="art-slide" style={{ "--d": `${i * 140}ms` }}>
          <rect x="14" y={12 + i * 15} width="92" height="11" rx="3" {...S} opacity={i === 1 ? 1 : 0.4} stroke={i === 1 ? "var(--strike)" : "currentColor"} />
          <circle cx="24" cy={17.5 + i * 15} r="2.2" fill={i === 1 ? "var(--strike)" : "currentColor"} opacity=".7" />
          <path d={`M34 ${17.5 + i * 15}h${40 - i * 6}`} {...S} strokeWidth="1.6" opacity=".5" />
        </g>
      ))}
    </>
  ),
  session: (
    <>
      <path d="M12 56h96" {...S} opacity=".3" />
      {[20, 38, 52, 70, 88].map((x, i) => (
        <path key={x} d={`M${x} 56v-${[10, 24, 14, 30, 18][i]}`} {...S} className="art-rise" style={{ "--d": `${i * 110}ms` }} stroke={i === 3 ? "var(--strike)" : "currentColor"} />
      ))}
      <circle cx="70" cy="26" r="4.5" fill="var(--strike)" className="art-pop" />
    </>
  ),
  leaderboard: (
    <>
      <rect x="22" y="44" width="22" height="22" rx="2" fill="currentColor" opacity=".16" className="art-rise" style={{ "--d": "150ms" }} />
      <rect x="49" y="30" width="22" height="36" rx="2" fill="var(--strike)" opacity=".85" className="art-rise" />
      <rect x="76" y="50" width="22" height="16" rx="2" fill="currentColor" opacity=".16" className="art-rise" style={{ "--d": "300ms" }} />
      <path d="M52 20l4 5 4-8 4 8 4-5-2 9H54z" fill="var(--strike)" className="art-bob" />
      <path d="M14 66h92" {...S} opacity=".35" />
    </>
  ),
  compare: (
    <>
      <path d="M60 14v52M40 66h40" {...S} opacity=".5" />
      <g className="art-tilt">
        <path d="M24 26h72" {...S} />
        <path d="M32 26l-9 18h18zM88 26l-9 18h18z" {...S} />
        <circle cx="32" cy="38" r="3" fill="var(--strike)" />
      </g>
    </>
  ),
  analytics: (
    <>
      <path d="M14 14v52h92" {...S} opacity=".4" />
      <path d="M20 54c14-4 18-24 32-22s18 16 30 6 16-22 24-24" {...S} className="art-draw" stroke="var(--strike)" pathLength="1" />
      {[[52, 32], [82, 38], [106, 14]].map(([x, y], i) => (
        <circle key={x} cx={x} cy={y} r="3.5" fill="var(--strike)" className="art-pop" style={{ "--d": `${700 + i * 180}ms` }} />
      ))}
    </>
  ),
  lab: (
    <>
      <path d="M50 12h20M54 12v18L38 58a6 6 0 005 9h34a6 6 0 005-9L66 30V12" {...S} />
      <path d="M42 52h36" {...S} stroke="var(--strike)" opacity=".8" />
      {[0, 1, 2].map((i) => (
        <circle key={i} cx={54 + i * 8} cy="58" r="2.4" fill="var(--strike)" className="art-bubble" style={{ "--d": `${i * 500}ms` }} />
      ))}
    </>
  ),
  engagement: (
    <>
      <path d="M60 62S28 44 28 28a16 16 0 0132-4 16 16 0 0132 4c0 16-32 34-32 34z" {...S} stroke="var(--strike)" className="art-beat" />
      <path d="M24 44h14l6-10 8 20 6-10h32" {...S} opacity=".4" />
      <path d="M96 10l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="currentColor" opacity=".5" className="art-twinkle" />
    </>
  ),
  export: (
    <>
      <path d="M38 10h32l14 14v44H38z" {...S} />
      <path d="M70 10v14h14" {...S} />
      <g className="art-drop">
        <path d="M60 34v22M50 48l10 10 10-10" {...S} stroke="var(--strike)" />
      </g>
      <path d="M46 66h28" {...S} opacity=".4" />
    </>
  ),
  story: (
    <>
      <path d="M60 22c-10-8-26-8-40-2v44c14-6 30-6 40 2 10-8 26-8 40-2V20c-14-6-30-6-40 2z" {...S} />
      <path d="M60 22v44" {...S} opacity=".5" />
      <path d="M28 32c8-2 16-1 24 2M28 42c8-2 16-1 24 2" {...S} strokeWidth="1.6" opacity=".45" />
      <path d="M92 8l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="var(--strike)" className="art-twinkle" />
    </>
  ),
  guide: (
    <>
      <circle cx="60" cy="40" r="26" {...S} />
      <g className="art-needle">
        <path d="M60 18l7 22-7 22-7-22z" fill="var(--strike)" opacity=".9" />
      </g>
      <circle cx="60" cy="40" r="3" fill="var(--paper, #fff)" stroke="currentColor" strokeWidth="2" />
    </>
  ),
  connection: (
    <>
      {[26, 18, 10].map((r, i) => (
        <path key={r} d={`M${60 - r * 1.5} ${46 - r * 0.2}a${r * 1.9} ${r * 1.9} 0 0 1 ${r * 3} 0`} {...S} stroke="var(--strike)" className="art-arc" style={{ "--d": `${(2 - i) * 260}ms` }} />
      ))}
      <circle cx="60" cy="56" r="4" fill="var(--strike)" className="art-beat" />
      <path d="M20 68h80" {...S} opacity=".3" />
    </>
  ),
};

export const ART_SECTIONS = Object.keys(ART);

/** Animated line illustration for a dashboard section id ("", "live", "players", ...). Renders nothing for unknown ids. */
export default function SectionArt({ section, className = "" }) {
  const art = ART[section];
  if (!art) return null;
  return (
    <svg className={`sf-art ${className}`} viewBox="0 0 120 80" role="presentation" aria-hidden="true" focusable="false">
      {art}
    </svg>
  );
}
