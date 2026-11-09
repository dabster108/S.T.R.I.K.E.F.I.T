import { Link } from "react-router-dom";
import { LEVELS } from "../../lib/game.js";
import { MONSTER_LABEL } from "../../lib/monsters.js";
import { levelFor } from "../../lib/story.js";
import MonsterPortrait from "../ui/MonsterPortrait.jsx";
import Icon from "../ui/Icon.jsx";
import { Reveal, SectionHead } from "./shared.jsx";

const INTRO_BY_KEY = {
  Easy: levelFor(1)?.intro || "",
  Medium: levelFor(2)?.intro || "",
  Hard: levelFor(3)?.intro || "",
};

function MonsterRow({ l, side = "left", delay = 0, index }) {
  const from = side === "left" ? "left" : "right";
  const portraitOrder = side === "left" ? "lg:order-1" : "lg:order-2";
  const contentOrder = side === "left" ? "lg:order-2" : "lg:order-1";
  return (
    <Reveal from={from} delay={delay} className="reveal-slow">
      <article className="grid items-center gap-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-5 py-6 shadow-[var(--shadow-card)] transition-shadow hover:shadow-[var(--shadow-lift)] sm:px-6 lg:grid-cols-12 lg:gap-8 lg:px-8 lg:py-7">
        <div className={`mx-auto ${portraitOrder} lg:col-span-4`}>
          <MonsterPortrait level={l.key} size="md" />
        </div>
        <div className={`${contentOrder} text-center lg:col-span-8 lg:text-left`}>
          <p className="t-kicker text-[var(--accent-strong)]">
            <span className="mr-2 text-[var(--muted)]">{String(index).padStart(2, "0")}</span>
            {MONSTER_LABEL[l.key]}
          </p>
          <h3 className="mt-2 text-2xl font-extrabold tracking-tight text-[var(--ink)]">
            {l.monster}
            <span className="ml-2 text-base font-bold text-[var(--muted)]">{l.name}</span>
          </h3>
          <p className="mt-2 text-sm font-semibold text-[var(--muted)]">{l.weapons}</p>
          <p className="mt-3 text-sm font-medium leading-relaxed text-[var(--ink-secondary)]">{INTRO_BY_KEY[l.key]}</p>
          <Link
            to={`/monsters#${l.key}`}
            data-cursor-text="Read"
            className="press mt-4 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-bold text-[var(--accent-strong)] ring-1 ring-inset ring-[var(--accent-ring)] transition-transform hover:translate-x-0.5"
          >
            Battle profile <Icon name="arrowRight" className="h-3.5 w-3.5" strokeWidth={2.6} />
          </Link>
        </div>
      </article>
    </Reveal>
  );
}

// Landing monsters as a compact, description-led battle section.
export default function Monsters() {
  const { Easy, Medium, Hard } = LEVELS;
  return (
    <section id="monsters" aria-labelledby="monsters-title" className="mx-auto max-w-6xl border-y border-[var(--border)] bg-[var(--surface)]/60 px-4 py-16 sm:px-6 lg:py-20">
      <SectionHead id="monsters-title" index="03" eyebrow="Know your enemy" title="Three guardians, three different fights" from="left" layout="split" className="reveal-slow">
        These are the Unity models from the headset. Each guardian has its own chapter line, weapon, and way of fighting.
      </SectionHead>
      <ol className="mt-10 space-y-4 lg:space-y-5">
        <li><MonsterRow l={Easy} side="left" delay={60} index={1} /></li>
        <li><MonsterRow l={Medium} side="right" delay={120} index={2} /></li>
        <li><MonsterRow l={Hard} side="left" delay={180} index={3} /></li>
      </ol>
      <Reveal delay={260} className="mt-8 text-center">
        <Link to="/monsters" data-cursor-text="Open" className="press inline-flex items-center gap-1.5 text-sm font-bold text-[var(--accent-strong)] hover:underline">
          See all three in full <Icon name="arrowRight" className="h-4 w-4" strokeWidth={2.6} />
        </Link>
      </Reveal>
    </section>
  );
}
