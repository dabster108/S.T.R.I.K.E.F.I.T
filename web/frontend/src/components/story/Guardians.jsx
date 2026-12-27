import { Link } from "react-router-dom";
import { Reveal } from "../landing/shared.jsx";
import GuardianSelect from "./GuardianSelect.jsx";

/** "Meet the guardians" on /story: the same picker as the front page, then the two ways on. */
export default function Guardians() {
  return (
    <section id="guardians" aria-labelledby="guardians-title" className="story-guardians">
      <Reveal className="section-head section-head--split">
        <h2 id="guardians-title">Three guardians remain</h2>
        <p>Pick one to read about it. The same text is on the Guardians screen in the headset.</p>
      </Reveal>
      <GuardianSelect />
      <div className="cta-row">
        <Link to="/dashboard" className="strike-btn">
          Open the dashboard
        </Link>
        <Link to="/monsters" className="line-btn">
          Study all three
        </Link>
      </div>
      <p className="story-note">The game is played in VR on a Meta Quest 2; your fights then appear on the dashboard.</p>
    </section>
  );
}
