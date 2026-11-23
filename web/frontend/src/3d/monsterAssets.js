import { useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";

export const MONSTER_EXPERT_GLB = "/models/monster-03-expert.glb";
const DRACO_PATH = "/draco/gltf/";

export function withMonsterDraco(loader) {
  const draco = new DRACOLoader();
  draco.setDecoderPath(DRACO_PATH);
  loader.setDRACOLoader(draco);
}

export function preloadMonsterExpertModel() {
  try {
    useLoader.preload(GLTFLoader, MONSTER_EXPERT_GLB, withMonsterDraco);
  } catch {
    /* best-effort */
  }
}
