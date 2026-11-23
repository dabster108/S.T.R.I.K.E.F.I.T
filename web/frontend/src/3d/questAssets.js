import { useLoader } from "@react-three/fiber";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";

export const HMD_FBX = "/models-src/oculus-quest-2/quest2.fbx";
export const HMD_TEX_BASE = "/models-src/oculus-quest-2/textures-web/";
export const HMD_TEXTURES = [
  "q2_Controllers_BaseColor.png",
  "q2_Controllers_Metallic.png",
  "q2_Controllers_Roughness.png",
  "q2_Headset_BaseColor.png",
  "q2_Headset_Emissive.png",
  "q2_Headset_Metallic.png",
  "q2_Headset_Roughness.png",
];

function preloadQuestTextures() {
  if (typeof window === "undefined") return;
  for (const file of HMD_TEXTURES) {
    const img = new Image();
    img.decoding = "async";
    img.src = `${HMD_TEX_BASE}${file}`;
  }
}

/** Warm the Quest FBX into THREE's cache before the hero canvas mounts. */
export function preloadQuestModel() {
  try {
    useLoader.preload(FBXLoader, HMD_FBX);
    preloadQuestTextures();
  } catch {
    /* best-effort */
  }
}
