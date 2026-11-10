import * as THREE from "three";

/** Auto-center, normalize largest dim to 1, floor at y=0. Fixes extreme unit scales. */
export function normalizeModel(root) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (box.isEmpty()) return { box, size: new THREE.Vector3(), ok: false };

  const size = new THREE.Vector3();
  box.getSize(size);
  const max = Math.max(size.x, size.y, size.z) || 1;

  if (max < 0.001) root.scale.multiplyScalar(1000 / max);
  else if (max > 1000) root.scale.multiplyScalar(1 / max);
  else root.scale.multiplyScalar(1 / max);

  root.updateMatrixWorld(true);
  box.setFromObject(root);
  box.getSize(size);
  const center = new THREE.Vector3();
  box.getCenter(center);
  root.position.x -= center.x;
  root.position.z -= center.z;
  root.position.y -= box.min.y;

  root.updateMatrixWorld(true);
  box.setFromObject(root);
  box.getSize(size);
  return { box, size, ok: true };
}

export function hardenMaterials(root) {
  let black = true;
  root.traverse((obj) => {
    if (obj.isSkinnedMesh) obj.frustumCulled = false;
    if (!obj.isMesh && !obj.isSkinnedMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
      if (!m) return;
      m.side = THREE.FrontSide;
      if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
      if (m.emissiveMap) m.emissiveMap.colorSpace = THREE.SRGBColorSpace;
      if (m.color && (m.color.r + m.color.g + m.color.b) > 0.05) black = false;
      if (m.emissive && m.emissive.getHex() > 0) black = false;
    });
  });
  return { needsFillLight: black };
}
