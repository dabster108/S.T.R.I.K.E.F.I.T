import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import * as THREE from "three";

/** Scroll-driven chapter visuals for landing story. `progress` 0..1 across all 8 chapters. */
export default function StoryChapters({ progress = 0, chapter = 1 }) {
  const glove = useRef();
  const grid = useRef();
  const shock = useRef();
  const stream = useRef();
  const score = useRef();
  const podium = useRef();

  const curve = useMemo(() => {
    const pts = [
      new THREE.Vector3(-2.2, -0.8, 0),
      new THREE.Vector3(-0.6, 0.6, 0.4),
      new THREE.Vector3(0.4, 1.1, 0),
      new THREE.Vector3(1.8, 0.2, -0.3),
      new THREE.Vector3(2.4, -0.5, 0.2),
    ];
    return new THREE.CatmullRomCurve3(pts);
  }, []);

  const tube = useMemo(() => new THREE.TubeGeometry(curve, 64, 0.035, 8, false), [curve]);
  const gridPositions = useMemo(() => {
    const arr = new Float32Array(4000 * 3);
    let i = 0;
    for (let x = -10; x < 10; x++) {
      for (let y = -10; y < 10; y++) {
        if (i >= arr.length) break;
        arr[i++] = x * 0.22;
        arr[i++] = y * 0.22;
        arr[i++] = (Math.sin(x * 0.4) + Math.cos(y * 0.35)) * 0.15;
      }
    }
    return arr;
  }, []);

  useFrame((_, dt) => {
    const t = progress;
    if (glove.current) {
      glove.current.material.opacity = THREE.MathUtils.clamp(1 - (t - 0.12) * 4, 0.08, 1);
      glove.current.scale.setScalar(0.85 + Math.min(1, t * 4) * 0.2);
    }
    if (grid.current) {
      grid.current.rotation.z += dt * 0.05;
      grid.current.material.opacity = THREE.MathUtils.clamp((t - 0.08) * 5, 0, 0.85);
    }
    if (shock.current) {
      const p = THREE.MathUtils.clamp((t - 0.22) * 6, 0, 1);
      shock.current.scale.setScalar(0.2 + p * 2.4);
      shock.current.material.opacity = 1 - p;
    }
    if (stream.current) {
      stream.current.position.y = ((t * 4) % 1) * 2 - 1;
      stream.current.visible = t > 0.35 && t < 0.72;
    }
    if (score.current) {
      score.current.visible = t > 0.45;
      score.current.position.y = THREE.MathUtils.lerp(score.current.position.y, t > 0.5 ? 0.2 : -0.4, 0.08);
    }
    if (podium.current) {
      const p = THREE.MathUtils.clamp((t - 0.62) * 5, 0, 1);
      podium.current.children.forEach((c, i) => {
        const h = [0.6, 1.1, 0.8][i];
        c.scale.y = THREE.MathUtils.lerp(c.scale.y || 0.01, 0.01 + h * p, 0.1);
        c.position.y = c.scale.y / 2;
      });
    }
  });

  const scoreValue = Math.floor(1200 + Math.min(1, Math.max(0, (progress - 0.48) * 5)) * 2480);

  return (
    <group>
      {/* 01 swing path */}
      <mesh ref={glove} geometry={tube}>
        <meshStandardMaterial color="#121210" emissive="#121210" emissiveIntensity={0.8} transparent />
      </mesh>

      {/* 02 sensor grid */}
      <points ref={grid}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" count={gridPositions.length / 3} array={gridPositions} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial color="#ECE9DF" size={0.03} transparent opacity={0} depthWrite={false} />
      </points>

      {/* 03 hit shockwave */}
      <mesh ref={shock} rotation={[Math.PI / 2, 0, 0]} position={[1.6, 0.1, 0]}>
        <ringGeometry args={[0.35, 0.42, 48]} />
        <meshBasicMaterial color="#121210" transparent opacity={0} />
      </mesh>

      {/* 04 telemetry stream */}
      <group ref={stream} position={[0.2, 0, 0]}>
        {Array.from({ length: 12 }).map((_, i) => (
          <mesh key={i} position={[Math.sin(i) * 0.2, i * 0.12 - 0.6, Math.cos(i) * 0.15]}>
            <boxGeometry args={[0.03, 0.18, 0.03]} />
            <meshStandardMaterial color="#ECE9DF" emissive="#ECE9DF" emissiveIntensity={0.5} />
          </mesh>
        ))}
      </group>

      {/* 05 score */}
      <group ref={score} position={[0, -0.4, 0.6]}>
        <Text fontSize={0.55} color="#ECE9DF" anchorX="center" anchorY="middle" letterSpacing={-0.06}>
          {String(scoreValue)}
        </Text>
      </group>

      {/* 06–07 podium → arena bars */}
      <group ref={podium} position={[0, -1.1, 0]} visible={chapter >= 6}>
        {[-0.7, 0, 0.7].map((x, i) => (
          <mesh key={x} position={[x, 0.3, 0]}>
            <boxGeometry args={[0.45, 1, 0.45]} />
            <meshStandardMaterial color={i === 1 ? "#ECE9DF" : i === 2 ? "#121210" : "#ECE9DF"} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
