import { useEffect } from "react";
import LandingNav from "./LandingNav.jsx";
import { Footer } from "./FinalCta.jsx";

/** The frame of every public page except the front page: skip link, the site's bar, the page, the footer. */
export default function PublicPage({ title, live, overlay = false, footer = true, className = "", children }) {
  useEffect(() => {
    if (title) document.title = `${title} · STRIKEFIT`;
  }, [title]);
  return (
    <div className={`pub ${className}`}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <LandingNav live={live} overlay={overlay} />
      <main id="main" tabIndex={-1} className="page-in">
        {children}
      </main>
      {footer && <Footer />}
    </div>
  );
}
