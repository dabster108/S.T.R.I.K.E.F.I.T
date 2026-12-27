import { audio, unlockAudio } from "../../audio/engine.js";
import { useUiStore } from "../../store/ui.js";

/** Site sound on / off. Off by default; the choice is kept in this browser (store/ui.js). */
export default function SoundToggle({ className = "", showLabel = false }) {
  const soundOn = useUiStore((s) => s.soundOn);
  const toggleSound = useUiStore((s) => s.toggleSound);
  const onClick = async () => {
    await unlockAudio();
    const next = !soundOn;
    toggleSound();
    audio.setMaster(next);
  };
  return (
    <button type="button" className={`sound ${soundOn ? "is-on" : ""} ${className}`} onClick={onClick} aria-pressed={soundOn} aria-label="Sound" title={soundOn ? "Sound on" : "Sound off"}>
      <span className="sound-bars" aria-hidden>
        <i />
        <i />
        <i />
        <i />
      </span>
      {showLabel && <span aria-hidden>Sound {soundOn ? "on" : "off"}</span>}
    </button>
  );
}
