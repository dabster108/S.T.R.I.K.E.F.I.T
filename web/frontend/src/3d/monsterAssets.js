import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { DRACO_PATH } from "./modelUrls.js";

export { MONSTER_EXPERT_GLB } from "./modelUrls.js";

export function withMonsterDraco(loader) {
  const draco = new DRACOLoader();
  draco.setDecoderPath(DRACO_PATH);
  loader.setDRACOLoader(draco);
}
