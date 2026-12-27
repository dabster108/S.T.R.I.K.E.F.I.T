import { Link } from "react-router-dom";
import { Reveal, THESIS } from "./shared.jsx";

const SCOPE =
  "Applying Immersive Virtual Reality and Gamification Techniques to Deliver Interactive, Movement-Based Gameplay Experiences to Promote Physical Activity and Long-Term Fitness Engagement Among Young Adults Aged 18-24";

const PILLARS = [
  ["Effort as damage", "Controller velocity at impact, not gesture detection."],
  ["Live telemetry", "Every hit streams to the public dashboard in real time."],
  ["Thesis surface", "Analytics, compare, lab and CSV export for the write-up."],
];
const RULES = [
  ["Measure effort", "Swing speed at impact, not gestures."],
  ["Show it live", "Every hit streams to a public arena."],
  ["Let heat mean effort", "On this site colour warms up only where force lands."],
  ["Respect the body", "Clear space. Stop if dizzy. No medical claims."],
];
const TEAM = [
  ["Dikshanta Chapagain", "Product, web, and the Unity telemetry bridge"],
  ["Softwarica College", "Host, BSc (Hons) Computing with Artificial Intelligence"],
  ["SessionReporter", "Unity to API: hits, HP, scores, live stream"],
  ["STRIKEFIT web", "Landing, Live Arena, thesis charts, export"],
];
const TECH = [
  ["Unity", "game engine"],
  ["Meta XR SDK", "hand and controller tracking"],
  ["Meta Quest 2", "headset"],
  ["Node", "API and live stream"],
  ["Postgres", "every session and hit"],
  ["Render", "API hosting"],
  ["Vercel", "this site"],
];

/** The one light section: the project behind the game, on titanium. */
export default function Research() {
  return (
    <section className="on-plate section research" id="softwarica" aria-labelledby="research-title">
      <div className="wrap">
        <Reveal className="research-top">
          <h2 id="research-title" className="h-section">
            A thesis you can hit
          </h2>
          <div>
            <p className="research-title">{THESIS}</p>
            <p>{SCOPE}.</p>
          </div>
        </Reveal>

        <div className="research-mid">
          <Reveal className="research-pillars">
            <h3>What it studies</h3>
            <dl>
              {PILLARS.map(([t, d]) => (
                <div key={t}>
                  <dt>{t}</dt>
                  <dd>{d}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
          <Reveal className="research-rules" index={1}>
            <h3>What it holds itself to</h3>
            <ul>
              {RULES.map(([t, d]) => (
                <li key={t}>
                  <strong>{t}.</strong> {d}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>

        <Reveal className="research-build">
          <h3>Built with</h3>
          <ul>
            {TECH.map(([n, r]) => (
              <li key={n}>
                <strong>{n}</strong>
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </Reveal>

        <Reveal className="research-team">
          <h3>Who and what is behind it</h3>
          <dl>
            {TEAM.map(([who, what]) => (
              <div key={who}>
                <dt>{who}</dt>
                <dd>{what}</dd>
              </div>
            ))}
          </dl>
        </Reveal>

        <div className="cta-row">
          <Link to="/about/method" className="strike-btn">
            Read the method
          </Link>
          <Link to="/dashboard/lab" className="line-btn">
            Thesis Lab
          </Link>
          <Link to="/study" className="line-btn">
            Join the study
          </Link>
        </div>
      </div>
    </section>
  );
}
