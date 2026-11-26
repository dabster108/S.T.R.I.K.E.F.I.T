import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as THREE from "three";
import { buildGuardian } from "./monsterRig.js";
import FbxBoundary from "./FbxBoundary.jsx";
import { damp, viewportOffset } from "./sceneScroll.js";
import { prefersReducedMotion } from "../hooks/motion.js";
import { MONSTER_EXPERT_GLB, withMonsterDraco } from "./monsterAssets.js";

/**
 * Hero chapter (`expert`) = Harbor Tyrant executioner in black.
 * Arena L3 uses Ch25 (see ArenaCircle) — not this mesh.
 */
const EXECUTIONER = "/models-src/monsters/monster-03-hard-executioner.fbx";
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
    url: MONSTER_EXPERT_GLB,
    levelKey: "Hard",
    black: true,
    format: "glb",
  },
};

/** Empty while FBX loads — never a portrait underlay (that caused the double-stack overlap). */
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

/**
 * Demand-loop ticker — ~18fps idle sway without a continuous 60fps render.
 * OrbitControls still invalidate on drag via R3F.
 */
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
    // Scrolling redraws at once, so the scroll-linked turn follows the page instead of stepping at ~18fps.
    window.addEventListener("scroll", invalidate, { passive: true });
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("scroll", invalidate);
    };
  }, [active, invalidate]);
  return null;
}

function OneMonster({ url, idleMotion = true, black = false, steady = true, lean = false, onReady }) {
  const fbx = useLoader(FBXLoader, url);
  const built = useMemo(
    () =>
      buildGuardian(fbx, {
        black,
        targetHeight: black ? 1.85 : 1.5,
        // Expert + steady arena views: bind pose + fight stance (no Mixamo T-pose / dance).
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
    // Expert / showcase — slow spin + L/R sway (cheaper when lean).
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

function OneExpertMonster({ url, idleMotion = true, steady = false, lean = true, onReady }) {
  const gltf = useLoader(GLTFLoader, url, withMonsterDraco);
  const root = useMemo(() => {
    const scene = gltf.scene.clone(true);
    scene.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = false;
      obj.receiveShadow = false;
      obj.frustumCulled = true;
    });
    return scene;
  }, [gltf]);
  const g = useRef();
  const scrollG = useRef();
  const off = useRef(0);
  const spin = lean ? 0.22 : 0.3;
  const swayPeriod = lean ? 9 : 7;
  const scrollMotion = useMemo(() => !prefersReducedMotion(), []);

  useLayoutEffect(() => {
    onReady?.();
  }, [onReady]);

  useFrame((s, dt) => {
    // The guardian turns toward you and rises as the section scrolls into the middle of the screen, then away again.
    if (scrollG.current && scrollMotion) {
      off.current = damp(off.current, viewportOffset(s.gl.domElement), 6, dt);
      const o = off.current;
      const near = 1 - Math.min(1, Math.abs(o));
      scrollG.current.rotation.y = -o * 0.9;
      scrollG.current.rotation.x = o * 0.08;
      scrollG.current.position.y = -o * 0.12;
      scrollG.current.scale.setScalar(0.9 + near * 0.1);
    }
    if (!g.current || !idleMotion) return;
    if (steady) {
      g.current.position.y = Math.sin(s.clock.elapsedTime * 0.9) * 0.02;
      g.current.rotation.y = -0.35;
      return;
    }
    g.current.rotation.y += dt * spin;
    const sway = Math.sin((s.clock.elapsedTime * Math.PI * 2) / swayPeriod) * 0.14;
    g.current.position.x += (sway - g.current.position.x) * Math.min(1, dt * 2);
    g.current.position.y = Math.sin(s.clock.elapsedTime * 0.55) * 0.025;
  });

  return (
    <group ref={scrollG}>
      <group ref={g}>
        <primitive object={root} />
        <FrameMeshes object={root} padding={1.18} />
      </group>
    </group>
  );
}

function MonsterOrFallback({ url, idleMotion, black, steady, lean, onReady }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <LoadFallback />;
  return (
    <Suspense fallback={<LoadFallback />}>
      <FbxBoundary fallback={<LoadFallback />} onError={() => setFailed(true)}>
        <OneMonster url={url} idleMotion={idleMotion} black={black} steady={steady} lean={lean} onReady={onReady} />
      </FbxBoundary>
    </Suspense>
  );
}

function ExpertOrFallback({ url, idleMotion, steady, lean, onReady }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <LoadFallback />;
  return (
    <Suspense fallback={<LoadFallback />}>
      <FbxBoundary fallback={<LoadFallback />} onError={() => setFailed(true)}>
        <OneExpertMonster url={url} idleMotion={idleMotion} steady={steady} lean={lean} onReady={onReady} />
      </FbxBoundary>
    </Suspense>
  );
}

/** `focus="expert"` = black Expert AI mesh; `03` = Harbor Tyrant for arenas. */
export default function MonsterScene({ focus = "03", idleMotion = true, steady = true, lean = false, onReady }) {
  const m = MONSTERS[focus] || MONSTERS["03"];
  const black = Boolean(m.black);
  const isLean = lean || black;
  const isExpertGlb = m.format === "glb";

  return (
    <>
      <ambientLight intensity={black ? 0.85 : 1.5} />
      <directionalLight position={[3, 7, 5]} intensity={black ? 1.45 : 1.9} color="#FFFFFF" />
      <directionalLight position={[-4, 3, 3]} intensity={black ? 0.55 : 0.95} color="#FFFFFF" />
      <hemisphereLight args={black ? ["#3a3834", "#0c0c0b", 0.85] : ["#FFFFFF", "#f2f0ea", 1]} />
      {isExpertGlb ? (
        <ExpertOrFallback url={m.url} idleMotion={idleMotion} steady={steady} lean={isLean} onReady={onReady} />
      ) : (
        <MonsterOrFallback
          url={m.url}
          idleMotion={idleMotion}
          black={black}
          steady={steady}
          lean={isLean}
          onReady={onReady}
        />
      )}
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
