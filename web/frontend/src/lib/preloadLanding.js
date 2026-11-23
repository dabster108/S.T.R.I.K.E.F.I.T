import { MONSTER_IMAGES } from "./monsters.js";
import { HMD_FBX, preloadQuestModel } from "../3d/questAssets.js";
import { MONSTER_EXPERT_GLB, preloadMonsterExpertModel } from "../3d/monsterAssets.js";

function ensurePreloadLink(href, as = "fetch", type = "") {
  if (typeof document === "undefined") return;
  if (document.head.querySelector(`link[data-sf-preload="${href}"]`)) return;
  const link = document.createElement("link");
  link.rel = "preload";
  link.as = as;
  link.href = href;
  if (type) link.type = type;
  link.crossOrigin = "anonymous";
  link.dataset.sfPreload = href;
  document.head.appendChild(link);
}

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
    ensurePreloadLink(HMD_FBX, "fetch");
    preloadQuestModel();
  } catch {
    /* best-effort */
  }
}

/** Idempotent warm for the optimized Harbor Tyrant expert GLB. */
let expertWarmStarted = false;
export function warmExpertModelLater() {
  if (expertWarmStarted || typeof window === "undefined") return;
  expertWarmStarted = true;
  try {
    ensurePreloadLink(MONSTER_EXPERT_GLB, "fetch", "model/gltf-binary");
    preloadMonsterExpertModel();
  } catch {
    /* best-effort */
  }
}
