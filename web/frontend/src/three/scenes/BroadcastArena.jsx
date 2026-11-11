import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html, PerspectiveCamera } from "@react-three/drei";

/** Cinematic auto-orbit around a stylized arena + player name. */
export default function BroadcastArena({ playerName = "PLAYER" }) {
  const cam = useRef();
  useFrame((state) => {
    const t = state.clock.elapsedTime * 0.25;
    if (cam.current) {
      cam.current.position.set(Math.cos(t) * 5.2, 2.2, Math.sin(t) * 5.2);
      cam.current.lookAt(0, 0.4, 0);
    }
  });

  return (
    <group>
      <PerspectiveCamera ref={cam} makeDefault fov={35} position={[5, 2.2, 5]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <ringGeometry args={[1.6, 2.4, 64]} />
        <meshStandardMaterial color="#1E201B" emissive="#121210" emissiveIntensity={0.15} />
      </mesh>
      <mesh position={[0, 0.6, 0]}>
        <cylinderGeometry args={[0.5, 0.7, 1.2, 6]} />
        <meshStandardMaterial color="#ECE9DF" flatShading />
      </mesh>
      <Html position={[0, 1.7, 0]} center style={{ pointerEvents: "none" }}>
        <p className="sf-mono whitespace-nowrap text-sm text-[var(--win-glow)]">{String(playerName).slice(0, 18)}</p>
      </Html>
    </group>
  );
}
