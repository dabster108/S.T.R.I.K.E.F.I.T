import story, { interludes, slides } from "../../lib/story.js";

// "How a story run works": what the VR build does today (Story Mode in the headset's main menu), step by step. Written from what was
// built and tested, not from the plan: chapters cleared are kept per player name on the headset, the chapter card comes before
// the name picker, a defeat saves nothing, free play (Start Game) is separate. Counts come from the shared story file.
const STEPS = [
  ["Open Story Mode", "In the main menu, choose Story Mode. New Story starts at Chapter 1 (it asks first if you already have progress); Continue picks up at the next chapter you have not cleared; Watch intro replays the story slides."],
  ["The intro", `${slides.length} short slides, ${story.slideSeconds ?? 7} seconds each. Skip is on the laser for every slide, and the trigger shows the next one. A new story plays the intro once, then loads Chapter 1.`],
  ["The chapter card", "Before each fight a card shows the guardian: portrait, name, weapon, a line about the arena and a few lines of lore. Press Begin (or pull the trigger away from the buttons). The usual name picker, daily goal and Start follow."],
  ["The fight", "The same fight as in free play, with the same rules. The pause menu (B) works in the fight; it stays closed while a card, an interlude or a slide is up."],
  ["After a victory", "The chapter is saved for that player name. The end panel offers Continue story: a short interlude (with Skip), then the next chapter loads. After Chapter 3 the " + (interludes.ending.length || "closing") + " ending slides play, then a Story complete panel with your chapters cleared (3 / 3) and this fight's score, damage, hits, full swings and fastest swing."],
  ["After a defeat", "A defeat saves nothing: the panel shows a line of rest and offers Retry (the same chapter) or Story menu."],
  ["Free play", "Start Game in the main menu is unchanged: pick any level, no cards, no interludes, and it never changes your story progress."],
];

export default function StoryRun() {
  return (
    <section aria-labelledby="story-run-title" className="story-run">
      <div>
        <h2 id="story-run-title">How a story run works</h2>
        <p>Story Mode in the Meta Quest 2 build: three chapters, one guardian each. Progress is stored on the headset, per player name; it is not sent to the dashboard.</p>
      </div>
      <ol>
        {STEPS.map(([title, text], n) => (
          <li key={title}>
            <span aria-hidden>{n + 1}</span>
            <div>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
