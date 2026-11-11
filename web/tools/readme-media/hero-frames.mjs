// Captures README hero.gif frames: preloader 0→100 → heart/brand → hero with Quest motion → milestones.
//   node hero-frames.mjs --url http://localhost:5180 --out /tmp/hero-frames --fps 12
import fs from "node:fs";
import path from "node:path";
import { openBrowser, sleep } from "./cdp.mjs";

const arg = (k, d) => {
  const i = process.argv.indexOf("--" + k);
  return i > 0 ? process.argv[i + 1] : d;
};
const URL_ = arg("url", "http://localhost:5180");
const OUT = arg("out", "/tmp/hero-frames");
const FPS = Number(arg("fps", 12));

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const b = await openBrowser(9361);
await b.size(1280, 720);
// Keep motion ON so the Quest turntable and preloader count are visible.
await b.go(URL_ + "/?readmeCapture=1", 1200);

let n = 0;
const frame = async () => {
  await sleep(20);
  await b.shot(path.join(OUT, `f${String(n++).padStart(4, "0")}.png`));
};
const holdFrames = async (count) => {
  for (let i = 0; i < count; i++) await frame();
};
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// —— Loading: capture until preloader is gone (or timeout) ——
const loadStart = Date.now();
let sawLoader = false;
while (Date.now() - loadStart < 12000) {
  const state = await b.evaluate(`(() => {
    const el = document.querySelector(".sf-preloader");
    if (!el) return { phase: "gone", pct: 100 };
    const count = document.querySelector(".sf-preloader-count");
    return { phase: "loading", pct: count ? count.textContent : "" };
  })()`);
  if (state.phase === "loading") sawLoader = true;
  await frame();
  if (sawLoader && state.phase === "gone") break;
  // If preloader was already skipped (e.g. hot reload), don't spin forever.
  if (!sawLoader && Date.now() - loadStart > 2500) break;
}

// Ensure lazy media is eager for later sections.
await b.evaluate(`document.querySelectorAll('img[loading=lazy]').forEach((i) => (i.loading = 'eager'))`);
await b.waitFor("Boolean(window.__SF_CAPTURE__?.scrollTo)", 8000);
await sleep(700);

// —— Hero: Quest drifts with scroll progress ——
const maxScroll = async () =>
  b.evaluate("Math.max(0, document.documentElement.scrollHeight - innerHeight)");
const scrollToY = async (y) => {
  await b.evaluate(`(() => {
    const y = ${Math.round(y)};
    if (window.__SF_CAPTURE__?.scrollTo) window.__SF_CAPTURE__.scrollTo(y);
    else window.scrollTo({ top: y, behavior: "instant" });
  })()`);
};
const moveScroll = async (from, to, sec) => {
  const k = Math.max(1, Math.round(sec * FPS));
  for (let i = 1; i <= k; i++) {
    await scrollToY(from + (to - from) * ease(i / k));
    await frame();
  }
};

const docH = await maxScroll();
// Sweep through the hero so the headset slides and yaws (scrollLinked Quest).
await holdFrames(Math.round(0.6 * FPS));
await moveScroll(0, Math.min(520, docH * 0.12), 2.4);
await holdFrames(Math.round(0.8 * FPS));
await moveScroll(Math.min(520, docH * 0.12), Math.min(980, docH * 0.22), 1.8);

// —— Monsters / milestones peek ——
const sectionY = async (id, pad = 80) =>
  b.evaluate(`(() => {
    const el = document.getElementById(${JSON.stringify(id)});
    if (!el) return null;
    return Math.round(el.getBoundingClientRect().top + scrollY - ${pad});
  })()`);

const monstersY = (await sectionY("ch-monsters", 40)) ?? Math.min(1600, docH * 0.35);
const levelsY = (await sectionY("levels", 60)) ?? Math.min(2400, docH * 0.5);
const cur = await b.evaluate("Math.round(scrollY)");
await moveScroll(cur, monstersY, 2.2);
await holdFrames(Math.round(1.2 * FPS));
await moveScroll(monstersY, levelsY, 1.8);
await holdFrames(Math.round(1.4 * FPS));

console.log(
  JSON.stringify({
    frames: n,
    fps: FPS,
    seconds: +(n / FPS).toFixed(1),
    sawLoader,
    monstersY,
    levelsY,
    errors: b.errors,
  })
);
b.close();
