import { useEffect, useRef } from "react";
import Button from "./Button.jsx";
import Icon from "./Icon.jsx";

export function EmptyState({ icon = "headset", title, description, action, tone }) {
  const bad = (tone || (icon === "xCircle" ? "bad" : "")) === "bad";
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <span className={`empty-mark ${bad ? "empty-mark--bad" : ""}`} aria-hidden>
        <Icon name={icon} className="h-6 w-6" />
      </span>
      <p className="t-h3 mt-5 text-[var(--ink)]">{title}</p>
      {description && <p className="mt-1.5 max-w-[46ch] text-[0.95rem] leading-relaxed text-[var(--ink-2)]">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export { Skeleton } from "./Skeleton.jsx";

export function Banner({ tone = "bad", title, children, action }) {
  const cls =
    tone === "bad"
      ? "bg-[var(--bad-soft)] text-[var(--bad-ink)]"
      : tone === "warn"
        ? "bg-[var(--warn-soft)] text-[var(--warn-ink)]"
        : "bg-[var(--surface)] text-[var(--ink)]";
  return (
    <div className={`flash-in flex flex-wrap items-start gap-3 rounded-sm px-4 py-3 text-sm ${cls}`} role={tone === "bad" ? "alert" : "status"}>
      <Icon name={tone === "bad" ? "xCircle" : tone === "warn" ? "info" : "check"} className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-bold">{title}</p>
        {children && <div className="mt-0.5 text-sm text-[var(--ink-2)]">{children}</div>}
      </div>
      {action}
    </div>
  );
}

export function ConfirmDialog({ open, title, description, confirmLabel = "Confirm", onConfirm, onCancel, busy }) {
  const cancelRef = useRef(null);
  const boxRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.activeElement;
    cancelRef.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") onCancel();
      if (e.key === "Tab") {
        const f = boxRef.current?.querySelectorAll("button:not([disabled])");
        if (!f?.length) return;
        const [first, last] = [f[0], f[f.length - 1]];
        if (e.shiftKey && document.activeElement === first) (e.preventDefault(), last.focus());
        else if (!e.shiftKey && document.activeElement === last) (e.preventDefault(), first.focus());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [open, onCancel]);

  if (!open) return null;
  return (
    <div
      className="fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={(e) => {
        e.stopPropagation();
        onCancel();
      }}
    >
      <div
        ref={boxRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="pop-in w-full max-w-sm rounded-sm bg-[var(--surface-muted)] p-6 shadow-[var(--shadow-lg)]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="confirm-title" className="t-h3 text-[var(--ink)]">
          {title}
        </h2>
        {description && <p className="mt-2 text-[0.95rem] leading-relaxed text-[var(--ink-2)]">{description}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <Button ref={cancelRef} size="md" onClick={onCancel}>
            Cancel
          </Button>
          <Button size="md" variant="dangerSolid" onClick={onConfirm} disabled={busy}>
            {busy ? "Working…" : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ProgressBar({ value, max = 100, tone = "accent", label }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const bar = tone === "good" ? "bg-[var(--good)]" : tone === "bad" ? "bg-[var(--bad)]" : "bg-[var(--strike)]";
  return (
    <div
      className="bar-cut h-2 w-full overflow-hidden bg-[var(--surface-muted)]"
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      {/* scaleX, not width: only transform animates (the grow-x entrance, then any later change) */}
      <div className="h-full origin-left transition-transform duration-500" style={{ transform: `scaleX(${pct / 100})` }}>
        <div className={`grow-x h-full w-full ${bar}`} />
      </div>
    </div>
  );
}
