import { Link } from "react-router-dom";

/** Landing-matched empty / error blocks for the studio. */
export function StudioEmpty({
  kicker = "EMPTY",
  title = "No battles in this range",
  hint = "Pick a longer range, or finish a fight in the headset.",
  cta = { to: "/dashboard/guide", label: "Open headset guide" },
}) {
  return (
    <div className="sf-empty">
      <p className="sf-mono text-[var(--strike)]">{kicker}</p>
      <h2 className="text-[var(--ink)]">{title}</h2>
      <p className="sf-mono max-w-sm text-[var(--ink-3)]">{hint}</p>
      <svg viewBox="0 0 240 48" className="mt-2 h-10 w-48 text-[var(--strike)]" aria-hidden>
        <path
          d="M4 36 C40 8, 80 44, 120 20 S 200 40, 236 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="4 6"
          className="empty-orbit"
        />
      </svg>
      {cta && (
        <Link to={cta.to} className="sf-cta mt-2">
          {cta.label}
        </Link>
      )}
    </div>
  );
}

export function StudioError({ code = "E_UNREACHABLE", title = "Server unreachable", message, onRetry, retryIn }) {
  return (
    <div className="sf-empty border border-[var(--border)]">
      <p className="sf-mono text-[var(--strike)]">{code}</p>
      <h2 className="text-[var(--ink)]">{title}</h2>
      {message && <p className="sf-mono max-w-md text-[var(--ink-3)]">{message}</p>}
      {onRetry && (
        <button type="button" onClick={onRetry} className="sf-cta-ghost mt-2">
          {retryIn != null ? `Retry in ${retryIn}s` : "Retry now"}
        </button>
      )}
    </div>
  );
}

export function StudioLoading({ label = "LOADING" }) {
  return (
    <div className="space-y-3 py-8" aria-busy="true" aria-live="polite">
      <p className="sf-mono text-[var(--strike)]">{label}</p>
      <div className="sf-load-line" />
    </div>
  );
}
