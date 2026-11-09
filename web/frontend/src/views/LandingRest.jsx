import { useEffect } from "react";
import LandingPitch from "../components/landing/LandingPitch.jsx";
import GameplayShowcase from "../components/landing/GameplayShowcase.jsx";
import Monsters from "../components/landing/Monsters.jsx";
import LiveNumbers from "../components/landing/LiveNumbers.jsx";
import LandingExplore from "../components/landing/LandingExplore.jsx";
import Faq from "../components/landing/Faq.jsx";
import { FinalCta } from "../components/landing/FinalCta.jsx";

export default function LandingRest() {
  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (id && id !== "top") document.getElementById(id)?.scrollIntoView();
    window.dispatchEvent(new Event("landing:sections"));
  }, []);
  return (
    <>
      <LandingPitch />
      <GameplayShowcase />
      <Monsters />
      <LiveNumbers />
      <LandingExplore />
      <Faq compact />
      <FinalCta />
    </>
  );
}
