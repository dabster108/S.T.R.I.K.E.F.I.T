import { Suspense, useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import * as THREE from "three";
import { buildGuardian } from "./monsterRig.js";
import FbxBoundary from "./FbxBoundary.jsx";

/**
 * Arena circles: L1/L2 Mixamo · L3 = Ch25 (different from the black Harbor Tyrant hero mesh).
 */
const URLS = {
  Easy: "/models-src/monsters/monster-01-easy-hiphop.fbx",
  Medium: "/models-src/monsters/monster-02-medium-vampire.fbx",
  Hard: "/models-src/monsters/monster-03b-hard-ch25.fbx",
};

function Fit({ object }) {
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
    // Closer = bigger in the circle.
    const dist = (max / (2 * Math.tan(fov / 2))) * 1.12;
    camera.position.set(center.x + dist * 0.08, center.y + dist * 0.015, center.z + dist);
    camera.lookAt(center);
    camera.updateProjectionMatrix();
    invalidate();
  }, [object, camera, invalidate]);
  return null;
}

/** Tripo FBX embeds a wrong .fbm texture folder — always pull Zyklus maps from models-src/monsters. */
function fixTextureUrls(loader) {
  loader.manager.setURLModifier((u) => {
    const file = u.split("/").pop() || "";
    if (/^Zyklus1_Zeile6_/i.test(file)) return `/models-src/monsters/${file}`;
    return u;
  });
}

function Guardian({ level }) {
  const url = URLS[level] || URLS.Easy;
  const fbx = useLoader(FBXLoader, url, fixTextureUrls);
  // One clone per FBX — rebuild only when the loaded asset changes.
  const built = useMemo(
    () => buildGuardian(fbx, { black: false, targetHeight: 1.72, forceFightStance: true }),
    [fbx]
  );
  const g = useRef();

  useLayoutEffect(() => {
    const root = built.root;
    return () => {
      root.parent?.remove(root);
    };
  }, [built]);

  useFrame((s) => {
    if (!g.current) return;
    g.current.rotation.y = -0.18 + Math.sin(s.clock.elapsedTime * 0.35) * 0.05;
    g.current.position.y = Math.sin(s.clock.elapsedTime * 0.9) * 0.01;
  });

  return (
    <group ref={g}>
      <primitive object={built.root} />
      <Fit object={built.root} />
    </group>
  );
}

/**
 * One Unity guardian inside the circle — opaque white plate (no portrait underlay → no overlap).
 * Drag to orbit.
 */
export default function ArenaCircle({ level = "Easy", className = "" }) {
  return (
    <div className={`sf-arena-circle ${className}`}>
      <Canvas
        className="sf-arena-circle-canvas"
        dpr={[1, 1.35]}
        camera={{ position: [0.2, 1, 3.2], fov: 32 }}
        gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
        onCreated={({ gl, scene }) => {
          gl.setClearColor(0xffffff, 1);
          scene.background = new THREE.Color("#ffffff");
        }}
        style={{ background: "#ffffff" }}
      >
        <color attach="background" args={["#ffffff"]} />
        <ambientLight intensity={1.85} />
        <directionalLight position={[3, 6, 4]} intensity={2.15} />
        <directionalLight position={[-3, 2, 2]} intensity={0.9} />
        <directionalLight position={[0, 3, -3]} intensity={0.35} color="#121210" />
        <hemisphereLight args={["#ffffff", "#f0eee8", 1.05]} />
        <Suspense fallback={null}>
          <FbxBoundary fallback={null}>
            <Guardian level={level} />
          </FbxBoundary>
        </Suspense>
        <OrbitControls enablePan={false} enableZoom={false} target={[0, 0.7, 0]} makeDefault />
      </Canvas>
    </div>
  );
}
