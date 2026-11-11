/** Compatibility shim — dashboard chrome lives in StudioNav.jsx. */
import { Link } from "react-router-dom";

export { NAV, NAV_GROUPS, StudioRail as Sidebar, StudioDrawer as MobileNav } from "./StudioNav.jsx";

export function Brand({ to = "/dashboard", compact = false }) {
  return (
    <Link to={to} className="sf-mono font-semibold text-[var(--ink)]" aria-label={compact ? "STRIKEFIT overview" : undefined}>
      STRIKEFIT<span className="text-[var(--strike)]">®</span>
    </Link>
  );
}
