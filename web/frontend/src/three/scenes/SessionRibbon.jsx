import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

/** Sessions timeline as a helix; `progress` 0–1 moves the glowing head. */
export default function SessionRibbon({ sessions = [], progress = 0 }) {
  const head = useRef();
  const points = useMemo(() => {
    const n = Math.max(sessions.length, 8);
    const pts = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const a = t * Math.PI * 4;
      pts.push(new THREE.Vector3(Math.cos(a) * 1.4, t * 2.4 - 1.2, Math.sin(a) * 1.4));
    }
    return pts;
  }, [sessions.length]);

  const curve = useMemo(() => new THREE.CatmullRomCurve3(points), [points]);
  const tube = useMemo(() => new THREE.TubeGeometry(curve, 120, 0.04, 8, false), [curve]);

  useFrame(() => {
    if (!head.current) return;
    const p = curve.getPointAt(THREE.MathUtils.clamp(progress, 0, 1));
    head.current.position.copy(p);
  });

  return (
    <group>
      <mesh geometry={tube}>
        <meshStandardMaterial color="#ECE9DF" emissive="#121210" emissiveIntensity={0.25} />
      </mesh>
      <mesh ref={head}>
        <sphereGeometry args={[0.12, 16, 16]} />
        <meshStandardMaterial color="#C8F03C" emissive="#C8F03C" emissiveIntensity={1.1} />
      </mesh>
    </group>
  );
}
