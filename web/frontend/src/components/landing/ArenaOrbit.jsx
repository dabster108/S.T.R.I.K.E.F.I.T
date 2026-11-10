/**
 * Orbiting loadout per arena — hammers (L1), swords (L2), twin axes (L3).
 * Pure SVG + CSS so it always shows. Optional `overlay` wraps a portrait.
 */

function Hammer({ className }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden>
      <rect x="28" y="22" width="8" height="34" rx="2" fill="currentColor" opacity="0.9" />
      <rect x="14" y="10" width="36" height="16" rx="3" fill="currentColor" />
      <rect x="18" y="14" width="28" height="8" rx="1.5" fill="#fff" opacity="0.25" />
    </svg>
  );
}

function Sword({ className }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden>
      <path d="M32 6 L36 34 L32 58 L28 34 Z" fill="currentColor" />
      <rect x="22" y="30" width="20" height="5" rx="1" fill="currentColor" />
      <rect x="29" y="35" width="6" height="14" rx="1.5" fill="currentColor" opacity="0.85" />
      <circle cx="32" cy="52" r="3.5" fill="#ff3b1d" />
      <path d="M30 8 L34 8 L33 20 L31 20 Z" fill="#fff" opacity="0.35" />
    </svg>
  );
}

function TwinAxe({ className }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden>
      <rect x="29" y="16" width="6" height="40" rx="2" fill="currentColor" />
      <path d="M8 18 C18 10, 28 14, 32 22 C28 30, 18 34, 8 26 Z" fill="currentColor" />
      <path d="M56 18 C46 10, 36 14, 32 22 C36 30, 46 34, 56 26 Z" fill="currentColor" />
      <path d="M12 20 C18 16, 26 18, 30 22 C26 26, 18 28, 12 24 Z" fill="#fff" opacity="0.2" />
      <path d="M52 20 C46 16, 38 18, 34 22 C38 26, 46 28, 52 24 Z" fill="#fff" opacity="0.2" />
    </svg>
  );
}

/** Loadout the player swings in each arena (matches Unity levels). */
export const ARENA_KITS = {
  Easy: { label: "Dual hammers", Weapon: Hammer, count: 2, accent: "#2e6b3f" },
  Medium: { label: "Dual swords", Weapon: Sword, count: 2, accent: "#5b3d9a" },
  Hard: { label: "Twin axes", Weapon: TwinAxe, count: 2, accent: "#ff3b1d" },
};

export default function ArenaOrbit({ level = "Easy", className = "", children = null }) {
  const kit = ARENA_KITS[level] || ARENA_KITS.Easy;
  const { Weapon, count, accent, label } = kit;
  const items = Array.from({ length: count }, (_, i) => i);

  return (
    <div
      className={`sf-orbit ${children ? "sf-orbit--with-model" : ""} ${className}`}
      style={{ "--orbit-accent": accent }}
      role="img"
      aria-label={`${label} circling`}
    >
      <div className="sf-orbit-ring" aria-hidden />
      {children ? (
        <div className="sf-orbit-model">{children}</div>
      ) : (
        <div className="sf-orbit-core" aria-hidden>
          <span className="sf-orbit-core-mark">SF</span>
        </div>
      )}
      <div className="sf-orbit-spin" aria-hidden>
        {items.map((i) => {
          const deg = (360 / count) * i;
          return (
            <div key={i} className="sf-orbit-slot" style={{ "--slot-deg": `${deg}deg` }}>
              <Weapon className="sf-orbit-weapon" />
            </div>
          );
        })}
      </div>
      <p className="sf-orbit-caption">{label}</p>
    </div>
  );
}
