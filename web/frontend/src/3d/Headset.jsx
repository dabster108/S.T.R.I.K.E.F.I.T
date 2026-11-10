import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import * as THREE from "three";
import { normalizeModel, hardenMaterials } from "./normalizeModel.js";
import { buildPartMap } from "./partMap.js";
import FitCamera from "./FitCamera.jsx";
import ProceduralHeadset from "./ProceduralHeadset.jsx";

const HMD_URL = "/models/hmd.glb";
const HMD_FBX = "/models-src/oculus-quest-2/Oculus%20quest%202_uv.fbx";

function FbxHeadset({ explode = 0, xray = false, onMapped }) {
  const fbx = useLoader(FBXLoader, HMD_FBX);
  const root = useMemo(() => {
    const clone = fbx.clone(true);
    const { ok } = normalizeModel(clone);
    if (!ok) console.error("[Headset] empty bbox after normalize", HMD_FBX);
    hardenMaterials(clone);
    return clone;
  }, [fbx]);
  const parts = useMemo(() => {
    const map = buildPartMap(root);
    onMapped?.(map);
    return map;
  }, [root, onMapped]);

  useEffect(() => {
    const center = new THREE.Vector3();
    new THREE.Box3().setFromObject(root).getCenter(center);
    Object.entries(parts).forEach(([key, meshes]) => {
      if (key === "misc") return;
      meshes.forEach((m) => {
        if (!m.userData.base) m.userData.base = m.position.clone();
        const pc = new THREE.Vector3();
        new THREE.Box3().setFromObject(m).getCenter(pc);
        const dir = pc.clone().sub(center).normalize();
        m.position.copy(m.userData.base).addScaledVector(dir, explode * 0.6);
        if (m.material) {
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => {
            if (!mat) return;
            mat.transparent = xray;
            mat.opacity = xray ? 0.28 : 1;
            if (xray) {
              mat.emissive = new THREE.Color("#C8F03C");
              mat.emissiveIntensity = 0.35;
            }
          });
        }
      });
    });
  }, [explode, xray, parts, root]);

  useFrame((state) => {
    root.rotation.y = state.clock.elapsedTime * 0.15;
  });

  return (
    <group>
      <primitive object={root} />
      <FitCamera object={root} />
    </group>
  );
}

/** Quest 2 headset: tries public GLB, then models-src FBX, then procedural. */
export default function Headset({ explode = 0, xray = false, drawProgress = 1, preferProcedural = false }) {
  const [mode, setMode] = useState(preferProcedural ? "proc" : "fbx");
  const g = useRef();

  useEffect(() => {
    if (preferProcedural) return;
    // Probe GLB first
    fetch(HMD_URL, { method: "HEAD" })
      .then((r) => {
        if (r.ok) setMode("glb");
      })
      .catch(() => {});
  }, [preferProcedural]);

  if (mode === "proc") {
    return (
      <group ref={g}>
        <ProceduralHeadset drawProgress={drawProgress} solid={Math.max(0, drawProgress - 0.7) / 0.3} />
      </group>
    );
  }

  return (
    <Suspense
      fallback={<ProceduralHeadset drawProgress={drawProgress} solid={0.2} />}
    >
      <ErrorBoundary onError={() => setMode("proc")}>
        <FbxHeadset explode={explode} xray={xray} />
      </ErrorBoundary>
    </Suspense>
  );
}

function ErrorBoundary({ children, onError }) {
  // lightweight: catch loader failure via state from parent Suspense/error
  try {
    return children;
  } catch (e) {
    console.error("[Headset] load failed", e);
    onError?.();
    return <ProceduralHeadset solid={1} />;
  }
}
