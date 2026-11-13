import { MONSTER_IMAGES } from "./monsters.js";
import { preloadQuestModel } from "../3d/questAssets.js";

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = src;
  });
}

/**
 * Warm tiny arena portraits only (~30KB each).
 * Never touch the Quest FBX here — that ~10MB download was saturating Vercel
 * first paint and made production feel like a ~1 minute stall.
 */
export async function preloadLandingAssets() {
  const urls = ["Easy", "Medium", "Hard"].flatMap((level) => {
    const m = MONSTER_IMAGES[level];
    return [m?.webp?.[480]].filter(Boolean);
  });
  await Promise.all(urls.map(loadImage));
}

/** Idempotent warm — call only after the hero has painted. */
let questWarmStarted = false;
export function warmQuestModelLater() {
  if (questWarmStarted || typeof window === "undefined") return;
  questWarmStarted = true;
  try {
    preloadQuestModel();
  } catch {
    /* best-effort */
  }
}
