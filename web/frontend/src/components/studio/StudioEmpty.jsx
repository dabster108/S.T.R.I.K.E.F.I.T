import { Link } from "react-router-dom";

/** Empty / error blocks for the dashboard. An idle force meter stands in for the picture: nothing has landed yet. */
function IdleMeter({ tone }) {
  return (
    <span className="idle-meter" data-tone={tone} aria-hidden>
      {Array.from({ length: 9 }, (_, i) => (
        <i key={i} />
      ))}
    </span>
  );
}

export function StudioEmpty({
  title = "No battles in this range",
  hint = "Pick a longer range, or finish a fight in the headset.",
  cta = { to: "/dashboard/guide", label: "Open headset guide" },
}) {
  return (
    <div className="sf-empty">
      <IdleMeter />
      <h2 className="text-[var(--ink)]">{title}</h2>
      <p className="t-body max-w-[42ch]">{hint}</p>
      {cta && (
        <Link to={cta.to} className="strike-btn strike-btn--sm mt-3">
          <span>{cta.label}</span>
        </Link>
      )}
    </div>
  );
}

export function StudioError({ code, title = "Server unreachable", message, onRetry, retryIn }) {
  return (
    <div className="sf-empty">
      <IdleMeter tone="bad" />
      <h2 className="text-[var(--ink)]">{title}</h2>
      {message && <p className="t-body max-w-[52ch]">{message}</p>}
      {code && <p className="font-[family-name:var(--font-mono)] text-xs text-[var(--ink-3)]">{code}</p>}
      {onRetry && (
        <button type="button" onClick={onRetry} className="line-btn line-btn--sm mt-3">
          <span>{retryIn != null ? `Retry in ${retryIn}s` : "Retry now"}</span>
        </button>
      )}
    </div>
  );
}

export function StudioLoading({ label = "Loading" }) {
  return (
    <div className="space-y-3 py-8" aria-busy="true" aria-live="polite">
      <p className="text-sm text-[var(--ink-2)]">{label}</p>
      <div className="sf-load-line" />
    </div>
  );
}
