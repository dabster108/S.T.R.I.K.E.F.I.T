import { Suspense, useMemo } from "react";
import { View, PerspectiveCamera, PerformanceMonitor } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette, ChromaticAberration, Noise } from "@react-three/postprocessing";
import { Vector2 } from "three";
import { useReducedMotion } from "../hooks/motion.js";

/** Night stage panel that tunnels into the app-shell GlobalCanvas via drei <View>. */
export default function StageBanner({
  empty = false,
  emptyLabel = "WAITING FOR A HIT",
  children,
  className = "",
  height = "min(48vw, 360px)",
  post = true,
  camera = [0, 0.25, 4.6],
  fov = 38,
}) {
  const reduced = useReducedMotion();
  const offset = useMemo(() => new Vector2(0.0006, 0.0006), []);
  const mobile = typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
  const enablePost = post && !reduced && !mobile && !empty;

  return (
    <div
      className={`sf-stage-banner relative mb-6 overflow-hidden rounded-[var(--radius-l)] border border-[var(--border)] bg-[var(--night)] ${className}`}
      style={{ height }}
    >
      <View className="sf-stage-view absolute inset-0 h-full w-full" style={{ touchAction: "none" }}>
        <color attach="background" args={["#151613"]} />
        <fog attach="fog" args={["#151613", 8, 22]} />
        <ambientLight intensity={0.55} />
        <directionalLight position={[4, 6, 2]} intensity={1.1} color="#ECE9DF" />
        <directionalLight position={[-3, 2, -2]} intensity={0.35} color="#8F8D82" />
        <PerspectiveCamera makeDefault position={camera} fov={fov} />
        <Suspense fallback={null}>
          {empty ? <EmptyScene /> : children}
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
      </View>
      {empty && (
        <p className="sf-mono sf-stage-empty-label pointer-events-none absolute inset-x-0 bottom-4 text-center text-[var(--ink-3)]">
          {emptyLabel}
        </p>
      )}
    </div>
  );
}

function EmptyScene() {
  return (
    <group>
      <mesh rotation={[0.4, 0.6, 0]} scale={1.35}>
        <torusKnotGeometry args={[1.15, 0.11, 120, 16]} />
        <meshStandardMaterial color="#ECE9DF" wireframe transparent opacity={0.42} />
      </mesh>
      <points>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={160}
            array={Float32Array.from({ length: 480 }, () => (Math.random() - 0.5) * 6)}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial color="#ECE9DF" size={0.02} transparent opacity={0.45} />
      </points>
    </group>
  );
}
