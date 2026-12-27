import { CARD } from "../../config/wrapped.js";
import { MONSTER_IMAGES } from "../../lib/monsters.js";
import { weekLabel } from "../../lib/wrapped.js";
import { Reveal } from "../../motion/index.js";
import RadarChart from "../effort/RadarChart.jsx";
import RankBadge from "../rank/RankBadge.jsx";
import RankRing from "../rank/RankRing.jsx";
import { formatNumber } from "../../lib/format.js";
import Poster, { PosterName, display, levelHue } from "../share/Poster.jsx";

// One Wrapped slide as a 1080 x 1350 card. On screen it is scaled down to the page (a static transform) and its parts rise in with the
// shared <Reveal> motion; the PNG is rendered from an identical card with `animate` off, so nothing is captured half way through an entrance.
// Inline styles on purpose, as the other poster cards do: the PNG is made from this exact node. The card shows the pseudonym only.

// the big value shrinks with its length so a name like "The Harbor Tyrant" stays on one line of the 1080 px card
const valueSize = (v) => (v.length <= 6 ? 250 : v.length <= 9 ? 190 : v.length <= 12 ? 140 : v.length <= 17 ? 100 : 84);

function Part({ animate, index, children, style }) {
  return animate ? (
    <Reveal index={index} style={style}>
      {children}
    </Reveal>
  ) : (
    <div style={style}>{children}</div>
  );
}

export default function SlideCard({ slide, data, monsterLevel, rank, animate = true, nodeRef }) {
  const image = slide.id === "monster" && monsterLevel ? MONSTER_IMAGES[monsterLevel] : null;
  const radar = slide.id === "personality" && !slide.waiting && slide.axes.length >= 3;
  const hue = image ? levelHue(monsterLevel) : "var(--strike)";
  return (
    <Poster ref={nodeRef} w={CARD.w} h={CARD.h} pad={84} hue={hue} beam={image ? [44, 100] : [66, 100]} meta={`Wrapped, ${weekLabel(data.weekStart, data.weekEnd)}`} foot="Counted from finished fights. strikefit.vercel.app">
      {image && (
        <img src={image.webp[960]} alt="" width={560} style={{ position: "absolute", right: -40, top: 40, width: 560, height: "auto", maxHeight: 760, objectFit: "contain", objectPosition: "50% 0" }} />
      )}
      <PosterName size={58} style={{ marginTop: 34, color: "var(--ink-2)" }}>{data.playerName}</PosterName>

      <div style={{ position: "relative", flex: 1, display: "flex", flexDirection: "column", justifyContent: "flex-end", paddingBottom: 34 }}>
        {radar && (
          <Part animate={animate} index={1} style={{ alignSelf: "center" }}>
            <RadarChart axes={slide.axes} size={500} scale={1.5} caption="Effort fingerprint for the week" />
          </Part>
        )}

        <Part animate={animate} index={0} style={{ fontSize: 42, fontWeight: 600, color: "var(--ink-2)" }}>
          {slide.kicker}
        </Part>

        <Part
          animate={animate}
          index={1}
          style={{ ...display(valueSize(slide.value), /^[\d.,]+$/.test(slide.value) ? 72 : 112, 860), marginTop: 18, color: image ? hue : "var(--strike)", textTransform: "uppercase", overflowWrap: "anywhere" }}
        >
          {slide.value}
        </Part>
        {slide.unit && (
          <Part animate={animate} index={2} style={{ marginTop: -8, fontSize: 56, fontWeight: 600 }}>
            {slide.unit}
          </Part>
        )}

        <Part animate={animate} index={3} style={{ marginTop: 26, fontSize: slide.id === "personality" ? 34 : 44, fontWeight: 500, lineHeight: 1.3, maxWidth: 820 }}>
          {slide.headline}
        </Part>

        {slide.lines.length > 0 && (
          <Part animate={animate} index={4} style={{ marginTop: 18, fontSize: 36, fontWeight: 400, lineHeight: 1.5, color: "var(--ink-2)" }}>
            {slide.lines.map((l) => (
              <div key={l}>{l}</div>
            ))}
          </Part>
        )}

        {slide.id === "personality" && rank && (
          <Part animate={animate} index={5} style={{ marginTop: 22, display: "flex", alignItems: "center", gap: 24 }}>
            <RankRing info={rank} size="lg" animate={false} />
            <div>
              <RankBadge rank={rank.rank} size="md" />
              <div style={{ marginTop: 8, fontSize: 30, fontWeight: 600 }}>{formatNumber(rank.effortPoints)} effort points</div>
              {rank.nextRank && <div style={{ fontSize: 26, color: "var(--ink-2)" }}>{formatNumber(rank.pointsToNext)} to {rank.nextRank.name}</div>}
            </div>
          </Part>
        )}

        {slide.note && (
          <Part animate={animate} index={5} style={{ marginTop: 16, fontSize: 28, color: "var(--ink-2)" }}>
            {slide.note}
          </Part>
        )}
      </div>
    </Poster>
  );
}
