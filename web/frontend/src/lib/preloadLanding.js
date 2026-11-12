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
 * Warm tiny arena portraits (awaited) and kick the Quest FBX download in parallel
 * without blocking the preloader — so the real headset is ready sooner.
 */
export async function preloadLandingAssets() {
  // Fire-and-forget: start the ~10MB Quest fetch immediately, don't await it.
  try {
    preloadQuestModel();
  } catch {
    /* best-effort */
  }

  const urls = ["Easy", "Medium", "Hard"].flatMap((level) => {
    const m = MONSTER_IMAGES[level];
    return [m?.webp?.[480]].filter(Boolean);
  });
  await Promise.all(urls.map(loadImage));
}

/** Idempotent warm — safe if preloadLandingAssets already started the fetch. */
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
