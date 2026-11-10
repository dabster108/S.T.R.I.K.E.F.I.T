import { useLoader } from "@react-three/fiber";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";

export const HMD_FBX = "/models-src/oculus-quest-2/quest2.fbx";
export const HMD_TEX_BASE = "/models-src/oculus-quest-2/textures-web/";

/** Warm the Quest FBX into THREE's cache before the hero canvas mounts. */
export function preloadQuestModel() {
  try {
    useLoader.preload(FBXLoader, HMD_FBX);
  } catch {
    /* best-effort */
  }
}
