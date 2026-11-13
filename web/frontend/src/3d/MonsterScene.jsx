import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as THREE from "three";
import { buildGuardian } from "./monsterRig.js";
import FbxBoundary from "./FbxBoundary.jsx";

/**
 * Hero chapter (`expert`) = Harbor Tyrant executioner in black.
 * Uses a baked ~0.25MB Draco GLB (same mesh, not the 51MB FBX).
 * Arena L3 uses Ch25 (see ArenaCircle) — not this mesh.
 */
const EXECUTIONER_GLB = "/models/monster-03-expert.glb";
const CH25 = "/models-src/monsters/monster-03b-hard-ch25.fbx";
const MONSTERS = {
  "01": {
    id: "01",
    url: "/models-src/monsters/monster-01-easy-hiphop.fbx",
    levelKey: "Easy",
  },
  "02": {
    id: "02",
    url: "/models-src/monsters/monster-02-medium-vampire.fbx",
    levelKey: "Medium",
  },
  "03": {
    id: "03",
    url: CH25,
    levelKey: "Hard",
  },
  expert: {
    id: "expert",
    url: EXECUTIONER_GLB,
    levelKey: "Hard",
    black: true,
    glb: true,
  },
};

let draco;
function withDraco(loader) {
  if (!draco) {
    draco = new DRACOLoader();
    draco.setDecoderPath("/draco/gltf/");
  }
  loader.setDRACOLoader(draco);
}

/** Empty while mesh loads — never a portrait underlay (double-stack glitch). */
function LoadFallback() {
  return null;
}

function FrameMeshes({ object, padding = 1.55 }) {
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
    camera.near = Math.max(0.05, dist / 80);
    camera.far = Math.max(40, dist * 12);
    camera.position.set(center.x + dist * 0.28, center.y + dist * 0.08, center.z + dist);
    camera.lookAt(center);
    camera.updateProjectionMatrix();
    invalidate();
  }, [object, padding, camera, invalidate]);
  return null;
}

/** Demand-loop ticker — ~18fps idle sway; OrbitControls still invalidate on drag. */
function LeanTicker({ active }) {
  const { invalidate } = useThree();
  useEffect(() => {
    if (!active) return undefined;
    let id = 0;
    const tick = () => {
      invalidate();
      id = window.setTimeout(tick, 55);
    };
    id = window.setTimeout(tick, 55);
    return () => window.clearTimeout(id);
  }, [active, invalidate]);
  return null;
}

/** Pre-baked black static silhouette (~250KB Draco GLB). */
function ExpertSilhouette({ idleMotion = true, lean = true, onReady }) {
  const gltf = useLoader(GLTFLoader, EXECUTIONER_GLB, withDraco);
  const root = useMemo(() => {
    const scene = gltf.scene.clone(true);
    scene.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = false;
      obj.receiveShadow = false;
      obj.frustumCulled = true;
      const mat = new THREE.MeshBasicMaterial({ color: "#0a0a0a", toneMapped: false });
      obj.material = mat;
    });
    return scene;
  }, [gltf]);
  const g = useRef();
  const spin = lean ? 0.22 : 0.38;
  const swayPeriod = lean ? 9 : 7;

  useLayoutEffect(() => {
    if (root) onReady?.();
  }, [root, onReady]);

  useFrame((s, dt) => {
    if (!g.current || !idleMotion) return;
    g.current.rotation.y += dt * spin;
    const sway = Math.sin((s.clock.elapsedTime * Math.PI * 2) / swayPeriod) * (lean ? 0.14 : 0.22);
    g.current.position.x += (sway - g.current.position.x) * Math.min(1, dt * 2);
    g.current.position.y = Math.sin(s.clock.elapsedTime * 0.55) * (lean ? 0.025 : 0.04);
  });

  return (
    <group ref={g}>
      <primitive object={root} />
      <FrameMeshes object={root} padding={1.2} />
    </group>
  );
}

function OneMonster({ url, idleMotion = true, black = false, steady = true, lean = false, onReady }) {
  const fbx = useLoader(FBXLoader, url);
  const built = useMemo(
    () =>
      buildGuardian(fbx, {
        black,
        targetHeight: black ? 1.85 : 1.5,
        forceFightStance: true,
      }),
    [fbx, black]
  );
  const g = useRef();
  const spin = lean ? 0.22 : 0.38;
  const swayPeriod = lean ? 9 : 7;

  useLayoutEffect(() => {
    if (built?.root) onReady?.();
  }, [built, onReady]);

  useFrame((s, dt) => {
    built.mixer?.update(dt);
    if (!g.current || !idleMotion) return;
    if (steady) {
      g.current.position.y = Math.sin(s.clock.elapsedTime * 0.9) * 0.025;
      g.current.rotation.y = -0.35;
      return;
    }
    g.current.rotation.y += dt * spin;
    const sway = Math.sin((s.clock.elapsedTime * Math.PI * 2) / swayPeriod) * (lean ? 0.14 : 0.22);
    g.current.position.x += (sway - g.current.position.x) * Math.min(1, dt * 2);
    g.current.position.y = Math.sin(s.clock.elapsedTime * 0.55) * (lean ? 0.025 : 0.04);
  });

  return (
    <group ref={g}>
      <primitive object={built.root} />
      <FrameMeshes object={built.root} padding={black ? 1.2 : 1.35} />
    </group>
  );
}

function MonsterOrFallback({ url, idleMotion, black, steady, lean, glb, onReady }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <LoadFallback />;
  return (
    <Suspense fallback={<LoadFallback />}>
      <FbxBoundary fallback={<LoadFallback />} onError={() => setFailed(true)}>
        {glb ? (
          <ExpertSilhouette idleMotion={idleMotion} lean={lean} onReady={onReady} />
        ) : (
          <OneMonster url={url} idleMotion={idleMotion} black={black} steady={steady} lean={lean} onReady={onReady} />
        )}
      </FbxBoundary>
    </Suspense>
  );
}

/** `focus="expert"` = black Expert AI mesh; `03` = Harbor Tyrant for arenas. */
export default function MonsterScene({ focus = "03", idleMotion = true, steady = true, lean = false, onReady }) {
  const m = MONSTERS[focus] || MONSTERS["03"];
  const black = Boolean(m.black);
  const isLean = lean || black;

  return (
    <>
      {black ? (
        <ambientLight intensity={1} />
      ) : (
        <>
          <ambientLight intensity={1.5} />
          <directionalLight position={[3, 7, 5]} intensity={1.9} color="#FFFFFF" />
          <directionalLight position={[-4, 3, 3]} intensity={0.95} color="#FFFFFF" />
          <hemisphereLight args={["#FFFFFF", "#f2f0ea", 1]} />
        </>
      )}
      <MonsterOrFallback
        url={m.url}
        idleMotion={idleMotion}
        black={black}
        steady={steady}
        lean={isLean}
        glb={Boolean(m.glb)}
        onReady={onReady}
      />
      {isLean ? <LeanTicker active={idleMotion && !steady} /> : null}
      <OrbitControls
        enablePan={false}
        enableZoom={false}
        enableDamping={!isLean}
        dampingFactor={0.08}
        rotateSpeed={isLean ? 0.7 : 1}
        minDistance={1.2}
        maxDistance={8}
        target={[0, 0.9, 0]}
        makeDefault
      />
    </>
  );
}
