import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import QuestScene from "../../3d/QuestScene.jsx";
import ProceduralHeadset from "../../3d/ProceduralHeadset.jsx";

/** Real Meta Quest 2 (FBX + maps) for the Overview stage — idle spin, not scroll-linked. */
export default function OverviewHeadset() {
  return (
    <Canvas
      className="h-full w-full"
      dpr={[1, 1.6]}
      camera={{ position: [0.2, 0.35, 3.1], fov: 32 }}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
      onCreated={({ gl }) => gl.setClearColor(0x151613, 1)}
    >
      <color attach="background" args={["#151613"]} />
      <fog attach="fog" args={["#151613", 6, 14]} />
      <Suspense
        fallback={
          <group position={[0, 0, 0]}>
            <ambientLight intensity={0.8} />
            <ProceduralHeadset solid={0.85} />
          </group>
        }
      >
        <QuestScene scrollLinked={false} />
      </Suspense>
      <points>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={90}
            array={Float32Array.from({ length: 270 }, () => (Math.random() - 0.5) * 6)}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial color="#ECE9DF" size={0.012} transparent opacity={0.35} />
      </points>
    </Canvas>
  );
}
