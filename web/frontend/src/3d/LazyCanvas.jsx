import { useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { useNearViewport } from "../hooks/useNearViewport.js";
import { getDeviceTier } from "../lib/deviceTier.js";

/**
 * White R3F stage that only mounts WebGL when near the viewport.
 * Lower DPR / no AA on mid-low devices so first paint stays smooth.
 * Pauses the frame loop while the tab is hidden or the stage is off screen, to save battery/GPU.
 */
export default function LazyCanvas({
  children,
  className = "",
  camera,
  dpr = [1, 1.25],
  rootMargin = "160px 0px",
  style,
  placeholder = null,
  /** When true, clear is transparent so a portrait underlay can show through. */
  transparent = false,
  /** "always" | "demand" — demand paints only on invalidate (lean expert stage). */
  frameloop = "always",
  /** Skip antialias even on high-tier (silhouette / flat stages). */
  flat = false,
}) {
  const host = useRef(null);
  const near = useNearViewport(host, { rootMargin });
  const [visible, setVisible] = useState(typeof document === "undefined" ? true : document.visibilityState !== "hidden");
  const clear = transparent ? 0 : 1;
  const tier = getDeviceTier();
  const aa = !flat && tier === "high";
  const cappedDpr =
    flat || tier === "low" ? [1, 1] : tier === "mid" ? [1, Math.min(dpr?.[1] ?? 1.1, 1.1)] : dpr;
  // Pause the render loop while the stage is scrolled out of view (the canvas stays mounted, so coming back is instant).
  const [onScreen, setOnScreen] = useState(true);
  const loop = !visible || !onScreen ? "never" : frameloop;

  useEffect(() => {
    const el = host.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { rootMargin: "80px 0px", threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const onVis = () => setVisible(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  return (
    <div ref={host} className={className} style={{ position: "relative", width: "100%", height: "100%", ...style }}>
      {near ? (
        <Canvas
          dpr={cappedDpr}
          camera={camera}
          frameloop={loop}
          gl={{
            antialias: aa,
            alpha: transparent,
            powerPreference: flat || tier !== "high" ? "low-power" : "high-performance",
            preserveDrawingBuffer: false,
            stencil: false,
            depth: true,
          }}
          performance={{ min: flat || tier === "low" ? 0.3 : 0.5 }}
          style={{ background: transparent ? "transparent" : "#ffffff", width: "100%", height: "100%" }}
          onCreated={({ gl, scene }) => {
            gl.setClearColor(0xffffff, clear);
            const cap = flat || tier === "low" ? 1 : tier === "mid" ? 1.1 : 1.35;
            gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
            gl.shadowMap.enabled = false;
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
