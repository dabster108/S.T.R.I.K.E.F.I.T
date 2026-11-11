import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

function radarShape(values, scale = 1.6) {
  const n = values.length;
  const shape = new THREE.Shape();
  values.forEach((v, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const r = scale * Math.min(1, Math.max(0.08, v));
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();
  return shape;
}

/** Two translucent radar polygons — strike vs lime. */
export default function CompareRadar({ a = [0.5, 0.5, 0.5, 0.5, 0.5], b = [0.4, 0.4, 0.4, 0.4, 0.4] }) {
  const group = useRef();
  const geoA = useMemo(() => new THREE.ShapeGeometry(radarShape(a)), [a.join(",")]);
  const geoB = useMemo(() => new THREE.ShapeGeometry(radarShape(b)), [b.join(",")]);

  useFrame((_, dt) => {
    if (group.current) group.current.rotation.z += dt * 0.12;
  });

  return (
    <group ref={group} rotation={[0.4, 0.2, 0]}>
      <mesh geometry={geoA}>
        <meshStandardMaterial color="#121210" transparent opacity={0.45} side={THREE.DoubleSide} emissive="#121210" emissiveIntensity={0.3} />
      </mesh>
      <mesh geometry={geoB} position={[0, 0, 0.02]}>
        <meshStandardMaterial color="#C8F03C" transparent opacity={0.4} side={THREE.DoubleSide} emissive="#C8F03C" emissiveIntensity={0.25} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => {
        const a0 = (i / 5) * Math.PI * 2 - Math.PI / 2;
        return (
          <mesh key={i} position={[Math.cos(a0) * 1.65, Math.sin(a0) * 1.65, 0]}>
            <sphereGeometry args={[0.03, 8, 8]} />
            <meshStandardMaterial color="#ECE9DF" />
          </mesh>
        );
      })}
    </group>
  );
}
