import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

/** Scroll-scrubbed camera path that recaps arena → podium → field. */
export default function StoryRecap({ progress = 0 }) {
  const camTarget = useRef(new THREE.Vector3());
  const group = useRef();

  const path = useRef(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.2, 5),
      new THREE.Vector3(2.4, 1.6, 3),
      new THREE.Vector3(0, 2.2, 2),
      new THREE.Vector3(-2, 1.4, 4),
      new THREE.Vector3(0, 0.8, 6),
    ])
  );

  useFrame((state) => {
    const p = path.current.getPointAt(THREE.MathUtils.clamp(progress, 0, 1));
    state.camera.position.lerp(p, 0.08);
    camTarget.current.set(0, 0.4, 0);
    state.camera.lookAt(camTarget.current);
    if (group.current) group.current.rotation.y = progress * Math.PI * 0.5;
  });

  return (
    <group ref={group}>
      <mesh position={[-1.1, 0.5, 0]}>
        <boxGeometry args={[0.5, 1, 0.5]} />
        <meshStandardMaterial color="#ECE9DF" />
      </mesh>
      <mesh position={[0, 0.9, 0]}>
        <boxGeometry args={[0.5, 1.8, 0.5]} />
        <meshStandardMaterial color="#ECE9DF" emissive="#ECE9DF" emissiveIntensity={0.4} />
      </mesh>
      <mesh position={[1.1, 0.35, 0]}>
        <boxGeometry args={[0.5, 0.7, 0.5]} />
        <meshStandardMaterial color="#121210" emissive="#121210" emissiveIntensity={0.25} />
      </mesh>
      {Array.from({ length: 12 }, (_, i) => (
        <mesh key={i} position={[(i % 6) * 0.35 - 0.9, 0.2, Math.floor(i / 6) * 0.5 - 1.2]}>
          <boxGeometry args={[0.22, 0.3 + (i % 3) * 0.15, 0.22]} />
          <meshStandardMaterial color={i % 2 ? "#ECE9DF" : "#121210"} />
        </mesh>
      ))}
    </group>
  );
}
