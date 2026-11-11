import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import * as THREE from "three";
import { buildGuardian } from "./monsterRig.js";
import FbxBoundary from "./FbxBoundary.jsx";
import LazyCanvas from "./LazyCanvas.jsx";
import { ARENA_PRIORITY, enqueueArenaLoad } from "./arenaLoadQueue.js";
import { MONSTER_IMAGES } from "../lib/monsters.js";

/**
 * Arena circles: L1/L2 Mixamo · L3 = Ch25 (different from the black Harbor Tyrant hero mesh).
 * Portrait paints immediately; FBX upgrades through a one-at-a-time queue.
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
    const dist = (max / (2 * Math.tan(fov / 2))) * 1.12;
    camera.position.set(center.x + dist * 0.08, center.y + dist * 0.015, center.z + dist);
    camera.lookAt(center);
    camera.updateProjectionMatrix();
    invalidate();
  }, [object, camera, invalidate]);
  return null;
}

function fixTextureUrls(loader) {
  loader.manager.setURLModifier((u) => {
    const file = u.split("/").pop() || "";
    if (/^Zyklus1_Zeile6_/i.test(file)) return `/models-src/monsters/${file}`;
    return u;
  });
}

function Guardian({ level, onReady }) {
  const url = URLS[level] || URLS.Easy;
  const fbx = useLoader(FBXLoader, url, fixTextureUrls);
  const built = useMemo(
    () => buildGuardian(fbx, { black: false, targetHeight: 1.72, forceFightStance: true }),
    [fbx]
  );
  const g = useRef();

  useLayoutEffect(() => {
    onReady?.();
    const root = built.root;
    return () => {
      root.parent?.remove(root);
    };
  }, [built, onReady]);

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

function ArenaClear({ solid }) {
  const { gl, scene } = useThree();
  useEffect(() => {
    if (solid) {
      scene.background = new THREE.Color("#ffffff");
      gl.setClearColor(0xffffff, 1);
    } else {
      scene.background = null;
      gl.setClearColor(0xffffff, 0);
    }
    gl.domElement.style.background = solid ? "#ffffff" : "transparent";
  }, [solid, gl, scene]);
  return null;
}

function DeferredGuardian({ level, onReady }) {
  const [go, setGo] = useState(false);
  const release = useRef(null);

  useEffect(() => {
    let cancelled = false;
    enqueueArenaLoad(
      () =>
        new Promise((resolve) => {
          if (cancelled) {
            resolve();
            return;
          }
          release.current = resolve;
          setGo(true);
        }),
      ARENA_PRIORITY[level] || 0
    );
    return () => {
      cancelled = true;
      release.current?.();
      release.current = null;
    };
  }, [level]);

  const handleReady = () => {
    onReady?.();
    release.current?.();
    release.current = null;
  };

  if (!go) return null;
  return <Guardian level={level} onReady={handleReady} />;
}

function ArenaPortrait({ level }) {
  const img = MONSTER_IMAGES[level] || MONSTER_IMAGES.Easy;
  return (
    <picture className="sf-arena-portrait">
      <source type="image/avif" srcSet={`${img.avif[480]} 480w, ${img.avif[960]} 960w`} sizes="220px" />
      <source type="image/webp" srcSet={`${img.webp[480]} 480w, ${img.webp[960]} 960w`} sizes="220px" />
      <img src={img.webp[480]} alt="" width={img.width} height={img.height} decoding="async" draggable={false} />
    </picture>
  );
}

/**
 * Instant Unity portrait + queued FBX upgrade. Drag to orbit once the mesh is in.
 */
export default function ArenaCircle({ level = "Easy", className = "" }) {
  const [modelReady, setModelReady] = useState(false);

  return (
    <div className={`sf-arena-circle ${className} ${modelReady ? "is-model-ready" : ""}`}>
      <ArenaPortrait level={level} />
      <LazyCanvas
        className={`sf-arena-circle-canvas ${modelReady ? "is-solid" : "is-ghost"}`}
        dpr={[1, 1.15]}
        rootMargin="180px 0px"
        camera={{ position: [0.2, 1, 3.2], fov: 32 }}
        transparent
      >
        <ArenaClear solid={modelReady} />
        <ambientLight intensity={1.85} />
        <directionalLight position={[3, 6, 4]} intensity={2.15} />
        <directionalLight position={[-3, 2, 2]} intensity={0.9} />
        <directionalLight position={[0, 3, -3]} intensity={0.35} color="#121210" />
        <hemisphereLight args={["#ffffff", "#f0eee8", 1.05]} />
        <Suspense fallback={null}>
          <FbxBoundary fallback={null}>
            <DeferredGuardian level={level} onReady={() => setModelReady(true)} />
          </FbxBoundary>
        </Suspense>
        <OrbitControls enablePan={false} enableZoom={false} target={[0, 0.7, 0]} makeDefault />
      </LazyCanvas>
    </div>
  );
}
