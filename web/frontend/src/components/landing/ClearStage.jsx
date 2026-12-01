import { lazy, Suspense } from "react";
import { stageDpr, expertStageDpr } from "../../lib/deviceTier.js";

// three.js + react-three-fiber live in their own chunk: text and portraits paint first, WebGL mounts only near the viewport.
const LazyCanvas = lazy(() => import("../../3d/LazyCanvas.jsx"));

/** Transparent WebGL stage (the bone paper shows through). Mounts the canvas only when near the viewport. */
export default function ClearStage({
  children,
  className = "",
  camera,
  dpr = [1, 1.2],
  rootMargin = "140px 0px",
  placeholder,
  transparent = true,
  frameloop = "always",
  flat = false,
}) {
  return (
    <Suspense fallback={placeholder ?? null}>
      <LazyCanvas
        className={`sf-stage-live ${className}`}
        camera={camera}
        dpr={flat ? expertStageDpr() : stageDpr(dpr)}
        rootMargin={rootMargin}
        placeholder={placeholder}
        transparent={transparent}
        frameloop={frameloop}
        flat={flat}
      >
        <Suspense fallback={null}>{children}</Suspense>
      </LazyCanvas>
    </Suspense>
  );
}
