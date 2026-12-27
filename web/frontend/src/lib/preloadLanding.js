import { MONSTER_IMAGES } from "./monsters.js";
// URL constants only: this file must not import three.js / react-three-fiber, so the landing page paints before the 3D bundle arrives.
import { DRACO_PATH, HMD_GLB, MONSTER_EXPERT_GLB } from "../3d/modelUrls.js";
import { whenIdle } from "./deviceTier.js";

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

/** Idempotent: start downloading the 3D models (Tyrant 260 KB, Quest 2 780 KB) and the decoder alongside the 3D code. */
let warmed = false;
export function warmLandingModels() {
  if (warmed || typeof window === "undefined") return;
  warmed = true;
  for (const href of [MONSTER_EXPERT_GLB, `${DRACO_PATH}draco_wasm_wrapper.js`, `${DRACO_PATH}draco_decoder.wasm`]) ensurePreloadLink(href);
  whenIdle(() => {
    ensurePreloadLink(HMD_GLB);
  }, 4000);
}
