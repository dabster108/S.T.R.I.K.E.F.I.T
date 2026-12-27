import { LEVELS } from "../../lib/game.js";
import { MONSTER_IMAGES } from "../../lib/monsters.js";
import { guardianForKey } from "../../lib/story.js";

/** One guardian, standing in its own light: portrait, name and whatever the page wants to say about it. */
export default function GuardianTile({ levelKey, as: Tag = "article", children }) {
  const l = LEVELS[levelKey];
  const img = MONSTER_IMAGES[levelKey];
  const name = (guardianForKey(levelKey)?.name || l.monster).replace(/^The\s+/i, "");
  return (
    <Tag className="gt" data-level={levelKey}>
      <picture aria-hidden>
        <source type="image/avif" srcSet={`${img.avif[480]} 480w, ${img.avif[960]} 960w`} sizes="(min-width: 900px) 26vw, 90vw" />
        <img src={img.webp[480]} width={img.width} height={img.height} alt="" loading="lazy" decoding="async" draggable={false} />
      </picture>
      <div className="gt-copy">
        <h3>{name}</h3>
        <p>Level {l.number}</p>
        {children}
      </div>
    </Tag>
  );
}
