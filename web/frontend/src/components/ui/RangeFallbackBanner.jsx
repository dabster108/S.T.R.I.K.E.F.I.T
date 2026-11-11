import { RANGES } from "../../lib/derive.js";
import { formatNumber } from "../../lib/format.js";

/** Slim mono banner when the chosen range is empty but a wider one has data. */
export default function RangeFallbackBanner({ requested, effective, total, onStay, onUseAll }) {
  if (!requested || requested === effective || !total) return null;
  const want = RANGES.find((r) => r.id === requested)?.label || requested;
  return (
    <div
      role="status"
      className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-m)] border border-[var(--border)] bg-[var(--paper-2)] px-4 py-2.5"
    >
      <p className="sf-mono m-0 text-[11px] tracking-[0.08em] text-[var(--ink-2)]">
        NO BATTLES IN {String(want).toUpperCase()} · SHOWING ALL TIME ({formatNumber(total)})
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onStay}
          className="sf-mono rounded-[var(--radius-s)] border border-[var(--ink)] px-2.5 py-1 text-[10px] tracking-[0.08em] text-[var(--ink)] hover:bg-[var(--paper-3)]"
        >
          STAY ON {String(want).toUpperCase()}
        </button>
        <button
          type="button"
          onClick={onUseAll}
          className="sf-mono rounded-[var(--radius-s)] bg-[var(--ink)] px-2.5 py-1 text-[10px] tracking-[0.08em] text-[var(--paper)]"
        >
          USE ALL TIME
        </button>
      </div>
    </div>
  );
}
