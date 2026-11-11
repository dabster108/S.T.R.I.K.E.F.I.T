import { preloadQuestModel } from "../3d/questAssets.js";
import { MONSTER_IMAGES } from "./monsters.js";

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = src;
  });
}

/** Warm hero Quest + the three arena portraits before the preloader finishes. */
export async function preloadLandingAssets() {
  preloadQuestModel();
  const urls = ["Easy", "Medium", "Hard"].flatMap((level) => {
    const m = MONSTER_IMAGES[level];
    return [m?.webp?.[480], m?.avif?.[480]].filter(Boolean);
  });
  await Promise.all(urls.map(loadImage));
}
