import { useMemo } from "react";

/** Extruded day-blocks; height = minutes; goal-met days glow lime. */
export default function EngagementCalendar({ days = [] }) {
  const blocks = useMemo(() => {
    const list = days.slice(0, 28);
    while (list.length < 28) list.push({ minutes: 0, goal: false });
    return list.map((d, i) => ({
      x: (i % 7) * 0.42 - 1.26,
      z: Math.floor(i / 7) * 0.42 - 0.84,
      h: Math.max(0.06, Math.min(1.6, (Number(d.minutes) || 0) / 40)),
      goal: !!d.goal,
      id: d.date || i,
    }));
  }, [days]);

  return (
    <group position={[0, -0.4, 0]}>
      {blocks.map((b) => (
        <mesh key={b.id} position={[b.x, b.h / 2, b.z]}>
          <boxGeometry args={[0.34, b.h, 0.34]} />
          <meshStandardMaterial
            color={b.goal ? "#C8F03C" : "#ECE9DF"}
            emissive={b.goal ? "#C8F03C" : "#000000"}
            emissiveIntensity={b.goal ? 0.55 : 0}
          />
        </mesh>
      ))}
    </group>
  );
}
