import * as THREE from "three";
import { HMD_TEX_BASE } from "./modelUrls.js";
import { normalizeModel } from "./normalizeModel.js";

// The real Meta Quest 2 model (headset and two controllers, baked to one Draco GLB) with its own texture set.
const cache = new Map();
function tex(file, srgb, anisotropy) {
  if (cache.has(file)) return cache.get(file);
  const t = new THREE.TextureLoader().load(`${HMD_TEX_BASE}${file}`);
  t.flipY = false;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = anisotropy;
  cache.set(file, t);
  return t;
}

/** Clones the loaded scene, scales it to one unit on the floor, and dresses it. `lite` skips the roughness / metal / glow maps. */
export function buildQuest(scene, { lite = false } = {}) {
  const root = scene.clone(true);
  normalizeModel(root);
  const parts = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh) return;
    const ctrl = (o.name || "").toLowerCase().includes("control");
    const p = ctrl ? "q2_Controllers_" : "q2_Headset_";
    o.material = new THREE.MeshStandardMaterial({
      map: tex(`${p}BaseColor.png`, true, lite ? 1 : 4),
      roughnessMap: lite ? null : tex(`${p}Roughness.png`, false, 1),
      metalnessMap: lite ? null : tex(`${p}Metallic.png`, false, 1),
      metalness: 0.2,
      roughness: 0.55,
      envMapIntensity: 0.75,
    });
    if (!ctrl && !lite) {
      o.material.emissiveMap = tex(`${p}Emissive.png`, true, 1);
      o.material.emissive = new THREE.Color("#ffffff");
      o.material.emissiveIntensity = 0.6;
    }
    if (ctrl) {
      const x = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()).x;
      parts.push({ mesh: o, base: o.position.clone(), side: Math.sign(x) || 1 });
    }
  });
  return { root, controllers: parts, unit: root.scale.x || 1 };
}
