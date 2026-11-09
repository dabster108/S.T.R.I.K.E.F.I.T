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
      <div className="landing-step"><LandingPitch /></div>
      <div className="landing-step"><GameplayShowcase /></div>
      <div className="landing-step"><Monsters /></div>
      <div className="landing-step"><LiveNumbers /></div>
      <div className="landing-step"><LandingExplore /></div>
      <div className="landing-step"><Faq compact /></div>
      <div className="landing-step"><FinalCta /></div>
    </>
  );
}
