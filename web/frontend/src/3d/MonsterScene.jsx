import { Component, Suspense, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import * as THREE from "three";
import { buildGuardian } from "./monsterRig.js";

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
    url: `${EXECUTIONER}?role=expert`,
    levelKey: "Hard",
    black: true,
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

function OneMonster({ url, idleMotion = true, black = false, steady = true }) {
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

  useFrame((s, dt) => {
    built.mixer?.update(dt);
    if (!g.current || !idleMotion) return;
    if (steady) {
      g.current.position.y = Math.sin(s.clock.elapsedTime * 0.9) * 0.025;
      g.current.rotation.y = -0.35;
      return;
    }
    // Expert / showcase — slow spin + L/R sway (previous behaviour).
    g.current.rotation.y += dt * 0.38;
    const sway = Math.sin((s.clock.elapsedTime * Math.PI * 2) / 7) * 0.22;
    g.current.position.x += (sway - g.current.position.x) * Math.min(1, dt * 2);
    g.current.position.y = Math.sin(s.clock.elapsedTime * 0.55) * 0.04;
  });

  return (
    <group ref={g}>
      <primitive object={built.root} />
      <FrameMeshes object={built.root} padding={black ? 1.2 : 1.35} />
    </group>
  );
}

class LoadBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { err: false };
  }
  static getDerivedStateFromError() {
    return { err: true };
  }
  componentDidCatch() {
    this.props.onError?.();
  }
  render() {
    if (this.state.err) return <LoadFallback />;
    return this.props.children;
  }
}

function MonsterOrFallback({ url, idleMotion, black, steady }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <LoadFallback />;
  return (
    <Suspense fallback={<LoadFallback />}>
      <LoadBoundary onError={() => setFailed(true)}>
        <OneMonster url={url} idleMotion={idleMotion} black={black} steady={steady} />
      </LoadBoundary>
    </Suspense>
  );
}

/** `focus="expert"` = black Expert AI mesh; `03` = Harbor Tyrant for arenas. */
export default function MonsterScene({ focus = "03", idleMotion = true, steady = true }) {
  const m = MONSTERS[focus] || MONSTERS["03"];
  const black = Boolean(m.black);
  return (
    <>
      <ambientLight intensity={black ? 0.85 : 1.85} />
      <directionalLight position={[3, 7, 5]} intensity={black ? 1.6 : 2.2} color="#FFFFFF" />
      <directionalLight position={[-4, 3, 3]} intensity={black ? 0.7 : 1.25} color="#FFFFFF" />
      <directionalLight position={[0, 4, -4]} intensity={black ? 1.1 : 0.7} color="#121210" />
      <hemisphereLight args={black ? ["#3a3834", "#0c0c0b", 0.85] : ["#FFFFFF", "#f2f0ea", 1.1]} />
      <MonsterOrFallback url={m.url} idleMotion={idleMotion} black={black} steady={steady} />
      <OrbitControls enablePan={false} enableZoom={false} minDistance={1.2} maxDistance={8} target={[0, 0.9, 0]} makeDefault />
    </>
  );
}
