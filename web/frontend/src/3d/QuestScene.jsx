import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { Bounds, Center, OrbitControls } from "@react-three/drei";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import * as THREE from "three";
import { normalizeModel, hardenMaterials } from "./normalizeModel.js";
import ProceduralHeadset from "./ProceduralHeadset.jsx";
import { useUiStore } from "../store/ui.js";

/** Same FBX as `_SourceDownloads/Models/oculus-quest-2`. */
const HMD_FBX = "/models-src/oculus-quest-2/Oculus%20quest%202_uv.fbx";
const TEX_BASE = "/models-src/oculus-quest-2/textures/";

const TEX_CACHE = new Map();

function tex(file, srgb) {
  const key = `${file}|${srgb}`;
  if (TEX_CACHE.has(key)) return TEX_CACHE.get(key);
  const t = new THREE.TextureLoader().load(`${TEX_BASE}${encodeURIComponent(file)}`);
  t.flipY = false;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  TEX_CACHE.set(key, t);
  return t;
}

function applyLocalMaps(root) {
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    const name = (obj.name || "").toLowerCase();
    const isCtrl = name.includes("control");
    const isLens = /lens|eye|glass|screen|display/i.test(name);
    const p = isCtrl ? "Oculus quest 2_uv_Controllers_" : "Oculus quest 2_uv_Headset_";

    const mat = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      map: tex(`${p}BaseColor.png`, true),
      normalMap: tex(`${p}Normal.png`, false),
      roughnessMap: tex(`${p}Roughness.png`, false),
      metalnessMap: tex(`${p}Metallic.png`, false),
      metalness: isLens ? 0.05 : 0.2,
      roughness: isLens ? 0.16 : 0.5,
      side: THREE.DoubleSide,
    });

    if (!isCtrl) {
      mat.emissiveMap = tex(`${p}Emissive.png`, true);
      mat.emissive = new THREE.Color(isLens ? "#3BA7FF" : "#ffffff");
      mat.emissiveIntensity = isLens ? 1.4 : 0.3;
    }

    obj.material = mat;
  });
}

function BlueLensGlow() {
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
 * Scroll-scrubbed slide: headset drifts left ↔ right while yawing,
 * like a product turntable synced to page scroll.
 */
function QuestModel({ scrollLinked = true }) {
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
    applyLocalMaps(clone);
    return clone;
  }, [fbx]);

  useFrame((state, dt) => {
    if (!slide.current || !spin.current) return;
    const k = Math.min(1, dt * 3.2);

    if (scrollLinked) {
      // Ease progress; velocity adds a short kick so slides feel alive while scrolling.
      const kick = THREE.MathUtils.clamp(velocity * 0.0009, -0.12, 0.12);
      smooth.current.p += (progress - smooth.current.p) * Math.min(1, dt * 2.4);

      const p = smooth.current.p;
      // Full sweep: start right → cross left mid-page → settle slightly right again.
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
          <BlueLensGlow />
        </Center>
      </group>
    </group>
  );
}

/** Meta Quest 2 — headset + controllers, scroll-driven slide, no stage chrome. */
export default function QuestScene({ scrollLinked = true }) {
  const [failed, setFailed] = useState(false);
  const { gl } = useThree();

  useEffect(() => {
    gl.domElement.style.touchAction = "none";
  }, [gl]);

  return (
    <>
      <ambientLight intensity={1.4} />
      <directionalLight position={[4, 6, 5]} intensity={1.5} color="#ffffff" />
      <directionalLight position={[-5, 3, 2]} intensity={0.8} color="#ffffff" />
      <directionalLight position={[0, 2, -3]} intensity={0.45} color="#cfe9ff" />
      <hemisphereLight args={["#ffffff", "#f4f4f2", 1]} />
      <Suspense fallback={<ProceduralHeadset solid={0.9} />}>
        {failed ? (
          <ProceduralHeadset solid={1} />
        ) : (
          <ErrorBoundary onError={() => setFailed(true)}>
            {/* No `observe` — continuous refit would cancel the scroll slide. */}
            <Bounds fit margin={1.25}>
              <QuestModel scrollLinked={scrollLinked} />
            </Bounds>
          </ErrorBoundary>
        )}
      </Suspense>
      <OrbitControls makeDefault enablePan={false} enableZoom={false} maxPolarAngle={Math.PI * 0.65} minPolarAngle={Math.PI * 0.25} />
    </>
  );
}

function ErrorBoundary({ children, onError }) {
  const [err, setErr] = useState(false);
  if (err) return <ProceduralHeadset solid={1} />;
  return (
    <Suspense fallback={<ProceduralHeadset solid={0.5} />}>
      <FailProbe
        onFail={() => {
          setErr(true);
          onError?.();
        }}
      />
      {children}
    </Suspense>
  );
}

function FailProbe({ onFail }) {
  useEffect(() => {
    const t = setTimeout(() => {}, 12000);
    return () => clearTimeout(t);
  }, [onFail]);
  return null;
}
