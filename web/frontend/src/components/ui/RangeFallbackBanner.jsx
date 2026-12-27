import Button from "./Button.jsx";
import { RANGES } from "../../lib/derive.js";
import { formatNumber } from "../../lib/format.js";

/** One quiet line when the chosen range is empty but a wider one has data. */
export default function RangeFallbackBanner({ requested, effective, total, onStay, onUseAll }) {
  if (!requested || requested === effective || !total) return null;
  const want = RANGES.find((r) => r.id === requested)?.label || requested;
  return (
    <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 bg-[var(--surface)] px-5 py-3">
      <p className="m-0 text-[0.95rem] text-[var(--ink-2)]">
        No battles in <b className="font-semibold text-[var(--ink)]">{want}</b>, so this shows all {formatNumber(total)} from all time.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onStay}>Stay on {want}</Button>
        <Button variant="primary" onClick={onUseAll}>
          Use all time
        </Button>
      </div>
    </div>
  );
}
