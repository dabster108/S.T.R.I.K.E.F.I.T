import * as THREE from "three";
import { normalizeModel, hardenMaterials } from "./normalizeModel.js";
import { clone as skeletonClone } from "three/examples/jsm/utils/SkeletonUtils.js";

function boneKey(name = "") {
  return name
    .toLowerCase()
    .replace(/mixamorig[:_]?/g, "")
    .replace(/[^a-z0-9]/g, "");
}

/** Pull Mixamo / Tripo T-pose arms down into a ready fighting stance. */
export function applyFightStance(root) {
  root.traverse((obj) => {
    if (!obj.isBone && obj.type !== "Bone") {
      // Some FBX loaders leave arm joints as Object3D; still rotate by name.
      if (!obj.name) return;
    }
    const n = boneKey(obj.name);
    if (!n) return;
    if (n === "leftarm" || n === "leftshoulder" || n === "leftuparm") {
      obj.rotation.z = THREE.MathUtils.degToRad(70);
      obj.rotation.x = THREE.MathUtils.degToRad(18);
    }
    if (n === "rightarm" || n === "rightshoulder" || n === "rightuparm") {
      obj.rotation.z = THREE.MathUtils.degToRad(-70);
      obj.rotation.x = THREE.MathUtils.degToRad(18);
    }
    if (n === "leftforearm" || n === "leftlowerarm") obj.rotation.y = THREE.MathUtils.degToRad(-28);
    if (n === "rightforearm" || n === "rightlowerarm") obj.rotation.y = THREE.MathUtils.degToRad(28);
    if (n === "spine" || n === "spine1" || n === "spine2") obj.rotation.x = THREE.MathUtils.degToRad(6);
  });
  root.updateMatrixWorld(true);
  // Skinning uses skeleton bone matrices — without this the mesh stays in Mixamo T-pose
  // while a second "ghost" bind-pose shell can still read through DoubleSide faces.
  root.traverse((obj) => {
    if (obj.isSkinnedMesh && obj.skeleton) obj.skeleton.update();
  });
}

/** Drop helper / ghost meshes that sit on top of the hero (collision, unbound geo, double exports). */
function pruneGhostMeshes(root) {
  const skinned = [];
  const loose = [];
  root.traverse((obj) => {
    if (obj.isSkinnedMesh) skinned.push(obj);
    else if (obj.isMesh) loose.push(obj);
  });

  // Hide non-skinned meshes when a real skinned character exists (common Mixamo/Tripo double).
  if (skinned.length) {
    loose.forEach((m) => {
      m.visible = false;
    });
  }

  // If several skinned meshes, keep the ones with the most verts (hero + gear), hide tiny leftovers.
  if (skinned.length > 1) {
    const ranked = [...skinned].sort(
      (a, b) => (b.geometry?.attributes?.position?.count || 0) - (a.geometry?.attributes?.position?.count || 0)
    );
    const keep = new Set(ranked.slice(0, Math.min(3, ranked.length)));
    skinned.forEach((m) => {
      if (!keep.has(m)) m.visible = false;
    });
  }
}

function cloneMaterials(root) {
  root.traverse((obj) => {
    if (!obj.isMesh && !obj.isSkinnedMesh) return;
    if (Array.isArray(obj.material)) {
      obj.material = obj.material.map((m) => (m?.clone ? m.clone() : m));
    } else if (obj.material?.clone) {
      obj.material = obj.material.clone();
    }
  });
}

const MAP_KEYS = [
  "map",
  "normalMap",
  "roughnessMap",
  "metalnessMap",
  "aoMap",
  "emissiveMap",
  "bumpMap",
  "displacementMap",
  "alphaMap",
  "lightMap",
  "envMap",
];

/** Drop FBX textures after clone — silhouette / clay never needs them on GPU. */
function disposeMaps(material) {
  if (!material) return;
  MAP_KEYS.forEach((key) => {
    const tex = material[key];
    if (tex?.dispose) tex.dispose();
    if (key in material) material[key] = null;
  });
}

/** Shared unlit black — Harbor Tyrant expert silhouette (no PBR, no maps). */
function makeSilhouetteMaterial() {
  return new THREE.MeshBasicMaterial({
    color: "#0a0a0a",
    side: THREE.FrontSide,
    toneMapped: false,
  });
}

export function liftMaterials(root, { black = false } = {}) {
  const silhouette = black ? makeSilhouetteMaterial() : null;
  root.traverse((obj) => {
    if (!obj.isMesh && !obj.isSkinnedMesh) return;
    obj.visible = obj.visible !== false;
    // Skinned hero: keep culled off so limbs never pop; static meshes can cull.
    obj.frustumCulled = !obj.isSkinnedMesh;
    obj.castShadow = false;
    obj.receiveShadow = false;
    if (black) {
      const prev = obj.material;
      if (Array.isArray(prev)) prev.forEach(disposeMaps);
      else disposeMaps(prev);
      // One shared unlit material for the whole guardian — cheapest draw.
      obj.material = silhouette;
      return;
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
      if (!m) return;
      if (m.map) {
        m.map.colorSpace = THREE.SRGBColorSpace;
        m.color = new THREE.Color("#ffffff");
      } else {
        // No diffuse map — warm clay, never near-black (Tripo missing-tex silhouette).
        const c = m.color ? m.color.r + m.color.g + m.color.b : 0;
        if (c < 0.35) m.color = new THREE.Color("#c4b8a8");
        else if (c < 0.9) m.color = new THREE.Color("#d8d3c8");
      }
      if ("metalness" in m) m.metalness = Math.min(m.metalness ?? 0.08, 0.15);
      if ("roughness" in m) m.roughness = Math.max(m.roughness ?? 0.55, 0.45);
      if ("emissive" in m) {
        m.emissive = new THREE.Color("#2a2824");
        m.emissiveIntensity = 0.12;
      }
      // FrontSide only — DoubleSide drew a dark backface "ghost" behind every guardian.
      m.side = THREE.FrontSide;
      m.transparent = false;
      m.opacity = 1;
      m.depthWrite = true;
      m.needsUpdate = true;
    });
  });
}

/**
 * Clone + normalize an FBX guardian.
 * Prefer first animation clip (fight / idle) when present; otherwise bind + fight stance.
 */
export function buildGuardian(fbx, { black = false, targetHeight = 1.55, forceFightStance = false } = {}) {
  const clone = skeletonClone(fbx);
  // Black silhouette replaces every material — skip cloning FBX mats + texture harden.
  if (!black) cloneMaterials(clone);
  pruneGhostMeshes(clone);
  normalizeModel(clone);
  if (!black) hardenMaterials(clone);
  liftMaterials(clone, { black });

  // Never autoplay dance / hip-hop clips (Level 1 FBX is literally "Hip Hop Dancing").
  // Arena circles pass forceFightStance so L3 never stays in Mixamo T-pose "idle".
  let mixer = null;
  clone.traverse((obj) => {
    if (obj.isSkinnedMesh && obj.skeleton) {
      obj.skeleton.pose();
      obj.skeleton.update();
    }
  });
  const playable = forceFightStance ? [] : (fbx.animations || []).filter((c) => scoreClip(c.name) > 0);
  if (playable.length) {
    mixer = new THREE.AnimationMixer(clone);
    const ranked = [...playable].sort((a, b) => scoreClip(b.name) - scoreClip(a.name));
    mixer.clipAction(ranked[0]).reset().play();
  } else {
    applyFightStance(clone);
  }

  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  box.getSize(size);
  const h = Math.max(size.y, 0.01);
  clone.scale.multiplyScalar(targetHeight / h);
  clone.updateMatrixWorld(true);
  const box2 = new THREE.Box3().setFromObject(clone);
  const c = new THREE.Vector3();
  box2.getCenter(c);
  clone.position.sub(c);
  clone.position.y += (box2.max.y - box2.min.y) * 0.5;
  clone.updateMatrixWorld(true);

  // Freeze bone local matrices after final pose — silhouette has no mixer.
  if (black && !mixer) {
    clone.traverse((obj) => {
      if (obj.isBone || obj.type === "Bone") {
        obj.updateMatrix();
        obj.matrixAutoUpdate = false;
      }
      if (obj.isSkinnedMesh && obj.skeleton) obj.skeleton.update();
    });
  }

  return { root: clone, mixer };
}

function scoreClip(name = "") {
  const n = name.toLowerCase();
  // Hard-reject Mixamo dance packs (Level 1 Hip Hop Dancing.fbx).
  if (/dance|hip.?hop|samba|break|gangnam|robot|wave/.test(n)) return -10;
  if (/attack|fight|combat|slash|strike|ready|guard|idle/.test(n)) return 3;
  if (/walk|run/.test(n)) return 1;
  return 0;
}
