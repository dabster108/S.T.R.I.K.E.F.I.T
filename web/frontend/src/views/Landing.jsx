import { useEffect } from "react";
import { warmUp } from "../lib/api.js";
import ExperienceLanding from "./ExperienceLanding.jsx";

// Public landing: experience redesign. Routes and API unchanged; presentation only.
export default function Landing() {
  useEffect(() => {
    warmUp();
  }, []);
  return (
    <>
      <a
        href="#ch-monsters"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-[var(--paper-2)] focus:px-3 focus:py-2 focus:font-semibold"
      >
        Skip to monsters
      </a>
      <ExperienceLanding />
    </>
  );
}
