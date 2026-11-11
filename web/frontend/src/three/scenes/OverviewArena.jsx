import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";

/** Overview "Arena field" — one bar per battle; height = score; color = win/loss. */
export default function OverviewArena({ sessions = [] }) {
  const group = useRef();
  const [hover, setHover] = useState(null);
  const items = useMemo(() => {
    const list = sessions.slice(0, 48);
    return list.map((s, i) => {
      const level = String(s.level || "Easy");
      const row = level === "Hard" ? 2 : level === "Medium" ? 1 : 0;
      const col = list.filter((x, j) => j < i && String(x.level || "Easy") === level).length;
      const win = String(s.outcome || "").toLowerCase().includes("win") || Number(s.playerHpLeft || 0) > 0;
      return {
        id: s.id || i,
        x: col * 0.38 - 3.2,
        z: row * 0.7 - 0.7,
        h: Math.max(0.15, Math.min(2.4, Number(s.score || 0) / 900)),
        win,
        label: `${s.playerName || "Player"} · ${s.score ?? 0}`,
      };
    });
  }, [sessions]);

  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += dt * 0.05;
  });

  if (!items.length) return null;

  return (
    <group ref={group} position={[0, -0.6, 0]}>
      {items.map((b) => (
        <mesh
          key={b.id}
          position={[b.x, b.h / 2 + (hover === b.id ? 0.08 : 0), b.z]}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHover(b.id);
          }}
          onPointerOut={() => setHover(null)}
        >
          <boxGeometry args={[0.28, b.h, 0.28]} />
          <meshStandardMaterial
            color={b.win ? "#3d8f52" : "#8a1f1f"}
            emissive={b.win ? "#3d8f52" : "#8a1f1f"}
            emissiveIntensity={hover === b.id ? 0.55 : 0.15}
          />
          {hover === b.id && (
            <Html distanceFactor={8} position={[0, b.h / 2 + 0.25, 0]} center>
              <div className="sf-mono sf-3d-tip">{b.label}</div>
            </Html>
          )}
        </mesh>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <circleGeometry args={[4.2, 48]} />
        <meshStandardMaterial color="#1E201B" />
      </mesh>
    </group>
  );
}
