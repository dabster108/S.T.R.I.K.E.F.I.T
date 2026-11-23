import { lazy, Suspense, useEffect } from "react";
import { useLocation } from "react-router-dom";
// Dashboard-only WebGL layer: its own chunk, so the public landing never downloads it.
const GlobalCanvas = lazy(() => import("../../three/GlobalCanvas.jsx"));
import { unlockAudio } from "../../audio/engine.js";
import { useUiStore } from "../../store/ui.js";
import { audio } from "../../audio/engine.js";

export default function PageChrome({ children }) {
  const { pathname } = useLocation();
  const landing = pathname === "/";
  const publicSurface =
    landing || pathname === "/monsters" || pathname === "/demo" || pathname.startsWith("/about");
  const soundOn = useUiStore((s) => s.soundOn);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("studio-site");
    root.classList.remove("has-cursor");
    if (landing || pathname === "/monsters" || pathname === "/demo") root.classList.add("sf-experience");
    else root.classList.remove("sf-experience");
    return () => {
      root.classList.remove("studio-site", "sf-experience", "has-cursor");
    };
  }, [landing, pathname]);

  useEffect(() => {
    const unlock = () => {
      unlockAudio().then(() => {
        if (useUiStore.getState().soundOn) audio.setMaster(true);
      });
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  useEffect(() => {
    if (soundOn) audio.setMaster(true);
  }, [soundOn]);

  return (
    <>
      {/* Native cursor — custom orange ring removed */}
      {!publicSurface && (
        <Suspense fallback={null}>
          <GlobalCanvas />
        </Suspense>
      )}
      {children}
    </>
  );
}
