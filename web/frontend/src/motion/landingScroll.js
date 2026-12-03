import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

// Scroll-linked motion for the landing page. Everything here animates transform / opacity / clip-path only, and every tween
// targets an element the page's other animations leave alone (those own the hero copy, the word splits and the ".sf-reveal"
// blocks), so nothing fights. Call inside gsap.context(...) so the whole set reverts on unmount.
//
// Rule: everything here is scrubbed (its state is a function of the scroll position), so scrolling up replays it backwards and
// a fast jump lands on the right frame. No "play once" triggers: they left elements finished when the reader went back.

const scrub = (trigger, start = "top bottom", end = "bottom top", amount = 0.7) => ({ trigger, start, end, scrub: amount });

export function setupLandingScroll(root, { reduced = false } = {}) {
  if (!root || reduced) return;
  const $ = (sel) => root.querySelectorAll(sel);
  const one = (sel) => root.querySelector(sel);

  // --- Hero: the copy column drifts up slower than the page, the Quest stage floats and settles back as you leave.
  const hero = one(".sf-hero");
  if (hero) {
    const copy = one(".sf-hero-grid > div:first-child");
    if (copy) gsap.to(copy, { yPercent: -14, opacity: 0.15, ease: "none", scrollTrigger: scrub(hero, "top top", "bottom top") });
    const stage = one(".sf-hero-stage");
    if (stage) gsap.to(stage, { yPercent: -8, scale: 0.94, ease: "none", scrollTrigger: scrub(hero, "top top", "bottom top") });
  }

  // --- Flow strip: leans into the scroll direction (velocity), settles when you stop.
  const flow = one(".sf-flow");
  if (flow) {
    const skewTo = gsap.quickTo(flow, "skewX", { duration: 0.5, ease: "power3.out" });
    ScrollTrigger.create({
      trigger: flow,
      start: "top bottom",
      end: "bottom top",
      onUpdate: (self) => skewTo(gsap.utils.clamp(-7, 7, self.getVelocity() / -260)),
      onLeave: () => skewTo(0),
      onLeaveBack: () => skewTo(0),
    });
  }

  // --- Story chapters (02, 03, 06): two depth layers. The illustration travels faster than the copy, so it reads as nearer.
  $(".sf-story-chapter").forEach((sec) => {
    const stage = sec.querySelector(".sf-chapter-stage");
    const copy = sec.querySelector(".sf-story-copy");
    const vh = () => window.innerHeight;
    if (stage) gsap.fromTo(stage, { y: () => vh() * 0.09 }, { y: () => -vh() * 0.09, ease: "none", scrollTrigger: { ...scrub(sec), invalidateOnRefresh: true } });
    if (copy) gsap.fromTo(copy, { y: () => vh() * 0.03 }, { y: () => -vh() * 0.03, ease: "none", scrollTrigger: { ...scrub(sec), invalidateOnRefresh: true } });
  });

  // --- 03 impact, the one dark chapter: it opens out of a rounded panel to full bleed as it arrives, and the sparks stage
  // comes forward out of the dark. Scrubbed, so scrolling back folds it up again.
  const impact = one("#ch-impact");
  if (impact) {
    gsap.fromTo(
      impact,
      { clipPath: "inset(0% 6% 0% 6% round 2.5rem)" },
      { clipPath: "inset(0% 0% 0% 0% round 0rem)", ease: "power2.inOut", scrollTrigger: scrub(impact, "top bottom", "top 18%", 0.5) }
    );
    const stage = impact.querySelector(".sf-chapter-stage");
    if (stage) gsap.fromTo(stage, { scale: 0.86 }, { scale: 1, ease: "power2.out", scrollTrigger: scrub(impact, "top 90%", "top 15%", 0.5) });
  }

  // --- Harbor Tyrant chapter: the stage opens up from the middle, the copy slides in from the side, the stats arrive one by one.
  const chapter = one("#ch-monsters");
  if (chapter) {
    const stageWrap = chapter.querySelector(".sf-expert-stage-wrap");
    if (stageWrap) {
      gsap.fromTo(
        stageWrap,
        { clipPath: "inset(14% 10% 14% 10%)", scale: 0.94 },
        // Open state reaches past the box: the portrait and canvas are allowed to overflow it, and inset(0) would cut them.
        { clipPath: "inset(-40% -40% -40% -40%)", scale: 1, ease: "power2.out", scrollTrigger: scrub(chapter, "top 92%", "top 38%", 0.6) }
      );
    }
    const copy = chapter.querySelector(".sf-monster-copy");
    if (copy) {
      gsap.fromTo(copy, { x: 56 }, { x: 0, ease: "power2.out", scrollTrigger: scrub(chapter, "top 85%", "top 40%", 0.6) });
    }
    const grid = chapter.querySelector(".sf-monster-statgrid");
    const stats = chapter.querySelectorAll(".sf-monster-statgrid > div");
    if (grid && stats.length) {
      gsap.fromTo(
        stats,
        { y: 24, opacity: 0 },
        { y: 0, opacity: 1, stagger: 0.12, ease: "power2.out", scrollTrigger: scrub(grid, "top 96%", "top 66%", 0.5) }
      );
    }
  }

  // --- Arenas: the cards rise in, staggered across the row, as the grid arrives; each portrait drifts at its own speed.
  // Scrubbed with an end well above the fold, so a card on screen is always fully visible (a reversed "play" used to leave
  // portraits hidden).
  const arenaGrid = one(".sf-arena-grid");
  if (arenaGrid) {
    $(".sf-arena-card").forEach((card, i) => {
      gsap.fromTo(
        card,
        { y: 60 + i * 30, opacity: 0 },
        { y: 0, opacity: 1, ease: "power2.out", scrollTrigger: scrub(arenaGrid, `top ${100 - i * 3}%`, `top ${62 - i * 6}%`, 0.5) }
      );
    });
  }
  $(".sf-arena-card .sf-arena-circle").forEach((el, i) => {
    gsap.fromTo(
      el,
      { yPercent: i % 2 ? 7 : -7 },
      { yPercent: i % 2 ? -7 : 7, ease: "none", scrollTrigger: scrub(el.closest(".sf-arena-card") || el) }
    );
  });

  // --- Milestones title: rises into place and sharpens as it crosses the lower half of the screen.
  const milestonesTitle = one(".sf-milestones-title");
  if (milestonesTitle) {
    gsap.fromTo(
      milestonesTitle,
      { yPercent: 18, opacity: 0.25 },
      { yPercent: 0, opacity: 1, ease: "none", scrollTrigger: scrub(milestonesTitle, "top 96%", "top 62%", 0.5) }
    );
  }

  // --- Research: the big numbers on the pillar cards scale up as their card arrives (the card itself is a ".sf-reveal").
  $(".sf-research-card .sf-strike").forEach((el) => {
    gsap.fromTo(
      el,
      { scale: 0.4, display: "inline-block", transformOrigin: "left center" },
      { scale: 1, ease: "back.out(2)", scrollTrigger: { trigger: el, start: "top 92%", toggleActions: "play none none none" } }
    );
  });

  // The page grew or shrank once images and fonts settled: re-measure every trigger above.
  ScrollTrigger.refresh();
}
