import { Link } from "react-router-dom";
import Icon from "../ui/Icon.jsx";
import { Reveal, card } from "./shared.jsx";

const MORE = [
  { to: "/monsters", icon: "swords", title: "Levels & monsters", hint: "How each guardian fights, and how to beat it" },
  { to: "/story", icon: "book", title: "Story mode", hint: "Three chapters that stay on the headset" },
  { to: "/dashboard/lab", icon: "lab", title: "Thesis lab", hint: "The charts used in the research write-up" },
  { to: "/dashboard/guide", icon: "layers", title: "User guide", hint: "Damage tiers, calorie estimate, live arena" },
];

// Replaces long on-page Levels, Combat, Story, Thesis, HowTo60 blocks with four deep links (Atelier-style “go further”).
export default function LandingExplore() {
  return (
    <section aria-labelledby="explore-title" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
      <Reveal>
        <p className="t-kicker">Go deeper</p>
        <h2 id="explore-title" className="t-h2 mt-3 text-[var(--ink)]">
          Everything else lives in the app
        </h2>
        <p className="measure mt-3 text-base font-medium text-[var(--ink-secondary)]">
          The landing stays short. Levels, combat rules, story, exports and the thesis charts are one click away.
        </p>
      </Reveal>
      <ul className="mt-8 grid gap-3 sm:grid-cols-2">
        {MORE.map(({ to, icon, title, hint }, i) => (
          <Reveal key={to} index={i} delay={60}>
            <Link
              to={to}
              data-cursor-text="Open"
              aria-label={`${title}: ${hint}`}
              className={`lift-card press ${card} flex items-center justify-between gap-4 px-5 py-4 hover:border-[var(--border-strong)]`}
            >
              <span className="flex items-start gap-3">
                <Icon name={icon} className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" />
                <span>
                  <span className="block text-sm font-extrabold text-[var(--ink)]">{title}</span>
                  <span className="mt-0.5 block text-xs font-medium text-[var(--muted)]">{hint}</span>
                </span>
              </span>
              <Icon name="arrowRight" className="h-4 w-4 shrink-0 text-[var(--muted)]" />
            </Link>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}
