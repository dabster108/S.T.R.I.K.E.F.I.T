/**
 * Cheap client hints for landing 3D — avoid multi‑MB FBX on constrained devices.
 * Values are sticky for the page lifetime (no resize thrash).
 */

let cached;

function readTier() {
  if (typeof window === "undefined") return "high";
  try {
    const saveData = Boolean(navigator.connection?.saveData);
    const slowNet = /2g|slow-2g/i.test(navigator.connection?.effectiveType || "");
    const cores = navigator.hardwareConcurrency || 4;
    const mem = navigator.deviceMemory || 8;
    const narrow = window.matchMedia("(max-width: 720px)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (saveData || slowNet || reduced || mem <= 2 || cores <= 2) return "low";
    if (narrow || mem <= 4 || cores <= 4) return "mid";
    return "high";
  } catch {
    return "mid";
  }
}

export function getDeviceTier() {
  if (!cached) cached = readTier();
  return cached;
}
