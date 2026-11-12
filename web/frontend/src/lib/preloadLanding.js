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

/**
 * Warm only the tiny arena portraits before the preloader ends.
 * Quest FBX (~10MB) starts after first paint so new devices aren't blocked.
 */
export async function preloadLandingAssets() {
  const urls = ["Easy", "Medium", "Hard"].flatMap((level) => {
    const m = MONSTER_IMAGES[level];
    return [m?.webp?.[480]].filter(Boolean);
  });
  await Promise.all(urls.map(loadImage));
}
