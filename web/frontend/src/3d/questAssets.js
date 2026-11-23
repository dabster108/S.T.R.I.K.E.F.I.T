import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { DRACO_PATH } from "./modelUrls.js";

export { HMD_GLB, HMD_FBX, HMD_TEX_BASE, HMD_TEXTURES } from "./modelUrls.js";

/** Draco-enabled GLTFLoader extension for the baked Quest 2 model. */
export function withQuestDraco(loader) {
  const draco = new DRACOLoader();
  draco.setDecoderPath(DRACO_PATH);
  loader.setDRACOLoader(draco);
}
