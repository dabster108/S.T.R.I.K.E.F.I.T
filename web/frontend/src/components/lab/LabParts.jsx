import Icon from "../ui/Icon.jsx";

// The three pieces every Thesis Lab chart carries: how many it rests on, a loud small-sample flag, and the plain-language reading.

export function SampleBadge({ n, small }) {
  return small ? (
    <span className="inline-flex rounded-sm bg-[var(--warn-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--warn-ink)] ring-1 ring-inset ring-[var(--warn-line)]">small sample, n = {n}</span>
  ) : (
    <span className="inline-flex rounded-sm bg-[var(--surface-muted)] px-2 py-0.5 text-xs font-semibold text-[var(--ink-secondary)] ring-1 ring-inset ring-[var(--border)]">n = {n}</span>
  );
}

// The plain-language reading of a chart, right under it.
export function WhatThis({ children }) {
  return (
    <div className="mt-auto border-t border-[var(--border)] px-5 py-4">
      <p className="max-w-[78ch] text-[0.95rem] leading-relaxed text-[var(--ink-2)]">
        <span className="font-semibold text-[var(--ink)]">What this tells us: </span>
        {children}
      </p>
    </div>
  );
}

// A loud, unmissable flag in the card header when the number rests on fewer than 10 players or fights.
// always: the playtest study is at most 20 people, so its charts are flagged however many have answered.
export function SmallSampleFlag({ n, unit, always = false }) {
  const u = n === 1 ? unit.replace(/s$/, "") : unit; // "1 rated fight", "1 player"
  if (n >= 10 && !always) return <span className="text-xs font-semibold tabular-nums text-[var(--muted)]">n = {n} {u}</span>;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-sm bg-[var(--warn-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--warn-ink)] ring-1 ring-inset ring-[var(--warn-line)]">
      <Icon name="info" className="h-3.5 w-3.5" /> Small sample: {n} {u}
    </span>
  );
}

