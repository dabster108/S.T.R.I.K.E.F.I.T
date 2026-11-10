import { create } from "zustand";

const SOUND_KEY = "strikefit.sound";
const readSound = () => {
  try {
    return localStorage.getItem(SOUND_KEY) === "1";
  } catch {
    return false;
  }
};

export const useUiStore = create((set, get) => ({
  soundOn: typeof window !== "undefined" ? readSound() : false,
  preloaderDone: false,
  scrollProgress: 0,
  scrollVelocity: 0,
  chapter: 1,
  clock: "",
  setSound(on) {
    const next = Boolean(on);
    try {
      localStorage.setItem(SOUND_KEY, next ? "1" : "0");
    } catch {
      /* private mode */
    }
    set({ soundOn: next });
  },
  toggleSound() {
    get().setSound(!get().soundOn);
  },
  setPreloaderDone(v = true) {
    set({ preloaderDone: Boolean(v) });
  },
  setScroll(progress, velocity = 0) {
    set({ scrollProgress: progress, scrollVelocity: velocity });
  },
  setChapter(n) {
    set({ chapter: Math.max(1, Math.min(4, Number(n) || 1)) });
  },
  setClock(value) {
    set({ clock: value });
  },
}));
