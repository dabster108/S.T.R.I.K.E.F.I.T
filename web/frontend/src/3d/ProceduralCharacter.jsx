import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { poses } from "./poses.js";
import { useEffect } from "react";

/** Stylized fighter — used because no player body FBX exists on disk. */
export default function ProceduralCharacter({ pose = "idle", accent = "#ECE9DF" }) {
  const root = useRef();
  const armL = useRef();
  const armR = useRef();

  useEffect(() => {
    if (!root.current) return undefined;
    const idle = poses.breathe(root.current);
    let action;
    if (pose === "jab") action = poses.jab(armR.current);
    if (pose === "cross") action = poses.cross(armL.current);
    if (pose === "hook") action = poses.hook(armR.current);
    return () => {
      idle?.kill();
      action?.kill();
    };
  }, [pose]);

  useFrame((s) => {
    if (root.current && pose === "idle") root.current.rotation.y = Math.sin(s.clock.elapsedTime * 0.4) * 0.1;
  });

  return (
    <group ref={root}>
      <mesh position={[0, 0.95, 0]}>
        <capsuleGeometry args={[0.22, 0.55, 6, 12]} />
        <meshStandardMaterial color="#ECE9DF" />
      </mesh>
      <mesh position={[0, 1.45, 0]}>
        <sphereGeometry args={[0.18, 16, 16]} />
        <meshStandardMaterial color="#ECE9DF" />
      </mesh>
      <group ref={armR} position={[0.32, 1.1, 0]}>
        <mesh rotation={[0, 0, -0.4]} position={[0.2, 0, 0]}>
          <capsuleGeometry args={[0.06, 0.35, 4, 8]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.25} />
        </mesh>
      </group>
      <group ref={armL} position={[-0.32, 1.1, 0]}>
        <mesh rotation={[0, 0, 0.4]} position={[-0.2, 0, 0]}>
          <capsuleGeometry args={[0.06, 0.35, 4, 8]} />
          <meshStandardMaterial color="#ECE9DF" />
        </mesh>
      </group>
      <mesh position={[0.12, 0.35, 0]}>
        <capsuleGeometry args={[0.08, 0.4, 4, 8]} />
        <meshStandardMaterial color="#1E201B" />
      </mesh>
      <mesh position={[-0.12, 0.35, 0]}>
        <capsuleGeometry args={[0.08, 0.4, 4, 8]} />
        <meshStandardMaterial color="#1E201B" />
      </mesh>
    </group>
  );
}
