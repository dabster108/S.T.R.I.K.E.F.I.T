import { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";

/** Frame any model from its Box3 — never rely on hardcoded camera distance alone. */
export default function FitCamera({ object, padding = 1.35, deps = [] }) {
  const { camera, invalidate } = useThree();

  useLayoutEffect(() => {
    if (!object) return;
    const box = new THREE.Box3().setFromObject(object);
    if (box.isEmpty()) return;
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const max = Math.max(size.x, size.y, size.z, 0.01);
    const fov = (camera.fov * Math.PI) / 180;
    const dist = (max / (2 * Math.tan(fov / 2))) * padding;
    camera.near = Math.max(0.01, dist / 100);
    camera.far = Math.max(50, dist * 20);
    camera.position.set(center.x + dist * 0.35, center.y + dist * 0.2, center.z + dist);
    camera.lookAt(center);
    camera.updateProjectionMatrix();
    invalidate();
  }, [object, padding, camera, invalidate, ...deps]);

  return null;
}
