import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { splitWords } from "./splitText.js";

gsap.registerPlugin(ScrollTrigger);

// Scroll motion for the landing page below the 3D stage (the stage reads the scroll itself, see 3d/World.jsx). Transform, opacity
// and clip-path only. Everything is either scrubbed (its state is a function of the scroll position, so scrolling back replays
// it) or a one-time entrance. Call inside gsap.context(...) so the whole set reverts on unmount.
export function setupLandingScroll({ reduced = false } = {}) {
  if (reduced) return;

  // The headline comes in like the swing it describes: each line from further out than the last, arriving hard.
  const lines = gsap.utils.toArray(".hero h1 > span");
  gsap
    .timeline({ defaults: { ease: "expo.out" } })
    .fromTo(lines, { xPercent: (i) => -38 - i * 14, opacity: 0, skewX: -14 }, { xPercent: 0, opacity: 1, skewX: 0, duration: 0.95, stagger: 0.09 })
    .fromTo(".hero-copy > :not(h1), .hero-read", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.7, stagger: 0.08, clearProps: "transform" }, "-=0.6");

  // Leaving the hero, its words slide off along the strike.
  gsap.to(".hero-copy", { xPercent: -16, opacity: 0, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "70% top", scrub: 0.4 } });
  gsap.to(".hero-read", { opacity: 0, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "35% top", scrub: 0.4 } });

  // The readout clears the stage before the rack arrives.
  if (document.querySelector(".force.is-pinned")) {
    gsap.to(".force-pin", { opacity: 0, ease: "none", scrollTrigger: { trigger: ".force", start: "bottom 96%", end: "bottom 55%", scrub: true } });
  }

  // The film opens from a slanted slit to the full frame.
  gsap.fromTo(
    ".footage .film-frame",
    { clipPath: "polygon(30% 0%, 78% 0%, 70% 100%, 22% 100%)" },
    { clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)", ease: "none", scrollTrigger: { trigger: ".footage .film-frame", start: "top 88%", end: "top 22%", scrub: 0.5 } }
  );

  // Section headlines: words rise out of their own line, once.
  gsap.utils.toArray(".landing .section .h-section").forEach((el) => {
    gsap.fromTo(splitWords(el), { yPercent: 108 }, { yPercent: 0, duration: 0.85, stagger: 0.05, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 86%", once: true } });
  });

  // The red field's title drives across it as it arrives.
  gsap.fromTo(".cta-red h2", { xPercent: 14 }, { xPercent: 0, ease: "none", scrollTrigger: { trigger: ".cta-red", start: "top bottom", end: "top 25%", scrub: 0.5 } });
}
