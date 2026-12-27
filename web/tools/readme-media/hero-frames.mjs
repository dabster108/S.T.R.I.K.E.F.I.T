// Records the frames of docs/images/site-tour.gif: a slow walk through the whole site, in real time.
//   node hero-frames.mjs --site http://localhost:5391 --session <id> [--player "Player 1"] [--out /tmp/tour] [--fps 8] [--only landing|public|dash]
// Landing (one swing, the weapon rack, the footage, the guardians, the scoreboard), Monsters, Practice, Story, then the dashboard on
// whatever the site's API answers. For real data, point the site at live-gate.mjs. Writes f0000.jpg… and times.json (ms per frame).
import fs from "node:fs";
import path from "node:path";
import { openBrowser, sleep } from "./cdp.mjs";

const arg = (k, d) => {
  const i = process.argv.indexOf("--" + k);
  return i > 0 ? process.argv[i + 1] : d;
};
const SITE = arg("site", "http://localhost:5391");
const PLAYER = arg("player", "Player 1");
const SESSION = arg("session", "");
const ONLY = arg("only", "");
const OUT = arg("out", "/tmp/tour");
const STEP = 1000 / Number(arg("fps", 8));
fs.mkdirSync(OUT, { recursive: true });

const b = await openBrowser(Number(arg("port", 9361)));
await b.size(1280, 720);
await b.send("Page.addScriptToEvaluateOnNewDocument", { source: "try{localStorage.setItem('strikefit_tour_seen_v1','1')}catch{}" });

let n = 0;
let last = 0;
const times = [];
async function frame() {
  const now = Date.now();
  if (last) times.push(now - last);
  last = now;
  const r = await b.send("Page.captureScreenshot", { format: "jpeg", quality: 94 });
  fs.writeFileSync(path.join(OUT, `f${String(n++).padStart(4, "0")}.jpg`), Buffer.from(r.result.data, "base64"));
  await sleep(Math.max(0, STEP - (Date.now() - now)));
}
const cut = () => {
  if (last) times.push(STEP);
  last = 0;
};
const record = async (sec) => {
  const end = Date.now() + sec * 1000;
  while (Date.now() < end) await frame();
};
// The page scrolls itself, eased, while frames are taken.
const scrollTo = async (y, sec) => {
  await b.evaluate(`(() => {
    const from = scrollY, to = Math.min(${y}, document.documentElement.scrollHeight - innerHeight), t0 = performance.now(), ms = ${sec * 1000};
    const go = window.__SF_CAPTURE__?.scrollTo || ((v) => window.scrollTo({ top: v, behavior: "instant" }));
    const step = (t) => { const k = Math.min(1, (t - t0) / ms), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2; go(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  })()`);
  await record(sec);
};
const top = (sel, pad = 0) => b.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); return e ? Math.round(e.getBoundingClientRect().top + scrollY - ${pad}) : null; })()`);
const heading = (text) => b.evaluate(`(() => { const e = [...document.querySelectorAll("h2,h3")].find((x) => x.textContent.trim().toLowerCase() === ${JSON.stringify(text.toLowerCase())}); return e ? Math.round(e.getBoundingClientRect().top + scrollY - 90) : null; })()`);
const mouse = (type, x, y) => b.send("Input.dispatchMouseEvent", { type, x, y, pointerType: "mouse" });
const open = async (route, ready = "true", settle = 1500) => {
  cut();
  await b.go(SITE + route, 600);
  if (!(await b.waitFor(ready, 40000))) console.warn("not ready:", route);
  await b.evaluate("document.querySelectorAll('img[loading=lazy]').forEach((i) => (i.loading = 'eager'))");
  await sleep(settle);
};

if (!ONLY || ONLY === "landing") {
  await open("/?readmeCapture=1", "Boolean(window.__SF_CAPTURE__) && !document.querySelector('.preloader')", 2500);
  await record(1.6);
  // one hard swing across the arena, the way a visitor would throw it
  for (let i = 0; i <= 9; i++) {
    await mouse("mouseMoved", 520 + i * 70, 560 - i * 42);
    await sleep(14);
  }
  await record(2.6);
  const h = await b.evaluate("innerHeight");
  const force = await top("#force");
  const armory = await top("#armory");
  await scrollTo(force + h * 0.4, 2.6);
  await scrollTo(armory - h * 0.5, 4.2);
  await scrollTo(armory + h * 0.3, 1.8);
  const rackEnd = await b.evaluate("(() => { const e = document.querySelector('#armory'); return e.getBoundingClientRect().bottom + scrollY - innerHeight * 1.2; })()");
  for (let i = 1; i <= 3; i++) {
    await scrollTo(armory + h * 0.3 + ((rackEnd - armory - h * 0.3) * i) / 3, 1.7);
    await record(1.1);
  }
  await scrollTo(await top("#footage", 70), 2.2);
  await record(2.2);
  await scrollTo(await top("#guardians", 40), 2);
  await record(1.6);
  await scrollTo(await top("#live", 60), 2);
  await record(2);
  await scrollTo(await top("#softwarica", 40), 1.8);
  await record(1);
  await scrollTo((await top(".cta-red", 0)) ?? 1e6, 2);
  await record(1.4);
}
if (!ONLY || ONLY === "public") {
  await open("/monsters");
  await record(1.2);
  await scrollTo(await top(".mon[data-level=Easy]", 60), 1.8);
  await record(1);
  await scrollTo(await top(".mon[data-level=Medium]", 60), 1.8);
  await record(1);
  await scrollTo(await top(".mon[data-level=Hard]", 60), 1.8);
  await record(1.2);
  await open("/practice");
  await scrollTo(await top(".arena-head", 100), 1.6);
  for (let i = 0; i < 4; i++) {
    await b.evaluate("[...document.querySelectorAll('button')].find((x) => /demo swing/i.test(x.textContent))?.click()");
    await record(1.3);
  }
  await open("/story");
  await record(1.4);
  await scrollTo(await top("#guardians", 90), 2.4);
  await record(1);
}
if (!ONLY || ONLY === "dash") {
  await fetch(SITE + "/api/ping").catch(() => {});
  await open("/dashboard/live", "document.querySelector('[data-testid=arena-stage]') !== null", 1200);
  await record(3);
  await scrollTo(await top("[data-testid=arena-stage]", 90), 1.4);
  await record(6);
  await open("/dashboard", "document.querySelectorAll('.sf-stat-cell').length > 2", 2200);
  await record(2);
  await scrollTo(1050, 3.4);
  await record(1.2);
  await open("/dashboard/leaderboard", "document.querySelectorAll('table tr').length > 2", 1800);
  await record(1.4);
  await scrollTo(260, 1.4);
  await record(1.4);
  await open(`/dashboard/player/${encodeURIComponent(PLAYER)}`, "document.querySelectorAll('svg').length > 12", 2500);
  await record(3);
  if (SESSION) {
    await open(`/dashboard/session/${SESSION}`, "document.querySelectorAll('svg').length > 12", 2200);
    await record(1.2);
    await scrollTo(await heading("Fight replay"), 1.8);
    await b.evaluate("[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === '10×')?.click(); [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Play')?.click()");
    await record(4.5);
  }
  await open("/dashboard/analytics", "document.querySelectorAll('svg').length > 10", 2200);
  await record(1.4);
  await scrollTo(560, 1.8);
  await record(1.8);
}
cut();
fs.writeFileSync(path.join(OUT, "times.json"), JSON.stringify(times));
console.log(JSON.stringify({ frames: n, seconds: +(times.reduce((a, c) => a + c, 0) / 1000).toFixed(1), msPerFrame: Math.round(times.reduce((a, c) => a + c, 0) / n), errors: [...new Set(b.errors)].slice(0, 5) }));
b.close();
process.exit(0);
