import { useRef, useState } from "react";
import { guardians, levels as storyLevels } from "../../lib/story.js";
import { LEVELS } from "../../lib/game.js";
import { MONSTER_IMAGES } from "../../lib/monsters.js";

const keyOf = (level) => storyLevels.find((l) => l.level === level)?.key;
const TOP_HP = Math.max(...Object.values(LEVELS).map((l) => l.hp));

function Portrait({ level, sizes, eager = false, alt = "" }) {
  const img = MONSTER_IMAGES[level];
  const set = (s) => `${s[480]} 480w, ${s[960]} 960w, ${s[1440]} 1440w`;
  return (
    <picture>
      <source type="image/avif" srcSet={set(img.avif)} sizes={sizes} />
      <source type="image/webp" srcSet={set(img.webp)} sizes={sizes} />
      <img src={img.webp[960]} width={img.width} height={img.height} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" draggable={false} />
    </picture>
  );
}

/**
 * Character select for the three guardians: a big portrait, the facts, and three slanted picks (ARIA tabs: arrows, Home, End).
 * Names, lore, weapons and tips come from content/story.json; health and arenas from lib/game.js. Portraits are renders of the
 * real Unity models (lib/monsters.js).
 */
export default function GuardianSelect({ start = 0, headingLevel: H = "h3" }) {
  const [i, setI] = useState(start);
  const tabs = useRef([]);
  const g = guardians[i];
  if (!g) return null;
  const key = keyOf(g.level);
  const l = LEVELS[key];
  const move = (to) => {
    const n = (to + guardians.length) % guardians.length;
    setI(n);
    tabs.current[n]?.focus();
  };
  const onKey = (e) => {
    const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: guardians.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    move(to);
  };

  return (
    <div className="gs" data-level={key}>
      <div className="gs-stage">
        <Portrait key={key} level={key} sizes="(min-width: 1000px) 55vw, 100vw" alt={`${g.name}, rendered from the game's model`} />
      </div>
      <div className="gs-info" id="gs-panel" role="tabpanel" aria-labelledby={`gs-tab-${g.id}`} tabIndex={0}>
        <H>{g.name}</H>
        <p className="gs-title">
          {g.title}, Level {g.level}
        </p>
        <p className="gs-lore">{g.lore}</p>
        <dl className="gs-stats">
          <div>
            <dt>Health</dt>
            <dd className="gs-hp">
              <span className="hp" aria-hidden>
                <i style={{ "--v": Math.max(0.05, l.hp / TOP_HP) }} />
              </span>
              <b className="tabular-nums">{l.hp.toLocaleString("en-US")}</b>
            </dd>
          </div>
          <div>
            <dt>Carries</dt>
            <dd>{g.weapon}</dd>
          </div>
          <div>
            <dt>You wield</dt>
            <dd>{l.weapons}</dd>
          </div>
          <div>
            <dt>Arena</dt>
            <dd>{l.environment}</dd>
          </div>
        </dl>
        {g.tips.length > 0 && (
          <div className="gs-tips">
            <h4>How to beat it</h4>
            <ul>
              {g.tips.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <div className="gs-picks" role="tablist" aria-label="Guardians">
        {guardians.map((x, n) => (
          <button
            key={x.id}
            ref={(el) => (tabs.current[n] = el)}
            type="button"
            role="tab"
            id={`gs-tab-${x.id}`}
            aria-controls="gs-panel"
            aria-selected={n === i}
            tabIndex={n === i ? 0 : -1}
            data-level={keyOf(x.level)}
            className="gs-pick"
            onClick={() => setI(n)}
            onKeyDown={onKey}
          >
            <Portrait level={keyOf(x.level)} sizes="240px" />
            <span>{x.name.replace(/^The /, "")}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
