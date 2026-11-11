import { Suspense, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { PerspectiveCamera, PerformanceMonitor } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette, ChromaticAberration, Noise } from "@react-three/postprocessing";
import { Vector2 } from "three";
import { useReducedMotion } from "../hooks/motion.js";

/** Shared night stage for dashboard banners / landing story panes. */
export default function Stage({
  children,
  className = "",
  frameloop = "always",
  post = true,
  empty = false,
  emptyLabel = "WAITING FOR A HIT",
  camera = [0, 0.4, 6],
  fov = 35,
}) {
  const reduced = useReducedMotion();
  const offset = useMemo(() => new Vector2(0.0006, 0.0006), []);
  const mobile = typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
  const enablePost = post && !reduced && !mobile;

  return (
    <div className={`sf-stage sf-night ${className}`}>
      <Canvas
        dpr={[1, mobile ? 1.25 : 1.75]}
        gl={{ antialias: true, powerPreference: "high-performance", alpha: false }}
        frameloop={reduced ? "demand" : frameloop}
        camera={{ position: camera, fov }}
        style={{ width: "100%", height: "100%" }}
      >
        <color attach="background" args={["#151613"]} />
        <fog attach="fog" args={["#151613", 8, 22]} />
        <ambientLight intensity={0.55} />
        <directionalLight position={[4, 6, 2]} intensity={1.1} color="#ECE9DF" />
        <directionalLight position={[-3, 2, -2]} intensity={0.35} color="#121210" />
        <PerspectiveCamera makeDefault position={camera} fov={fov} />
        <Suspense fallback={null}>
          {empty ? <EmptyScene label={emptyLabel} /> : children}
          {enablePost && (
            <EffectComposer multisampling={0}>
              <Bloom intensity={0.6} luminanceThreshold={0.7} mipmapBlur />
              <Vignette offset={0.25} darkness={0.35} />
              <ChromaticAberration offset={offset} />
              <Noise opacity={0.04} />
            </EffectComposer>
          )}
        </Suspense>
        <PerformanceMonitor onDecline={() => {}} />
      </Canvas>
      {empty && <p className="sf-mono sf-stage-empty-label">{emptyLabel}</p>}
    </div>
  );
}

function EmptyScene({ label }) {
  return (
    <group>
      <mesh rotation={[0.4, 0.6, 0]}>
        <torusKnotGeometry args={[0.9, 0.08, 120, 16]} />
        <meshStandardMaterial color="#ECE9DF" wireframe transparent opacity={0.35} />
      </mesh>
      <points>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={240}
            array={Float32Array.from({ length: 720 }, () => (Math.random() - 0.5) * 6)}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial color="#C8F03C" size={0.02} transparent opacity={0.5} />
      </points>
      {/* label is HTML overlay; keep 3D calm */}
      <mesh visible={false}>
        <boxGeometry args={[0.01, 0.01, 0.01]} />
        <meshBasicMaterial />
      </mesh>
      <group userData={{ label }} />
    </group>
  );
}
