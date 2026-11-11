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
  /** When true, clear is transparent so a portrait underlay can show through. */
  transparent = false,
}) {
  const host = useRef(null);
  const near = useNearViewport(host, { rootMargin });
  const clear = transparent ? 0 : 1;

  return (
    <div ref={host} className={className} style={{ position: "relative", width: "100%", height: "100%", ...style }}>
      {near ? (
        <Canvas
          dpr={dpr}
          camera={camera}
          frameloop="always"
          gl={{
            antialias: true,
            alpha: transparent,
            powerPreference: "high-performance",
            // preserveDrawingBuffer is expensive and caused hitching on the hero.
            preserveDrawingBuffer: false,
          }}
          performance={{ min: 0.5 }}
          style={{ background: transparent ? "transparent" : "#ffffff", width: "100%", height: "100%" }}
          onCreated={({ gl, scene }) => {
            gl.setClearColor(0xffffff, clear);
            scene.background = transparent ? null : new THREE.Color("#ffffff");
            scene.fog = null;
          }}
        >
          {!transparent && <color attach="background" args={["#ffffff"]} />}
          {children}
        </Canvas>
      ) : (
        placeholder ?? <div className="sf-3d-placeholder" aria-hidden />
      )}
    </div>
  );
}
