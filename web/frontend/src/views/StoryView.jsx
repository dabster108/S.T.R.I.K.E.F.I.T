// StoryView — /dashboard/story, and the public /story (standalone, inside the landing nav and footer).
// The game lore: the three atmospheric slides from content/story.json, then the three guardians
// (components/story/Guardians.jsx: cards that work as tabs, one detail view with lore, weapon, arena and tips), then how a story run
// works in the headset (components/story/StoryRun.jsx).
// Read-only; no backend calls. The source of truth is content/story.json (sync-story.js).

import story from "../lib/story.js";
import { PageHeader } from "../components/ui/Card.jsx";
import Guardians from "../components/story/Guardians.jsx";
import StoryRun from "../components/story/StoryRun.jsx";
import Reveal from "../motion/Reveal.jsx";

const DESCRIPTION = "The story the headset shows before the first battle. Three slides, then three guardians.";

export default function StoryView({ standalone = false }) {
  const slides = story.slides ?? [];

  return (
    <div className={standalone ? "wrap story story--public" : "story"}>
      {standalone ? (
        <header className="pub-head">
          <h1 className="h-page">The legend</h1>
          <p>{DESCRIPTION}</p>
        </header>
      ) : (
        <PageHeader title="The legend" description={DESCRIPTION} />
      )}

      {/* the three slides, set the way the headset shows them: one line at a time, large */}
      <section aria-label={`The ${slides.length} story slides, ${story.slideSeconds ?? 7} seconds each in the headset`} className="story-slides">
        {slides.length === 0 ? <p className="t-body">No slides in story.json.</p> : slides.map((s) => <Reveal key={s.id}><p>{s.text}</p></Reveal>)}
      </section>

      <Guardians />

      <StoryRun />

      {/* developer-facing: not on the public page */}
      {!standalone && (
        <p className="mt-12 text-sm text-[var(--ink-3)]">
          Source of truth: <code className="bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-xs">content/story.json</code>. Run{" "}
          <code className="bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-xs">node content/sync-story.js</code> to push changes to the headset and this page at once.
        </p>
      )}
    </div>
  );
}
