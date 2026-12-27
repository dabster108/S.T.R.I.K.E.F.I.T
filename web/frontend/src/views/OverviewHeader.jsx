import { RANGES } from "../lib/derive.js";
import { formatNumber } from "../lib/format.js";
import { SegmentedControl } from "../components/ui/Controls.jsx";
import Reveal from "../motion/Reveal.jsx";

// Overview title + range. Painted by the shell before the lazy DashboardView chunk.
export default function OverviewHeader({ shown, total, loading, range, onRange }) {
  return (
    <Reveal data-tour="overview">
      <header className="sf-overview-hero">
        <div>
          <h1 className="text-[var(--ink)]">Every fight, on the board</h1>
          <p className="t-body mt-5 max-w-[46ch]">
            {loading || !total ? "Battles you finish in VR show up here in real time." : `${formatNumber(shown)} of ${formatNumber(total)} recorded battles in this range.`}
          </p>
        </div>
        <SegmentedControl label="Time range" options={RANGES} value={range} onChange={onRange} />
      </header>
    </Reveal>
  );
}
