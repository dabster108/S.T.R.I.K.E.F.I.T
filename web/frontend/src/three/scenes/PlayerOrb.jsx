import { useRef } from "react";
import { useFrame } from "@react-three/fiber";

export default function PlayerOrb({ winRate = 0.5, top = false }) {
  const ref = useRef();
  const halo = useRef();
  useFrame((state, dt) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime;
    ref.current.rotation.x = Math.sin(t * 0.4) * 0.15;
    ref.current.rotation.y += dt * 0.35;
    if (halo.current) halo.current.rotation.z -= dt * 0.5;
  });
  const intensity = 0.15 + Math.min(1, Math.max(0, winRate)) * 0.7;
  return (
    <group>
      <mesh ref={ref}>
        <icosahedronGeometry args={[0.85, 1]} />
        <meshStandardMaterial color="#ECE9DF" emissive="#ECE9DF" emissiveIntensity={intensity} flatShading wireframe={false} />
      </mesh>
      {top && (
        <mesh ref={halo} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.15, 0.03, 8, 48]} />
          <meshStandardMaterial color="#ECE9DF" emissive="#ECE9DF" emissiveIntensity={0.8} />
        </mesh>
      )}
    </group>
  );
}
