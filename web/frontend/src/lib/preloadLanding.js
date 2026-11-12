import { MONSTER_IMAGES } from "./monsters.js";
import { whenIdle } from "./deviceTier.js";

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
 * Warm only the tiny arena portraits before the preloader ends.
 * Quest FBX (~10MB) starts after first paint so new-device first visits aren't blocked.
 */
export async function preloadLandingAssets() {
  const urls = ["Easy", "Medium", "Hard"].flatMap((level) => {
    const m = MONSTER_IMAGES[level];
    return [m?.webp?.[480]].filter(Boolean);
  });
  await Promise.all(urls.map(loadImage));
}

/** Kick Quest download once the hero has painted (idle). Safe to call multiple times. */
let questWarmStarted = false;
export function warmQuestModelLater() {
  if (questWarmStarted || typeof window === "undefined") return;
  questWarmStarted = true;
  whenIdle(async () => {
    try {
      const { preloadQuestModel } = await import("../3d/questAssets.js");
      preloadQuestModel();
    } catch {
      /* best-effort */
    }
  }, 1800);
}
