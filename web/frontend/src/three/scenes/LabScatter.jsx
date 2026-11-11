import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";

/** Thesis Lab scatter — Points of research variables. */
export default function LabScatter({ points = [] }) {
  const ref = useRef();
  const [brush, setBrush] = useState(null);
  const { positions, count } = useMemo(() => {
    const src = points.length
      ? points
      : Array.from({ length: 120 }, () => ({
          x: (Math.random() - 0.5) * 4,
          y: (Math.random() - 0.5) * 2.4,
          z: (Math.random() - 0.5) * 4,
        }));
    const arr = new Float32Array(src.length * 3);
    src.forEach((p, i) => {
      arr[i * 3] = Number(p.x) || 0;
      arr[i * 3 + 1] = Number(p.y) || 0;
      arr[i * 3 + 2] = Number(p.z) || 0;
    });
    return { positions: arr, count: src.length };
  }, [points]);

  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.08;
  });

  return (
    <group
      ref={ref}
      onPointerMove={(e) => {
        e.stopPropagation();
        setBrush({ x: e.point.x.toFixed(2), y: e.point.y.toFixed(2) });
      }}
      onPointerOut={() => setBrush(null)}
    >
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial color="#C8F03C" size={0.05} sizeAttenuation />
      </points>
      <axesHelper args={[2.2]} />
      <Html position={[-2.4, 1.4, 0]} style={{ pointerEvents: "none" }}>
        <span className="sf-mono text-[10px] text-[var(--ink-3)]">X · SCORE</span>
      </Html>
      <Html position={[0, 1.6, 0]} style={{ pointerEvents: "none" }}>
        <span className="sf-mono text-[10px] text-[var(--ink-3)]">Y · WIN%</span>
      </Html>
      {brush && (
        <Html center>
          <span className="sf-mono rounded bg-[var(--night)] px-2 py-1 text-[10px] text-[var(--strike)]">
            {brush.x}, {brush.y}
          </span>
        </Html>
      )}
      <mesh visible={false}>
        <boxGeometry args={[0.01, 0.01, 0.01]} />
        <meshBasicMaterial />
      </mesh>
      {/* silence unused THREE import tree-shake risk */}
      <group userData={{ THREE: !!THREE }} />
    </group>
  );
}
