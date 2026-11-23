import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { Bounds, Center, OrbitControls } from "@react-three/drei";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as THREE from "three";
import { normalizeModel, hardenMaterials } from "./normalizeModel.js";
import ProceduralHeadset from "./ProceduralHeadset.jsx";
import FbxBoundary from "./FbxBoundary.jsx";
import { HMD_FBX, HMD_GLB, HMD_TEX_BASE, withQuestDraco } from "./questAssets.js";
import { useUiStore } from "../store/ui.js";
import { getDeviceTier } from "../lib/deviceTier.js";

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

/**
 * Real Quest 2 (headset + controllers). Mouse/touch drag orbits the camera.
 * Scroll only nudges position gently when the user is not dragging.
 * Loads the ~0.8MB Draco GLB; the original FBX is kept as a fallback.
 */
function QuestModelGlb(props) {
  const gltf = useLoader(GLTFLoader, HMD_GLB, withQuestDraco);
  return <QuestModelCore model={gltf.scene} {...props} />;
}

function QuestModelFbx(props) {
  const fbx = useLoader(FBXLoader, HMD_FBX, (loader) => {
    loader.setResourcePath(TEX_BASE);
  });
  return <QuestModelCore model={fbx} {...props} />;
}

function QuestModelCore({ model, scrollLinked = true, draggingRef, lite = false }) {
  const slide = useRef();
  const smooth = useRef({ p: 0, x: 0, y: 0 });

  const root = useMemo(() => {
    const clone = model.clone(true);
    normalizeModel(clone);
    hardenMaterials(clone);
    applyLocalMaps(clone, lite);
    return clone;
  }, [model, lite]);

  useFrame((state, dt) => {
    if (!slide.current) return;
    const k = Math.min(1, dt * 3.2);
    const dragging = Boolean(draggingRef?.current);

    if (scrollLinked && !dragging) {
      const { scrollProgress, scrollVelocity } = useUiStore.getState();
      const kick = THREE.MathUtils.clamp(scrollVelocity * 0.0009, -0.12, 0.12);
      smooth.current.p += (scrollProgress - smooth.current.p) * Math.min(1, dt * 2.4);
      const p = smooth.current.p;
      const targetX = Math.sin((p + kick) * Math.PI * 1.15) * -0.55;
      const targetY = Math.sin(p * Math.PI) * 0.1 + Math.sin(state.clock.elapsedTime * 0.7) * 0.025;
      smooth.current.x += (targetX - smooth.current.x) * k;
      smooth.current.y += (targetY - smooth.current.y) * k;
      slide.current.position.set(smooth.current.x, smooth.current.y, Math.sin(p * Math.PI) * -0.12);
    } else if (!dragging) {
      slide.current.position.y = Math.sin(state.clock.elapsedTime * 0.65) * 0.03;
    }
  });

  return (
    <group ref={slide}>
      <Center>
        <primitive object={root} />
        <BlueLensGlow lite={lite} />
      </Center>
    </group>
  );
}

/** Meta Quest 2 — same real headset; drag with mouse to swing / orbit. */
export default function QuestScene({ scrollLinked = true }) {
  // glb (fast) -> fbx (original) -> procedural, so the stage is never empty.
  const [mode, setMode] = useState("glb");
  const { gl } = useThree();
  const tier = getDeviceTier();
  const lite = tier !== "high";
  const draggingRef = useRef(false);

  useEffect(() => {
    gl.domElement.style.touchAction = "none";
    gl.domElement.style.cursor = "grab";
    const onDown = () => {
      draggingRef.current = true;
      gl.domElement.style.cursor = "grabbing";
    };
    const onUp = () => {
      draggingRef.current = false;
      gl.domElement.style.cursor = "grab";
    };
    gl.domElement.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    return () => {
      gl.domElement.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
    };
  }, [gl]);

  return (
    <>
      <ambientLight intensity={1.2} />
      <directionalLight position={[4, 6, 5]} intensity={1.35} color="#ffffff" />
      {!lite && <directionalLight position={[-5, 3, 2]} intensity={0.7} color="#ffffff" />}
      <hemisphereLight args={["#ffffff", "#f4f4f2", 0.95]} />
      <Suspense fallback={<ProceduralHeadset solid={0.9} />}>
        {mode === "proc" ? (
          <ProceduralHeadset solid={1} />
        ) : (
          <FbxBoundary
            key={mode}
            fallback={<ProceduralHeadset solid={1} />}
            onError={() => setMode((m) => (m === "glb" ? "fbx" : "proc"))}
          >
            <Bounds fit margin={1.25}>
              {mode === "glb" ? (
                <QuestModelGlb scrollLinked={scrollLinked} draggingRef={draggingRef} lite={lite} />
              ) : (
                <QuestModelFbx scrollLinked={scrollLinked} draggingRef={draggingRef} lite={lite} />
              )}
            </Bounds>
          </FbxBoundary>
        )}
      </Suspense>
      <OrbitControls
        makeDefault
        enablePan={false}
        enableZoom={false}
        enableDamping
        dampingFactor={0.08}
        rotateSpeed={0.85}
        maxPolarAngle={Math.PI * 0.72}
        minPolarAngle={Math.PI * 0.28}
        target={[0, 0.05, 0]}
      />
    </>
  );
}
