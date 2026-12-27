import { useEffect } from "react";
import { unlockAudio } from "../../audio/engine.js";
import { useUiStore } from "../../store/ui.js";
import { audio } from "../../audio/engine.js";

export default function PageChrome({ children }) {
  const soundOn = useUiStore((s) => s.soundOn);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("studio-site");
    root.classList.remove("has-cursor");
    return () => {
      root.classList.remove("studio-site", "has-cursor");
    };
  }, []);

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
      {children}
    </>
  );
}
