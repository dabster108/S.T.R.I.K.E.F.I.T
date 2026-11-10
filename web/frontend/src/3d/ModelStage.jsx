import { Suspense, useMemo, useState } from "react";
import { View, PerspectiveCamera, ContactShadows, Environment, PerformanceMonitor } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette, ChromaticAberration, Noise } from "@react-three/postprocessing";
import { Vector2 } from "three";
import { useReducedMotion } from "../hooks/motion.js";

export default function ModelStage({
  children,
  className = "",
  height = "min(48vw, 360px)",
  post = true,
  label = "LOADING MODEL",
}) {
  const reduced = useReducedMotion();
  const [pct, setPct] = useState(0);
  const offset = useMemo(() => new Vector2(0.0006, 0.0006), []);
  const mobile = typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
  const enablePost = post && !reduced && !mobile;

  return (
    <div
      className={`sf-stage-banner relative overflow-hidden rounded-[var(--radius-l)] border border-[var(--border)] bg-[var(--night)] ${className}`}
      style={{ height }}
    >
      <View className="sf-stage-view absolute inset-0 h-full w-full">
        <color attach="background" args={["#151613"]} />
        <fog attach="fog" args={["#151613", 6, 18]} />
        <ambientLight intensity={0.65} />
        <directionalLight position={[4, 6, 2]} intensity={1.15} color="#ECE9DF" />
        <directionalLight position={[-3, 2, -2]} intensity={0.45} color="#C8F03C" />
        <PerspectiveCamera makeDefault position={[0, 0.4, 4]} fov={35} />
        <Suspense fallback={<LoaderLabel pct={pct} setPct={setPct} label={label} />}>
          {children}
          <ContactShadows opacity={0.35} scale={8} blur={2.2} far={4} color="#000" />
          <Environment preset="studio" environmentIntensity={0.35} />
          {enablePost && (
            <EffectComposer multisampling={0}>
              <Bloom intensity={0.55} luminanceThreshold={0.72} mipmapBlur />
              <Vignette offset={0.25} darkness={0.35} />
              <ChromaticAberration offset={offset} />
              <Noise opacity={0.035} />
            </EffectComposer>
          )}
        </Suspense>
        <PerformanceMonitor onDecline={() => {}} />
      </View>
    </div>
  );
}

function LoaderLabel({ pct, setPct, label }) {
  useMemo(() => {
    let n = 0;
    const id = setInterval(() => {
      n = Math.min(100, n + 7);
      setPct(n);
      if (n >= 100) clearInterval(id);
    }, 40);
    return () => clearInterval(id);
  }, [setPct]);
  return (
    <group>
      <mesh>
        <boxGeometry args={[0.01, 0.01, 0.01]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>
    </group>
  );
}

export function ModelLoaderOverlay({ pct = 0, label = "LOADING MODEL" }) {
  return (
    <p className="sf-mono pointer-events-none absolute inset-x-0 bottom-4 text-center text-[var(--win-glow)]">
      {label} {String(pct).padStart(3, "0")}%
    </p>
  );
}
