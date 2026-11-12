import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { Bounds, Center, OrbitControls } from "@react-three/drei";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import * as THREE from "three";
import { normalizeModel, hardenMaterials } from "./normalizeModel.js";
import ProceduralHeadset from "./ProceduralHeadset.jsx";
import FbxBoundary from "./FbxBoundary.jsx";
import { HMD_FBX, HMD_TEX_BASE } from "./questAssets.js";
import { useUiStore } from "../store/ui.js";
import { getDeviceTier, whenIdle } from "../lib/deviceTier.js";

const TEX_BASE = HMD_TEX_BASE;
const TEX_CACHE = new Map();

function tex(file, srgb) {
  const key = `${file}|${srgb}`;
  if (TEX_CACHE.has(key)) return TEX_CACHE.get(key);
  const t = new THREE.TextureLoader().load(`${TEX_BASE}${file}`);
  t.flipY = false;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = getDeviceTier() === "high" ? 4 : 1;
  TEX_CACHE.set(key, t);
  return t;
}

function applyLocalMaps(root, lite) {
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    const name = (obj.name || "").toLowerCase();
    const isCtrl = name.includes("control");
    const isLens = /lens|eye|glass|screen|display/i.test(name);
    const p = isCtrl ? "q2_Controllers_" : "q2_Headset_";

    const mat = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      map: tex(`${p}BaseColor.png`, true),
      // Mid/low: skip extra maps — biggest GPU upload win after the FBX itself.
      roughnessMap: lite ? null : tex(`${p}Roughness.png`, false),
      metalnessMap: lite ? null : tex(`${p}Metallic.png`, false),
      metalness: isLens ? 0.05 : 0.2,
      roughness: isLens ? 0.16 : 0.5,
      side: THREE.FrontSide,
    });

    if (!isCtrl && !lite) {
      mat.emissiveMap = tex(`${p}Emissive.png`, true);
      mat.emissive = new THREE.Color(isLens ? "#3BA7FF" : "#ffffff");
      mat.emissiveIntensity = isLens ? 1.4 : 0.3;
    } else if (isLens) {
      mat.emissive = new THREE.Color("#3BA7FF");
      mat.emissiveIntensity = 0.9;
    }

    obj.material = mat;
    obj.castShadow = false;
    obj.receiveShadow = false;
    obj.frustumCulled = true;
  });
}

function BlueLensGlow({ lite }) {
  if (lite) {
    return (
      <pointLight color="#3BA7FF" intensity={1.6} distance={1.4} decay={2} position={[0, 0.08, 0.35]} />
    );
  }
  return (
    <group position={[0, 0.06, 0.28]}>
      <pointLight color="#3BA7FF" intensity={2.2} distance={1.6} decay={2} position={[-0.16, 0.02, 0.1]} />
      <pointLight color="#7AD4FF" intensity={1.8} distance={1.6} decay={2} position={[0.16, 0.02, 0.1]} />
      <mesh position={[0, 0.02, 0.04]}>
        <sphereGeometry args={[0.2, 16, 12]} />
        <meshBasicMaterial color="#3BA7FF" transparent opacity={0.22} depthWrite={false} />
      </mesh>
    </group>
  );
}

function QuestModel({ scrollLinked = true, lite = false }) {
  const fbx = useLoader(FBXLoader, HMD_FBX, (loader) => {
    loader.setResourcePath(TEX_BASE);
  });
  const slide = useRef();
  const spin = useRef();
  const progress = useUiStore((s) => s.scrollProgress);
  const velocity = useUiStore((s) => s.scrollVelocity);
  const smooth = useRef({ p: 0, x: 0, y: 0, ry: -0.55, rx: 0.18, rz: 0 });

  const root = useMemo(() => {
    const clone = fbx.clone(true);
    normalizeModel(clone);
    hardenMaterials(clone);
    applyLocalMaps(clone, lite);
    return clone;
  }, [fbx, lite]);

  useFrame((state, dt) => {
    if (!slide.current || !spin.current) return;
    const k = Math.min(1, dt * 3.2);

    if (scrollLinked) {
      const kick = THREE.MathUtils.clamp(velocity * 0.0009, -0.12, 0.12);
      smooth.current.p += (progress - smooth.current.p) * Math.min(1, dt * 2.4);

      const p = smooth.current.p;
      const targetX = Math.sin((p + kick) * Math.PI * 1.15) * -1.55;
      const targetY = Math.sin(p * Math.PI) * 0.18 + Math.sin(state.clock.elapsedTime * 0.7) * 0.025;
      const targetRy = -0.55 + p * Math.PI * 1.15 + kick * 0.8;
      const targetRx = 0.12 + Math.sin(p * Math.PI) * 0.22;
      const targetRz = Math.sin(p * Math.PI * 2) * 0.08;

      smooth.current.x += (targetX - smooth.current.x) * k;
      smooth.current.y += (targetY - smooth.current.y) * k;
      smooth.current.ry += (targetRy - smooth.current.ry) * k;
      smooth.current.rx += (targetRx - smooth.current.rx) * k;
      smooth.current.rz += (targetRz - smooth.current.rz) * k;

      slide.current.position.set(smooth.current.x, smooth.current.y, Math.sin(p * Math.PI) * -0.35);
      spin.current.rotation.set(smooth.current.rx, smooth.current.ry, smooth.current.rz);
    } else {
      spin.current.rotation.y += dt * 0.22;
      slide.current.position.y = Math.sin(state.clock.elapsedTime * 0.65) * 0.03;
    }
  });

  return (
    <group ref={slide}>
      <group ref={spin}>
        <Center>
          <primitive object={root} />
          <BlueLensGlow lite={lite} />
        </Center>
      </group>
    </group>
  );
}

/** Meta Quest 2 — procedural first, FBX after idle so new devices don't hitch on load. */
export default function QuestScene({ scrollLinked = true }) {
  const [failed, setFailed] = useState(false);
  const [allowFbx, setAllowFbx] = useState(false);
  const { gl } = useThree();
  const tier = getDeviceTier();
  const lite = tier !== "high";

  useEffect(() => {
    gl.domElement.style.touchAction = "none";
  }, [gl]);

  useEffect(() => {
    // Let the hero UI paint with a light procedural headset, then swap in the FBX.
    return whenIdle(() => setAllowFbx(true), tier === "low" ? 2800 : 900);
  }, [tier]);

  const showFbx = allowFbx && !failed;

  return (
    <>
      <ambientLight intensity={1.2} />
      <directionalLight position={[4, 6, 5]} intensity={1.35} color="#ffffff" />
      {!lite && <directionalLight position={[-5, 3, 2]} intensity={0.7} color="#ffffff" />}
      <hemisphereLight args={["#ffffff", "#f4f4f2", 0.95]} />
      <Suspense fallback={<ProceduralHeadset solid={1} />}>
        {showFbx ? (
          <FbxBoundary fallback={<ProceduralHeadset solid={1} />} onError={() => setFailed(true)}>
            <Bounds fit margin={1.25}>
              <QuestModel scrollLinked={scrollLinked} lite={lite} />
            </Bounds>
          </FbxBoundary>
        ) : (
          <ProceduralHeadset solid={1} />
        )}
      </Suspense>
      {/* Orbit only when not scroll-driven — otherwise it fights Lenis and costs input work. */}
      {!scrollLinked && (
        <OrbitControls makeDefault enablePan={false} enableZoom={false} maxPolarAngle={Math.PI * 0.65} minPolarAngle={Math.PI * 0.25} />
      )}
    </>
  );
}
