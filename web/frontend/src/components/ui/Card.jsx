import { useLocation } from "react-router-dom";
import Reveal from "../../motion/Reveal.jsx";
import SectionArt, { ART_SECTIONS } from "./SectionArt.jsx";

// spotlight: the cursor-following highlight (motion/Spotlight). On by default for cards that clip their own content
// (overflow-hidden), where the highlight cannot spill past the rounded corners; pass spotlight={false} to opt out.
export function Card({ as: Tag = "section", className = "", spotlight, children, ...rest }) {
  const spot = spotlight ?? /\boverflow-hidden\b/.test(className);
  return (
    <Tag
      data-spotlight={spot ? "" : undefined}
      className={`sf-panel min-w-0 ${spot ? "spotlight" : ""} ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export function CardHeader({ title, subtitle, actions, className = "" }) {
  return (
    <div className={`flex flex-wrap items-start justify-between gap-x-4 gap-y-3 px-5 pb-1 pt-5 ${className}`}>
      <div className="min-w-0">
        <h2 className="t-h3 text-[var(--ink)]">{title}</h2>
        {subtitle && <p className="mt-1 max-w-[62ch] text-sm leading-relaxed text-[var(--ink-2)]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

// The page's own line drawing, picked from the address (/dashboard/players -> players). Nothing on public pages.
function PageArt() {
  const [, root, section = ""] = useLocation().pathname.split("/");
  return root === "dashboard" && section && ART_SECTIONS.includes(section) ? <SectionArt section={section} className="page-art" /> : null;
}

export function PageHeader({ back, title, description, actions, leading }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
      {/* grow: the title box is as wide as the row allows, so the loading skeleton's title and the real one are the same box (the Overview's largest paint then happens once) */}
      <div className="flex min-w-0 grow items-center gap-5">
        {leading}
        <div className="min-w-0">
          {back}
          <h1 className="t-h1 max-w-[20ch] text-[var(--ink)]">{title}</h1>
          {description && <p className="t-body mt-3 max-w-[58ch]">{description}</p>}
        </div>
      </div>
      <PageArt />
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

// A chapter heading inside a long dashboard page. The type carries it: no number, no rule.
// Fades/rises into view once (same Reveal language as the landing page).
export function SectionRule({ title, aside, id, className = "" }) {
  return (
    <Reveal className={`section-rule flex flex-wrap items-end justify-between gap-x-6 gap-y-2 ${className}`}>
      <h2 id={id} className="t-h2">
        {title}
      </h2>
      {aside && <div className="flex shrink-0 items-center gap-2">{aside}</div>}
    </Reveal>
  );
}
