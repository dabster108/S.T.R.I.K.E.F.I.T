// One dynamic import per dashboard page. The router lazy()-loads these, and the sidebar calls prefetchSection() on
// hover / focus / touch, so by the time the click lands the page's chunk is usually already downloaded.
export const ROUTE_LOADERS = {
  "": () => import("./DashboardView.jsx"),
  live: () => import("./LiveView.jsx"),
  broadcast: () => import("./BroadcastView.jsx").then((m) => ({ default: m.DashboardBroadcastView })),
  sessions: () => import("./SessionsView.jsx"),
  session: () => import("./SessionDetailView.jsx"),
  leaderboard: () => import("./LeaderboardView.jsx"),
  players: () => import("./PlayersView.jsx"),
  player: () => import("./PlayerView.jsx"),
  compare: () => import("./CompareView.jsx"),
  analytics: () => import("./AnalyticsView.jsx"),
  connection: () => import("./SettingsView.jsx"),
  lab: () => import("./LabView.jsx"),
  engagement: () => import("./EngagementView.jsx"),
  export: () => import("./ExportView.jsx"),
  guide: () => import("./GuideView.jsx"),
  story: () => import("./StoryView.jsx"),
};

const started = new Set();

/** Section id from a dashboard path: "/dashboard/live" -> "live", "/dashboard" -> "". */
export const sectionOf = (to) => to.replace(/^\/dashboard\/?/, "").split("/")[0];

/** Start downloading a page's code early. Idempotent and silent: a failed prefetch just means the normal load runs later. */
export function prefetchSection(section) {
  if (started.has(section) || !ROUTE_LOADERS[section]) return;
  started.add(section);
  ROUTE_LOADERS[section]().catch(() => started.delete(section));
}

/** Warm the pages people open next, one at a time, once the browser is idle. */
export function prefetchLikelyPages(sections = ["live", "sessions", "players", "leaderboard"]) {
  if (typeof window === "undefined") return () => {};
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1200));
  const cancel = window.cancelIdleCallback || clearTimeout;
  let i = 0;
  let handle;
  const next = () => {
    if (i >= sections.length) return;
    prefetchSection(sections[i++]);
    handle = idle(next);
  };
  handle = idle(next);
  return () => cancel(handle);
}
