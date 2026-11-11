import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { audio } from "../../audio/engine.js";
import { useUiStore } from "../../store/ui.js";

/** Live Arena ripples — call `pushHit()` from parent when telemetry events arrive. */
export default function LiveHits({ events = [] }) {
  const [hits, setHits] = useState([]);
  const last = useRef(0);

  useEffect(() => {
    if (!events.length) return;
    const latest = events[events.length - 1];
    const stamp = latest?.t || latest?.at || events.length;
    if (stamp === last.current) return;
    last.current = stamp;
    const id = `${stamp}-${Math.random()}`;
    setHits((h) => [
      ...h.slice(-18),
      {
        id,
        x: (Math.random() - 0.5) * 3.2,
        z: (Math.random() - 0.5) * 2.2,
        born: performance.now(),
      },
    ]);
    if (useUiStore.getState().soundOn) audio.hit();
  }, [events]);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <circleGeometry args={[3.4, 64]} />
        <meshStandardMaterial color="#1E201B" />
      </mesh>
      {hits.map((h) => (
        <Ripple key={h.id} hit={h} />
      ))}
      <mesh position={[0, 0.02, 0]}>
        <sphereGeometry args={[0.08, 16, 16]} />
        <meshStandardMaterial color="#121210" emissive="#121210" emissiveIntensity={1.2} />
      </mesh>
    </group>
  );
}

function Ripple({ hit }) {
  const ref = useRef();
  useFrame(() => {
    if (!ref.current) return;
    const age = (performance.now() - hit.born) / 900;
    ref.current.scale.setScalar(0.2 + age * 2.2);
    ref.current.material.opacity = Math.max(0, 1 - age);
  });
  return (
    <mesh ref={ref} position={[hit.x, 0.05, hit.z]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.25, 0.32, 32]} />
      <meshBasicMaterial color="#121210" transparent opacity={1} side={THREE.DoubleSide} />
    </mesh>
  );
}
