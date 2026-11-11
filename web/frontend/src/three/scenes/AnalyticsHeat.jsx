import { useMemo, useState } from "react";
import { Html } from "@react-three/drei";
import * as THREE from "three";

/** Hit-density terrain — paper → strike ramp. */
export default function AnalyticsHeat({ cells = [] }) {
  const [hover, setHover] = useState(null);
  const { positions, colors, count } = useMemo(() => {
    const grid = 16;
    const pos = [];
    const col = [];
    const dens = new Float32Array(grid * grid);
    cells.forEach((c, i) => {
      const x = Math.abs(Math.floor((c.x ?? i % grid) % grid));
      const z = Math.abs(Math.floor((c.z ?? Math.floor(i / grid)) % grid));
      dens[z * grid + x] += Number(c.w || 1);
    });
    let max = 1;
    dens.forEach((v) => {
      if (v > max) max = v;
    });
    for (let z = 0; z < grid; z++) {
      for (let x = 0; x < grid; x++) {
        const t = dens[z * grid + x] / max;
        pos.push(x * 0.22 - 1.7, t * 0.9, z * 0.22 - 1.7);
        const ink = new THREE.Color("#ECE9DF");
        const strike = new THREE.Color("#121210");
        const c = ink.clone().lerp(strike, t);
        col.push(c.r, c.g, c.b);
      }
    }
    return { positions: pos, colors: col, count: grid * grid, dens, max, grid };
  }, [cells]);

  return (
    <group>
      {Array.from({ length: count }, (_, i) => {
        const x = positions[i * 3];
        const y = positions[i * 3 + 1];
        const z = positions[i * 3 + 2];
        const color = new THREE.Color().fromArray(colors.slice(i * 3, i * 3 + 3));
        return (
          <mesh
            key={i}
            position={[x, y / 2, z]}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHover({ i, y });
            }}
            onPointerOut={() => setHover(null)}
          >
            <boxGeometry args={[0.18, Math.max(0.04, y), 0.18]} />
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={y > 0.3 ? 0.35 : 0} />
          </mesh>
        );
      })}
      {hover && (
        <Html position={[positions[hover.i * 3], hover.y + 0.3, positions[hover.i * 3 + 2]]} center>
          <div className="sf-mono rounded bg-[var(--night)] px-2 py-1 text-[10px] text-[var(--win-glow)]">ZONE {hover.i}</div>
        </Html>
      )}
    </group>
  );
}
