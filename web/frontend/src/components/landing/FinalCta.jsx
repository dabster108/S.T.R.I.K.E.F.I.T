import { Link } from "react-router-dom";
import { isDemo, setDemo } from "../../demo/mode.js";
import Icon from "../ui/Icon.jsx";
import StrikeMark from "../chrome/StrikeMark.jsx";
import { PUBLIC_LINKS } from "./LandingNav.jsx";
import { GITHUB, Reveal } from "./shared.jsx";

/** The one drenched red field: the last thing before the footer on public pages. */
export function FinalCta({ title = "Your turn.", children }) {
  return (
    <section aria-labelledby="cta-title" className="cta-red">
      <Reveal className="cta-red-in">
        <h2 id="cta-title">{title}</h2>
        <div className="cta-red-side">
          <p>{children || "Put the headset on and every hit lands on the dashboard as it happens. No headset nearby? Practise the swing with a phone or a mouse."}</p>
          <div className="cta-row">
            <Link to="/dashboard" className="strike-btn strike-btn--dark">
              <span>Open the dashboard</span>
            </Link>
            <Link to="/practice" className="line-btn">
              <span>Practise a swing</span>
            </Link>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

const DATA_LINKS = [
  ["/dashboard", "Overview"],
  ["/dashboard/live", "Live Arena"],
  ["/dashboard/leaderboard", "Leaderboard"],
  ["/dashboard/analytics", "Analytics"],
  ["/dashboard/lab", "Thesis Lab"],
  ["/watch", "Watch the headset"],
];
const STUDY_LINKS = [
  ["/about/method", "Method"],
  ["/study", "Join the study"],
  ["/feedback", "Give feedback"],
];

export function Footer() {
  return (
    <footer className="foot">
      <div className="foot-top">
        <div className="foot-brand">
          <StrikeMark size="footer" />
          <p>A VR fitness research prototype at Softwarica College, Kathmandu. Every number on this site comes from sessions recorded by the game.</p>
        </div>
        <nav aria-label="Explore">
          <h2>Explore</h2>
          <ul>
            {PUBLIC_LINKS.filter((l) => l.to !== "/about/method").map(({ to, label }) => (
              <li key={to}>
                <Link to={to}>{label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Data">
          <h2>Data</h2>
          <ul>
            {DATA_LINKS.map(([to, label]) => (
              <li key={to}>
                <Link to={to}>{label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Research">
          <h2>Research</h2>
          <ul>
            {STUDY_LINKS.map(([to, label]) => (
              <li key={to}>
                <Link to={to}>{label}</Link>
              </li>
            ))}
            <li>
              <a href={GITHUB} target="_blank" rel="noreferrer">
                <Icon name="github" className="h-4 w-4" /> GitHub
              </a>
            </li>
            <li>
              <button type="button" onClick={() => setDemo(!isDemo())} title="Runs the whole site on scripted data: no server or internet needed">
                {isDemo() ? "Exit demo mode" : "Demo mode"}
              </button>
            </li>
          </ul>
        </nav>
      </div>
      <div className="foot-base">
        <p>
          Models and sounds by Gridness Studios, Adobe Mixamo and others, listed in{" "}
          <a href={`${GITHUB}/blob/main/docs/CREDITS.md`} target="_blank" rel="noreferrer">
            CREDITS.md
          </a>
          .
        </p>
        <p>Meta Quest 2, Unity, Node, Postgres</p>
      </div>
    </footer>
  );
}
