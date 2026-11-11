import { useEffect, useRef } from "react";
import { Text } from "@react-three/drei";
import gsap from "gsap";

export default function LeaderboardPodium({ rows = [] }) {
  const group = useRef();
  const top = rows.slice(0, 3);
  const heights = top.map((r) => Math.max(0.4, Math.min(1.8, Number(r.score || r.bestScore || 0) / 1200)));

  useEffect(() => {
    if (!group.current) return undefined;
    const cols = group.current.children;
    const tl = gsap.timeline();
    cols.forEach((c, i) => {
      c.scale.y = 0.01;
      c.position.y = 0;
      tl.to(
        c.scale,
        { y: heights[i] || 0.4, duration: 0.85, ease: "expo.out" },
        i * 0.08
      );
      tl.to(c.position, { y: (heights[i] || 0.4) / 2, duration: 0.85, ease: "expo.out" }, i * 0.08);
    });
    return () => tl.kill();
  }, [heights.join(",")]);

  if (!top.length) return null;

  const order = [1, 0, 2]; // visual podium order: 2nd, 1st, 3rd
  const xOf = [-1.1, 0, 1.1];

  return (
    <group>
      <group ref={group}>
        {order.map((rankIdx, visual) => {
          const row = top[rankIdx];
          if (!row) return null;
          const color = rankIdx === 0 ? "#ECE9DF" : rankIdx === 1 ? "#ECE9DF" : "#121210";
          return (
            <mesh key={row.playerName || rankIdx} position={[xOf[visual], 0.2, 0]}>
              <boxGeometry args={[0.7, 1, 0.7]} />
              <meshStandardMaterial color={color} emissive={color} emissiveIntensity={rankIdx === 0 ? 0.35 : 0.05} />
            </mesh>
          );
        })}
      </group>
      {top[0] && (
        <Text position={[0, (heights[0] || 1) + 0.55, 0]} fontSize={0.22} color="#ECE9DF" anchorX="center">
          {`#1 ${top[0].playerName || "Leader"}`}
        </Text>
      )}
    </group>
  );
}
