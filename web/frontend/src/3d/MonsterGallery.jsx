import { Link } from "react-router-dom";
import { LEVELS } from "../lib/game.js";
import { MONSTER_IMAGES } from "../lib/monsters.js";
import { guardianForKey } from "../lib/story.js";

const ORDER = ["Easy", "Medium", "Hard"];
const CHIP = {
  Easy: { bg: "#151613", fg: "#c8e6c9", label: "LEVEL 1 · EASY" },
  Medium: { bg: "transparent", fg: "#121210", label: "LEVEL 2 · MEDIUM", ring: true },
  Hard: { bg: "#121210", fg: "#ECE9DF", label: "LEVEL 3 · HARD" },
};

/** Unity-rendered portraits from public/monsters — not FBX capsules. */
export default function MonsterGallery() {
  return (
    <div className="grid h-full content-center gap-3 bg-[var(--paper-2)] p-3 sm:grid-cols-3 sm:gap-4 sm:p-5">
      {ORDER.map((key) => {
        const level = LEVELS[key];
        const g = guardianForKey(key) || {};
        const img = MONSTER_IMAGES[key];
        const chip = CHIP[key];
        return (
          <Link
            key={key}
            to={`/monsters#${key}`}
            data-cursor-text="OPEN"
            className="group flex flex-col overflow-hidden rounded-[var(--radius-l)] border border-[var(--border)] bg-[var(--paper)] shadow-[inset_0_1px_0_rgba(255,255,255,.4)] transition hover:border-[var(--strike)]"
          >
            <div className="relative aspect-[4/5] overflow-hidden bg-[var(--night)]">
              {img ? (
                <picture>
                  <source type="image/avif" srcSet={`${img.avif[480]} 480w, ${img.avif[960]} 960w`} sizes="280px" />
                  <source type="image/webp" srcSet={`${img.webp[480]} 480w, ${img.webp[960]} 960w`} sizes="280px" />
                  <img
                    src={img.webp[960]}
                    alt={g.name || level?.monster || key}
                    width={img.width}
                    height={img.height}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-[1.03]"
                    draggable={false}
                  />
                </picture>
              ) : null}
            </div>
            <div className="flex flex-1 flex-col gap-1.5 p-3">
              <span
                className="sf-mono self-start rounded-[var(--radius-s)] px-2 py-0.5 text-[9px]"
                style={{
                  background: chip.bg,
                  color: chip.fg,
                  boxShadow: chip.ring ? "inset 0 0 0 1px #121210" : "none",
                }}
              >
                {chip.label}
              </span>
              <p className="text-sm font-bold tracking-tight text-[var(--ink)] group-hover:text-[var(--strike)]">
                {g.name || level?.monster || key}
              </p>
              <p className="line-clamp-2 text-xs text-[var(--ink-2)]">
                {g.title || g.lore || level?.monster || "Guardian from the Unity build."}
              </p>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
