import { useRef, useState } from "react";
import { useScroll } from "../../hooks/motion.js";
import { LEVELS } from "../../lib/game.js";
import { getLenis } from "../../motion/smoothScroll.js";
import { ARMORY_LEN, actsAt, stationAt, stationScroll } from "../../motion/worldState.js";
import WeaponArt from "./WeaponArt.jsx";

const RACK = [
  { id: "hammers", art: ["hammer"], level: 1, name: "Dual hammers", where: `Level 1, ${LEVELS.Easy.environment}`, text: "One in each fist against the Gatekeeper. Heavy, simple and honest: learn what a full swing feels like." },
  { id: "swords", art: ["sword"], level: 2, name: "Dual swords", where: `Level 2, ${LEVELS.Medium.environment}`, text: "The Crimson Warden watches the angle you repeat and guards it. Two blades let you keep changing it." },
  { id: "dock", art: ["mace", "flail", "katana"], level: 3, name: "Take your pick", where: "Level 3, Old Sea Port", text: "Mace, war flail or katana, lying on the dock. Grab one before the Harbor Tyrant rises." },
  { id: "headset", art: ["headset"], level: null, name: "Meta Quest 2", where: "What you actually hold", text: "A headset and two controllers. Everything above is one pair of hands moving, measured at the moment of contact." },
];

/** The rack: the camera stops at each weapon while the words change. Without the 3D stage it is a plain, readable list. */
export default function Armory({ pinned }) {
  const root = useRef(null);
  const [i, setI] = useState(0);
  useScroll((y) => {
    if (!pinned) return;
    const n = Math.round(stationAt(actsAt(y / Math.max(1, window.innerHeight)).armory));
    setI((c) => (c === n ? c : n));
  });

  if (!pinned) {
    return (
      <section className="rack-list section" id="armory" aria-labelledby="armory-title">
        <div className="wrap">
          <h2 id="armory-title" className="h-section">
            Pick up something heavy
          </h2>
          <ul>
            {RACK.map((r) => (
              <li key={r.id} data-level={r.level}>
                <div className="rack-art" aria-hidden>
                  {r.art.map((a) => (
                    <WeaponArt key={a} kind={a} />
                  ))}
                </div>
                <h3>{r.name}</h3>
                <p className="rack-where">{r.where}</p>
                <p>{r.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    );
  }

  const go = (n) => {
    const top = root.current.offsetTop + root.current.offsetParent.offsetTop + stationScroll(n) * ARMORY_LEN * window.innerHeight;
    const l = getLenis();
    if (l) l.scrollTo(top, { duration: 1.1 });
    else window.scrollTo({ top });
  };
  const r = RACK[i];
  return (
    <section ref={root} className="rack" id="armory" aria-labelledby="armory-title" style={{ "--len": ARMORY_LEN }}>
      <div className="rack-pin">
        <h2 id="armory-title" className="sr-only">
          The weapons
        </h2>
        <div className="rack-copy" key={r.id} aria-live="polite">
          <h3 className="h-section">{r.name}</h3>
          <p className={`rack-where ${r.level ? `lv-${r.level}` : ""}`}>{r.where}</p>
          <p className="rack-text">{r.text}</p>
        </div>
        <div className="rack-nav">
          <ul>
            {RACK.map((x, n) => (
              <li key={x.id}>
                <button type="button" onClick={() => go(n)} aria-current={n === i ? "true" : undefined}>
                  {x.id === "dock" ? "Dock weapons" : x.name}
                </button>
              </li>
            ))}
          </ul>
          <p>The headset is the real Quest 2 model. The weapons are illustrations of what the game hands you.</p>
        </div>
      </div>
    </section>
  );
}
