import { MONSTER_IMAGES } from "./monsters.js";
// URL constants only: this file must not import three.js / react-three-fiber, so the landing page paints before the 3D bundle arrives.
import { DRACO_PATH, HMD_GLB, HMD_TEX_BASE, HMD_TEXTURES, MONSTER_EXPERT_GLB } from "../3d/modelUrls.js";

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

/** Warm tiny arena portraits only (~30KB each) so the first paint never waits on 3D. */
export async function preloadLandingAssets() {
  const urls = ["Easy", "Medium", "Hard"].flatMap((level) => {
    const m = MONSTER_IMAGES[level];
    return [m?.webp?.[480]].filter(Boolean);
  });
  await Promise.all(urls.map(loadImage));
}

let dracoWarmStarted = false;
function warmDracoDecoder() {
  if (dracoWarmStarted) return;
  dracoWarmStarted = true;
  ensurePreloadLink(`${DRACO_PATH}draco_wasm_wrapper.js`, "fetch");
  ensurePreloadLink(`${DRACO_PATH}draco_decoder.wasm`, "fetch");
}

/** Idempotent: start downloading the Draco Quest 2 GLB (~0.8MB) and its textures, in parallel with the 3D bundle. */
let questWarmStarted = false;
export function warmQuestModelLater() {
  if (questWarmStarted || typeof window === "undefined") return;
  questWarmStarted = true;
  ensurePreloadLink(HMD_GLB, "fetch");
  warmDracoDecoder();
  for (const file of HMD_TEXTURES) {
    const img = new Image();
    img.decoding = "async";
    img.src = `${HMD_TEX_BASE}${file}`;
  }
}

/** Idempotent: start downloading the optimized Harbor Tyrant GLB (~260KB). */
let expertWarmStarted = false;
export function warmExpertModelLater() {
  if (expertWarmStarted || typeof window === "undefined") return;
  expertWarmStarted = true;
  ensurePreloadLink(MONSTER_EXPERT_GLB, "fetch");
  warmDracoDecoder();
}
