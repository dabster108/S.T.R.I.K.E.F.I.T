import { Canvas } from "@react-three/fiber";
import { View } from "@react-three/drei";
import { useLocation } from "react-router-dom";

/** One WebGL context for all dashboard <View> stages. Landing keeps its own Canvas. */
export default function GlobalCanvas() {
  const { pathname } = useLocation();
  if (pathname === "/") return null;

  return (
    <Canvas
      className="sf-global-canvas"
      style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 4 }}
      eventSource={typeof document !== "undefined" ? document.documentElement : undefined}
      eventPrefix="client"
      dpr={[1, 1.5]}
      gl={{ antialias: true, powerPreference: "high-performance", alpha: true }}
      frameloop="always"
    >
      <View.Port />
    </Canvas>
  );
}
