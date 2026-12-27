import { Link } from "react-router-dom";
import { useCountUp, useInView } from "../../hooks/motion.js";
import { usePublicStats, useLiveStatus } from "./shared.jsx";

function Figure({ value, label, seen, lead = false }) {
  const n = useCountUp(value, seen, 1500);
  return (
    <div className={lead ? "board-lead" : ""}>
      <dd className="tabular-nums">{Math.round(n).toLocaleString("en-US")}</dd>
      <dt>{label}</dt>
    </div>
  );
}

// What happens between the swing and the screen. The order is the point, so this is a sequence.
const PATH = [
  ["Swing", "The controller's speed is read at the moment of contact."],
  ["Score", "Speed becomes damage, a tier and XP inside the game."],
  ["Send", "SessionReporter posts the hit to the server."],
  ["Show", "The Live Arena moves the health bars as it happens."],
];

/** The real totals from the server (/api/public-stats). While it is quiet or waking up, the path is shown without numbers. */
export default function Scoreboard() {
  const { state, stats } = usePublicStats();
  const live = useLiveStatus();
  const [ref, seen] = useInView({ rootMargin: "0px 0px -20% 0px" });
  const on = live?.state === "live";
  return (
    <section className="section board" id="live" aria-labelledby="board-title">
      <div className="wrap">
        <h2 id="board-title" className="h-section">
          Every hit lands live
        </h2>
        <div ref={ref} className="board-figs">
          {state === "ok" ? (
            <dl>
              <Figure lead value={stats.totalSwings} label="swings recorded" seen={seen} />
              <Figure value={stats.totalSessions} label="fights" seen={seen} />
              <Figure value={stats.totalPlayers} label="players" seen={seen} />
            </dl>
          ) : (
            <p className="board-wait">{state === "loading" ? "Asking the server for the totals." : "The totals appear here once the server answers. It sleeps when nobody is playing."}</p>
          )}
        </div>
        <ol className={`path ${seen ? "is-seen" : ""}`}>
          {PATH.map(([t, d], i) => (
            <li key={t} style={{ "--i": i }}>
              <h3>{t}</h3>
              <p>{d}</p>
            </li>
          ))}
        </ol>
        <div className="cta-row">
          <Link to="/dashboard/live" className="strike-btn">
            {on ? "Watch the fight that is on" : "Open the Live Arena"}
          </Link>
          <Link to="/dashboard/leaderboard" className="line-btn">
            See the leaderboard
          </Link>
        </div>
      </div>
    </section>
  );
}
