import { Link, useLocation } from "react-router-dom";
import PublicPage from "../components/landing/PublicPage.jsx";

// A real 404. Before, an unknown /dashboard/... address quietly showed the Overview and any other unknown address showed the
// landing page, so a mistyped or out-of-date link looked like it worked.

const LINKS = {
  dashboard: [
    ["/dashboard", "Overview"],
    ["/dashboard/live", "Live Arena"],
    ["/dashboard/sessions", "Sessions"],
    ["/dashboard/players", "Players"],
  ],
  site: [
    ["/", "Home"],
    ["/dashboard", "Dashboard"],
    ["/dashboard/live", "Live Arena"],
    ["/story", "Story"],
  ],
};

function Body({ inDashboard }) {
  const { pathname } = useLocation();
  return (
    <section className="miss" aria-labelledby="nf-title">
      <h1 id="nf-title">
        <span aria-hidden>404</span> Swing and a miss
      </h1>
      <p>
        Nothing lives at <code>{pathname}</code>. The link may be mistyped or out of date.
      </p>
      <ul>
        {LINKS[inDashboard ? "dashboard" : "site"].map(([to, label]) => (
          <li key={to}>
            <Link to={to}>{label}</Link>
          </li>
        ))}
      </ul>
      {inDashboard && (
        <p className="miss-tip">
          Or press <kbd>Ctrl</kbd> + <kbd>K</kbd> and type what you were looking for.
        </p>
      )}
    </section>
  );
}

/** Inside the dashboard layout (sidebar and top bar stay). */
export function DashboardNotFound() {
  return <Body inDashboard />;
}

/** Any other unknown address: the site's own navigation, then the same message. */
export default function NotFoundView() {
  return (
    <PublicPage title="Page not found">
      <Body inDashboard={false} />
    </PublicPage>
  );
}
