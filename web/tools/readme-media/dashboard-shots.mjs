// The README stills, 1440 x 900: the landing page, four public pages and six dashboard pages.
//   node dashboard-shots.mjs --site http://localhost:5391 --session <id> [--player "Player 1"] [--other "Player 3"] [--out ../../../docs/images]
// It only opens pages. For real data, point the site at live-gate.mjs (reads only, names hidden, one recorded fight replayed live).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openBrowser, sleep } from "./cdp.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => {
  const i = process.argv.indexOf("--" + k);
  return i > 0 ? process.argv[i + 1] : d;
};
const SITE = arg("site", "http://localhost:5391");
const OUT = path.resolve(arg("out", path.join(here, "../../../docs/images")));
const PLAYER = arg("player", "Player 1");
const OTHER = arg("other", "Player 3");
const SESSION = arg("session", "");

fs.mkdirSync(OUT, { recursive: true });
const b = await openBrowser(Number(arg("port", 9364)));
await b.size(1440, 900);
await b.send("Page.addScriptToEvaluateOnNewDocument", { source: "try{localStorage.setItem('strikefit_tour_seen_v1','1')}catch{}" });

const svgs = (n) => `document.querySelectorAll('svg').length > ${n}`;
async function shot(route, ready, file, { settle = 2200, to, pad = 100, before } = {}) {
  await b.go(SITE + route, 800);
  const ok = await b.waitFor(ready, 40000);
  await sleep(settle);
  if (to) {
    // a CSS selector, or the text of a heading
    await b.evaluate(`(() => { const t = ${JSON.stringify(to)}; let el = null; try { el = document.querySelector(t); } catch {} el = el || [...document.querySelectorAll('h2,h3')].find((e) => e.textContent.trim() === t); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - ${pad}, behavior: 'instant' }); })()`);
    await sleep(1400);
  }
  if (before) {
    await b.evaluate(before);
    await sleep(900);
  }
  await b.shot(path.join(OUT, file));
  console.log(`${file}: ready=${ok}`);
}
const swing = "[...document.querySelectorAll('button')].find((x) => /demo swing/i.test(x.textContent))?.click()";

await shot("/", "!document.querySelector('.preloader')", "landing-hero.png", { settle: 4000 });
await shot("/monsters", "document.querySelectorAll('.mon').length > 2", "site-monsters.png", { to: ".mon[data-level=Medium]", pad: 64 });
await shot("/practice", "document.querySelector('.arena-stage') !== null", "site-practice.png", { to: ".arena-head", pad: 100, before: `${swing}; setTimeout(() => { ${swing} }, 650)` });
await shot("/story", "document.querySelector('.story-guardians') !== null", "site-story.png", { to: ".story-guardians", pad: 60 });
await shot("/dashboard", "document.querySelectorAll('.sf-stat-cell').length > 2", "dashboard-overview.png");
await shot("/dashboard/leaderboard", "document.querySelectorAll('table tr').length > 2", "dashboard-scoreboard.png");
await shot(`/dashboard/player/${encodeURIComponent(PLAYER)}`, svgs(12), "dashboard-player.png");
await shot("/dashboard/analytics", svgs(10), "dashboard-analytics.png", { to: "Intensity through the round" });
await shot(`/dashboard/compare?a=${encodeURIComponent(PLAYER)}&b=${encodeURIComponent(OTHER)}`, svgs(10), "dashboard-compare.png");
if (SESSION) await shot(`/dashboard/session/${SESSION}`, svgs(12), "dashboard-session.png", { to: "Effort", pad: 160 });
await shot("/dashboard/live", "document.querySelector('[data-testid=arena-stage]') !== null", "dashboard-live.png", { to: "[data-testid=arena-stage]", pad: 90, settle: 3500 });

console.log(JSON.stringify({ errors: [...new Set(b.errors)] }));
b.close();
process.exit(0);
