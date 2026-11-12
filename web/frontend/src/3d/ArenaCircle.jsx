import { MONSTER_IMAGES } from "../lib/monsters.js";

/**
 * Landing arena circle — Unity portrait only (instant).
 * Heavy FBX stays on the expert / hero stages; these three circles must paint on first open.
 */
export default function ArenaCircle({ level = "Easy", className = "" }) {
  const img = MONSTER_IMAGES[level] || MONSTER_IMAGES.Easy;

  return (
    <div className={`sf-arena-circle sf-arena-circle--portrait ${className}`}>
      <picture className="sf-arena-portrait is-live">
        <source type="image/avif" srcSet={`${img.avif[480]} 480w, ${img.avif[960]} 960w`} sizes="240px" />
        <source type="image/webp" srcSet={`${img.webp[480]} 480w, ${img.webp[960]} 960w`} sizes="240px" />
        <img
          src={img.webp[480]}
          alt=""
          width={img.width}
          height={img.height}
          decoding="async"
          loading="lazy"
          fetchPriority={level === "Easy" ? "high" : "low"}
          draggable={false}
        />
      </picture>
    </div>
  );
}
