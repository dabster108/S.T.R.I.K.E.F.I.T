import { Suspense, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { buildGuardian } from "./monsterRig.js";
import FbxBoundary from "./FbxBoundary.jsx";

/**
 * Three Unity guardians in ONE WebGL context — with in-game weapons.
 * 01 Easy · 02 Medium · 03 Harbor Tyrant (executioner / twin axes).
 * Steady fight stance (no T-pose arm spread, no continuous spin).
 */
const SLOTS = [
  { id: "01", url: "/models-src/monsters/monster-01-easy-hiphop.fbx", x: -2.35, yaw: 0.25 },
  { id: "02", url: "/models-src/monsters/monster-02-medium-vampire.fbx", x: 0, yaw: -0.1 },
  { id: "03", url: "/models-src/monsters/monster-03b-hard-ch25.fbx", x: 2.35, yaw: -0.35 },
];

function Guardian({ url, x, yaw }) {
  const fbx = useLoader(FBXLoader, url);
  const built = useMemo(() => buildGuardian(fbx, { targetHeight: 1.5, forceFightStance: true }), [fbx]);
  const g = useRef();
  useFrame((_, dt) => {
    built.mixer?.update(dt);
    if (!g.current) return;
    g.current.rotation.y = yaw;
    g.current.position.y = Math.sin(performance.now() * 0.001 + x) * 0.018;
  });
  return (
    <group ref={g} position={[x, 0, 0]}>
      <primitive object={built.root} />
    </group>
  );
}

function FitTrio() {
  const { camera, invalidate } = useThree();
  useLayoutEffect(() => {
    camera.position.set(0, 1.2, 6.4);
    camera.lookAt(0, 0.95, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, invalidate]);
  return null;
}

export default function ArenaTrio() {
  return (
    <>
      <color attach="background" args={["#ffffff"]} />
      <ambientLight intensity={1.85} />
      <directionalLight position={[4, 7, 5]} intensity={2.1} />
      <directionalLight position={[-5, 3, 2]} intensity={1.15} />
      <directionalLight position={[0, 4, -4]} intensity={0.55} color="#121210" />
      <hemisphereLight args={["#ffffff", "#f2f0ea", 1.05]} />
      <FitTrio />
      <Suspense fallback={null}>
        {SLOTS.map((s) => (
          <FbxBoundary key={s.id} fallback={null}>
            <Guardian url={s.url} x={s.x} yaw={s.yaw} />
          </FbxBoundary>
        ))}
      </Suspense>
      <OrbitControls enablePan={false} enableZoom={false} target={[0, 0.95, 0]} makeDefault />
    </>
  );
}
