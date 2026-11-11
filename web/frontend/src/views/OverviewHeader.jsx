import { RANGES } from "../lib/derive.js";
import { formatNumber } from "../lib/format.js";
import { SegmentedControl } from "../components/ui/Controls.jsx";
import Reveal from "../motion/Reveal.jsx";

// Overview title + range. Painted by the shell before the lazy DashboardView chunk.
export default function OverviewHeader({ shown, total, loading, range, onRange }) {
  const counter = loading ? "—" : formatNumber(shown);
  return (
    <Reveal data-tour="overview">
      <header className="sf-overview-hero">
        <div>
          <p className="sf-mono">
            <span className="text-[var(--strike)]">01</span> — DASHBOARD · OVERVIEW
          </p>
          <h1 className="mt-3 text-[var(--ink)]">
            Performance
            <br />
            <span className="text-[var(--ink-2)]">overview</span>
          </h1>
          <p className="sf-lede mt-4 max-w-[36ch]">
            {loading
              ? "Battles you finish in VR show up here in real time."
              : total
                ? `${formatNumber(shown)} of ${formatNumber(total)} recorded battles in this range.`
                : "Battles you finish in VR show up here in real time."}
          </p>
        </div>
        <div className="flex flex-col items-start gap-4 sm:items-end">
          <p className="sf-overview-counter" aria-label={`${counter} battles in range`}>
            {counter}
            <span className="sf-mono ml-2 text-[0.35em] tracking-[0.12em] text-[var(--ink-3)]">BATTLES</span>
          </p>
          <SegmentedControl label="Time range" options={RANGES} value={range} onChange={onRange} />
        </div>
      </header>
    </Reveal>
  );
}
