import { Link } from "react-router-dom";
import { LEVEL_KEYS } from "../../lib/game.js";
import GuardianTile from "./GuardianTile.jsx";

/** The three guardians with this dashboard's record against each. */
export default function BossThumbRow({ levels = [] }) {
  const byKey = Object.fromEntries(levels.map((l) => [l.level, l]));
  return (
    <section aria-label="Guardians by level" className="gt-row">
      {LEVEL_KEYS.map((key) => {
        const s = byKey[key];
        return (
          <GuardianTile key={key} levelKey={key}>
            <p className="gt-stat">
              {s?.sessions ? (
                <>
                  <b className="tabular-nums">{s.winRateKnown ? `${Math.round(s.winRate)}%` : "–"}</b> of {s.sessions} battles won
                </>
              ) : (
                "No battles yet"
              )}
            </p>
            <Link to={`/monsters#${key}`}>See the guardian</Link>
          </GuardianTile>
        );
      })}
    </section>
  );
}
