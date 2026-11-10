import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

/** Always-visible Quest-like placeholder — never a blank canvas. */
export default function ProceduralHeadset({ float = true, drawProgress = 1, solid = 1 }) {
  const g = useRef();
  const edgeGeo = useMemo(() => {
    const geo = new THREE.BoxGeometry(1.1, 0.55, 0.7);
    return new THREE.EdgesGeometry(geo, 18);
  }, []);
  const drawGeo = useMemo(() => {
    const eg = edgeGeo.clone();
    const total = eg.attributes.position.count;
    const n = Math.max(2, Math.floor(total * Math.min(1, Math.max(0, drawProgress))));
    eg.setDrawRange(0, n);
    return eg;
  }, [edgeGeo, drawProgress]);

  useFrame((state) => {
    if (!g.current || !float) return;
    const mx = state.pointer?.x || 0;
    const my = state.pointer?.y || 0;
    g.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.35) * 0.28 + mx * 0.15;
    g.current.rotation.x = my * 0.08;
    g.current.position.y = Math.sin(state.clock.elapsedTime * 0.7) * 0.04;
  });

  const fill = Math.min(1, Math.max(0, solid));

  return (
    <group ref={g}>
      <lineSegments geometry={drawGeo}>
        <lineBasicMaterial color="#FF3B1D" />
      </lineSegments>
      <mesh scale={[1.1, 0.55, 0.7]}>
        <boxGeometry />
        <meshStandardMaterial
          color="#ECE9DF"
          transparent
          opacity={0.08 + fill * 0.9}
          roughness={0.5}
          metalness={0.2}
          emissive="#FF3B1D"
          emissiveIntensity={fill * 0.12}
        />
      </mesh>
      <mesh position={[-0.22, 0.02, 0.36]}>
        <circleGeometry args={[0.14, 24]} />
        <meshStandardMaterial color="#FF3B1D" emissive="#FF3B1D" emissiveIntensity={0.45 + fill * 0.7} />
      </mesh>
      <mesh position={[0.22, 0.02, 0.36]}>
        <circleGeometry args={[0.14, 24]} />
        <meshStandardMaterial color="#FF3B1D" emissive="#FF3B1D" emissiveIntensity={0.45 + fill * 0.7} />
      </mesh>
      <mesh position={[0, -0.05, -0.42]} rotation={[0.25, 0, 0]}>
        <torusGeometry args={[0.4, 0.035, 8, 28, Math.PI]} />
        <meshStandardMaterial color="#1E201B" />
      </mesh>
    </group>
  );
}
