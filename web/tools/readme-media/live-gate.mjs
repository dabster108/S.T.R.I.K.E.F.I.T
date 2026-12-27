// A read-only gate between a local copy of the site and the live API, for README captures with real data.
//   node live-gate.mjs --api https://<backend> [--port 4020] [--replay <sessionId> --from 20]
// - Only GET and HEAD are forwarded; anything else gets 405, so a capture cannot change the live database.
// - GET /api/players/:name/challenges is refused too: the backend records a met challenge while answering it.
// - Player names are swapped for "Player 1", "Player 2", … in both directions, because the README is public. Numbers are untouched.
// - --replay streams a recorded fight's own events again, at the speed they happened, as a live session (nobody has to be playing).
import http from "node:http";

const arg = (k, d) => {
  const i = process.argv.indexOf("--" + k);
  return i > 0 ? process.argv[i + 1] : d;
};
const API = arg("api", "").replace(/\/$/, "");
const PORT = Number(arg("port", 4020));
const REPLAY = arg("replay", null);
const FROM = Number(arg("from", 20));
if (!/^https?:\/\//.test(API)) throw new Error("--api https://<backend> is required");

const get = async (path) => {
  const r = await fetch(API + path, { signal: AbortSignal.timeout(75_000) });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
};

// ---- names: real -> alias, stable (most sessions first); a name that already is "Player N" keeps it
const { players } = await get("/api/players");
const taken = new Set(players.map((p) => p.playerName));
const alias = new Map();
let n = 0;
for (const { playerName } of players) {
  if (/^Player \d+$/.test(playerName)) continue;
  if (/^ZZTEST/i.test(playerName)) {
    alias.set(playerName, "Test run");
    continue;
  }
  do n++;
  while (taken.has(`Player ${n}`));
  alias.set(playerName, `Player ${n}`);
}
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const swap = (map) => {
  const keys = [...map.keys()].sort((a, b) => b.length - a.length);
  const re = keys.length ? new RegExp(`(?<![\\p{L}\\p{N}])(${keys.map(esc).join("|")})(?![\\p{L}\\p{N}])`, "gu") : null;
  return (text) => (re ? text.replace(re, (m) => map.get(m)) : text);
};
const hide = swap(alias);
const back = new Map([...alias].map(([real, a]) => [a, real]));
const reveal = (path) => {
  const u = new URL(path, "http://x");
  u.pathname = u.pathname.split("/").map((s) => { const d = decodeURIComponent(s); return encodeURIComponent(back.get(d) ?? d); }).join("/");
  for (const [k, v] of [...u.searchParams]) if (back.has(v)) u.searchParams.set(k, back.get(v));
  return u.pathname + u.search;
};

// ---- the replayed fight, in the shape of the live server's messages
const LIVE_KEYS = ["playerHp", "playerMaxHp", "monsterHp", "monsterMaxHp", "xp", "score", "hits", "damageTotal", "fullSwings", "t", "timeLeft", "stamina", "maxStamina", "combo", "effort", "kcal"];
const clients = new Set();
const send = (type, payload) => {
  const text = hide(`event: ${type}\ndata: ${JSON.stringify({ type, payload, at: new Date().toISOString() })}\n\n`);
  for (const res of clients) res.write(text);
};
const fight = { state: {}, session: null, events: [], feed: [], timer: null };
if (REPLAY) {
  const d = await get(`/api/sessions/${encodeURIComponent(REPLAY)}`);
  fight.source = d.session;
  let t = 0;
  fight.events = d.events
    .slice()
    .sort((a, b) => new Date(a.at) - new Date(b.at))
    .filter((e) => e.type !== "session_complete")
    .map((e) => ({ ...e, t: (t = Number.isFinite(e.payload?.t) ? e.payload.t : t) }))
    .sort((a, b) => a.t - b.t);
}
function startReplay() {
  const t0 = Date.now() - FROM * 1000;
  const id = `${REPLAY}-replay`;
  fight.state = {};
  fight.feed = [];
  let i = 0;
  const apply = (quiet) => {
    const e = fight.events[i++];
    const at = new Date(t0 + e.t * 1000).toISOString();
    for (const k of LIVE_KEYS) if (Number.isFinite(e.payload?.[k])) fight.state[k] = e.payload[k];
    if (e.type !== "hp") fight.state.lastEvent = { type: e.type, message: e.message, at };
    fight.state.updatedAt = at;
    const s = fight.state;
    fight.session = { ...fight.source, id, status: "live", outcome: "in_progress", startedAt: new Date(t0).toISOString(), endedAt: at, lastEventAt: at, score: s.score ?? 0, hitCount: s.hits ?? 0, damageDealt: s.damageTotal ?? 0, xp: s.xp ?? 0, durationSec: s.t ?? 0, fullSwings: s.fullSwings ?? 0, playerHpRemaining: s.playerHp, monsterHpRemaining: s.monsterHp };
    const event = { ...e, id: `${e.id}-r`, sessionId: id, at };
    fight.feed.unshift(event);
    if (!quiet) {
      send("event_created", event);
      send("session_updated", { session: fight.session, liveState: { ...s } });
    }
  };
  while (i < fight.events.length && fight.events[i].t <= FROM) apply(true);
  clearInterval(fight.timer);
  fight.timer = setInterval(() => {
    while (i < fight.events.length && t0 + fight.events[i].t * 1000 <= Date.now()) apply(false);
    if (i >= fight.events.length) startReplay();
  }, 60);
}
if (REPLAY) startReplay();
setInterval(() => send("heartbeat", {}), 12_000);

const json = (res, status, body) => res.writeHead(status, { "content-type": "application/json" }).end(hide(JSON.stringify(body)));
const counts = { forwarded: 0, refused: 0 };
http
  .createServer(async (req, res) => {
    const path = req.url.split("?")[0];
    if (req.method !== "GET" && req.method !== "HEAD") {
      counts.refused++;
      return json(res, 405, { ok: false, error: "read-only capture" });
    }
    if (path === "/gate") return json(res, 200, counts);
    if (path === "/gate/restart") return (REPLAY && startReplay(), json(res, 200, { ok: true }));
    if (/^\/api\/players\/[^/]+\/challenges$/.test(path)) return json(res, 503, { ok: false, error: "not read during captures" });
    if (path === "/api/stream") {
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
      res.write(`event: hello\ndata: ${JSON.stringify({ type: "hello", payload: {} })}\n\n`);
      clients.add(res);
      return req.on("close", () => clients.delete(res));
    }
    if (REPLAY && path === "/api/live") return json(res, 200, { ok: true, sessions: [{ ...fight.session, liveState: fight.state }], events: fight.feed.slice(0, 80) });
    if (REPLAY && path === "/api/events" && !req.url.includes("sessionId")) return json(res, 200, { ok: true, events: fight.feed.slice(0, 80) });
    try {
      const r = await fetch(API + reveal(req.url), { method: req.method, headers: { accept: req.headers.accept || "*/*" }, signal: AbortSignal.timeout(75_000) });
      counts.forwarded++;
      const body = hide(await r.text());
      res.writeHead(r.status, { "content-type": r.headers.get("content-type") || "application/json" }).end(body);
    } catch (e) {
      json(res, 502, { ok: false, error: String(e.message || e) });
    }
  })
  .listen(PORT, "127.0.0.1", () => console.log(`read-only gate on http://localhost:${PORT} -> live API (${alias.size} names hidden${REPLAY ? ", replaying one fight" : ""})`));
