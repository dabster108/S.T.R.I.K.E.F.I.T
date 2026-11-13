/**
 * Cheap client hints for landing 3D — avoid multi‑MB FBX on constrained devices.
 * Values are sticky for the page lifetime (no resize thrash).
 */

let cached;

function readTier() {
  if (typeof window === "undefined") return "high";
  try {
    const saveData = Boolean(navigator.connection?.saveData);
    const slowNet = /2g|slow-2g|3g/i.test(navigator.connection?.effectiveType || "");
    const cores = navigator.hardwareConcurrency || 4;
    const mem = navigator.deviceMemory || 8;
    const narrow = window.matchMedia("(max-width: 900px)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Harbor Tyrant FBX is ~51MB — bias toward mid/low unless the machine is clearly strong.
    if (saveData || slowNet || reduced || mem <= 2 || cores <= 2) return "low";
    if (narrow || mem <= 4 || cores <= 6) return "mid";
    return "high";
  } catch {
    return "mid";
  }
}

export function getDeviceTier() {
  if (!cached) cached = readTier();
  return cached;
}

/**
 * Skip Harbor Tyrant FBX (~53MB) entirely on constrained devices.
 * High-tier still only loads it after a click (see ExpertStage) — never auto.
 */
export function preferLightMonsters() {
  return getDeviceTier() === "low";
}

/** Cap WebGL DPR for hero / monster stages. */
export function stageDpr(preferred = [1, 1.25]) {
  const tier = getDeviceTier();
  if (tier === "low") return [1, 1];
  if (tier === "mid") return [1, Math.min(preferred[1] ?? 1.1, 1.1)];
  return preferred;
}

/** Expert / Harbor Tyrant stage — always DPR 1 (silhouette does not need retina). */
export function expertStageDpr() {
  return [1, 1];
}

/** Run after first paint when the browser is idle (or after a short timeout). */
export function whenIdle(fn, timeout = 1200) {
  if (typeof window === "undefined") return () => {};
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(() => fn(), { timeout });
    return () => window.cancelIdleCallback?.(id);
  }
  const t = window.setTimeout(fn, Math.min(400, timeout));
  return () => window.clearTimeout(t);
}
