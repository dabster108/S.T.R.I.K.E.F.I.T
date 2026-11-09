import { useEffect } from "react";
import Cursor from "../../motion/Cursor.jsx";

// Shared chrome: Claude-style warm gray paper, light grain, custom cursor. Hero Three.js is lazy on the landing only.
export default function PageChrome({ children }) {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("studio-site");
    return () => root.classList.remove("studio-site");
  }, []);

  return (
    <>
      <Cursor />
      {children}
    </>
  );
}
