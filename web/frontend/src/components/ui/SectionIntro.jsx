import { useState } from "react";
import SectionArt, { ART_SECTIONS } from "./SectionArt.jsx";
import Icon from "./Icon.jsx";

// A compact illustrated strip at the top of every dashboard page: what the page is for, in one line.
// Dismissing it hides it for the rest of the browser session (sessionStorage), not forever.
export const INTRO = {
  "": ["Overview", "Every battle from the Quest in one place: scores, damage, win rate and trends for the range you pick."],
  live: ["Live Arena", "Fights appear as they happen: player, boss HP and swing speed update in real time."],
  broadcast: ["Broadcast", "A big-screen view of a live fight, made for a second display or a projector."],
  players: ["Players", "Everyone who has played, with their best scores and how they are improving."],
  player: ["Player", "One player's history: records, rank and every fight in one place."],
  sessions: ["Sessions", "Every recorded battle. Open one to see the hits and the full breakdown."],
  session: ["Session", "A single battle, hit by hit: damage, swing speed and how the fight unfolded."],
  leaderboard: ["Leaderboard", "Top scores across the arenas, updated as soon as a fight ends."],
  compare: ["Compare", "Put players or arenas side by side to see who swings harder and lasts longer."],
  analytics: ["Analytics", "Trends over time: score, damage and swing speed across arenas and tiers."],
  lab: ["Thesis Lab", "The research workspace: study results, charts and the method behind them."],
  engagement: ["Engagement", "Streaks, goals and milestones that give people a reason to come back."],
  export: ["Export", "Download sessions and hits as files for your write-up."],
  story: ["Story", "A chapter-by-chapter recap of the fights."],
  guide: ["User guide", "How to use the dashboard, the Quest app and the keyboard shortcuts."],
  connection: ["Connection", "Check that the server, the database and the headset are talking to each other."],
};

const key = (section) => `strikefit.intro.${section || "overview"}`;
const wasDismissed = (section) => {
  try {
    return sessionStorage.getItem(key(section)) === "1";
  } catch {
    return false;
  }
};

export function hasIntro(section) {
  return ART_SECTIONS.includes(section) && Boolean(INTRO[section]);
}

export default function SectionIntro({ section }) {
  const [hidden, setHidden] = useState(() => wasDismissed(section));
  if (!hasIntro(section) || hidden) return null;
  const [title, line] = INTRO[section];
  const dismiss = () => {
    setHidden(true);
    try {
      sessionStorage.setItem(key(section), "1");
    } catch {
      /* private mode: it just comes back next page load */
    }
  };
  return (
    <aside className="sf-intro" aria-label={`About ${title}`}>
      <SectionArt section={section} className="sf-intro-art" />
      <div className="sf-intro-copy">
        <p className="sf-mono sf-intro-eyebrow">ABOUT THIS PAGE</p>
        <p className="sf-intro-line">{line}</p>
      </div>
      <button type="button" onClick={dismiss} className="sf-intro-close press" aria-label={`Hide the ${title} intro`}>
        <Icon name="x" className="h-3.5 w-3.5" />
      </button>
    </aside>
  );
}
