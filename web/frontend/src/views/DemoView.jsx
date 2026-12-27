import { Link } from "react-router-dom";
import FightFilm from "../components/landing/FightFilm.jsx";
import PublicPage from "../components/landing/PublicPage.jsx";
import timeline from "../content/level2DemoTimeline.json";

const HITS = timeline.markers.filter((m) => m.type === "hit" || m.type === "guardedHit");

/** The gameplay clip at `/demo`: the film first and big, then what to look for in it. */
export default function DemoView() {
  return (
    <PublicPage title="Demo" className="pub-demo">
      <h1 className="sr-only">Gameplay demo: a Level 2 fight</h1>
      <FightFilm className="film--lead" />
      <section className="demo-notes" aria-labelledby="notes-title">
        <h2 id="notes-title" className="h-section">
          What to look for
        </h2>
        <dl>
          <div>
            <dt>The wind-up</dt>
            <dd>Every attack shows itself first. The Warden raises for a slam at three seconds, and the sidestep comes just after.</dd>
          </div>
          <div>
            <dt>The numbers</dt>
            <dd>
              The clip lands {HITS.length} hits. The two full-power swings do 28.5 and 28.2 damage; the medium one before them does 18.9.
            </dd>
          </div>
          <div>
            <dt>The guard</dt>
            <dd>With the guard up, a good swing does only 7.2. A raised guard takes 70% off, so it pays to wait it out.</dd>
          </div>
        </dl>
        <div className="cta-row">
          <Link to="/practice" className="strike-btn">
            Try the swing yourself
          </Link>
          <Link to="/monsters" className="line-btn">
            Meet all three guardians
          </Link>
        </div>
      </section>
    </PublicPage>
  );
}
