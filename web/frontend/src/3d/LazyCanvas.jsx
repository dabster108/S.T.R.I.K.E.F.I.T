import { useRef } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { useNearViewport } from "../hooks/useNearViewport.js";

/**
 * White R3F stage that only mounts WebGL when near the viewport.
 * Prevents five heavy FBX scenes from fighting for GPU/network at once.
 */
export default function LazyCanvas({
  children,
  className = "",
  camera,
  dpr = [1, 1.25],
  rootMargin = "320px 0px",
  style,
  placeholder = null,
}) {
  const host = useRef(null);
  const near = useNearViewport(host, { rootMargin });

  return (
    <div ref={host} className={className} style={{ position: "relative", width: "100%", height: "100%", ...style }}>
      {near ? (
        <Canvas
          dpr={dpr}
          camera={camera}
          frameloop="always"
          gl={{
            antialias: true,
            alpha: false,
            powerPreference: "high-performance",
            // preserveDrawingBuffer is expensive and caused hitching on the hero.
            preserveDrawingBuffer: false,
          }}
          performance={{ min: 0.5 }}
          style={{ background: "#ffffff", width: "100%", height: "100%" }}
          onCreated={({ gl, scene }) => {
            gl.setClearColor(0xffffff, 1);
            scene.background = new THREE.Color("#ffffff");
            scene.fog = null;
          }}
        >
          <color attach="background" args={["#ffffff"]} />
          {children}
        </Canvas>
      ) : (
        placeholder ?? <div className="sf-3d-placeholder" aria-hidden />
      )}
    </div>
  );
}
