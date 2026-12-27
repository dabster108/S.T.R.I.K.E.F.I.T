import { Card, CardHeader } from "../ui/Card.jsx";

// Side A is the first guardian's green and side B the second's violet on every Compare panel, in both modes,
// so the reader learns the pairing once.
export const SIDE_A = { color: "var(--level-1)", soft: "vs-side", ring: "ring-[var(--level-1)]", text: "text-[var(--level-1)]" };
export const SIDE_B = { color: "var(--level-2)", soft: "vs-side vs-side--b", ring: "ring-[var(--level-2)]", text: "text-[var(--level-2)]" };

// Colour swatch + name: how a side is named inside a panel. The name stays in ink.
export function SideKey({ side, label, className = "" }) {
  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 ${className}`}>
      <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: side.color }} aria-hidden />
      <span className="truncate">{label}</span>
    </span>
  );
}

// A titled card around one chart, with an optional footnote for sample sizes and caveats.
export function Panel({ title, subtitle, actions, note, className = "", children }) {
  return (
    <Card className={`flex flex-col overflow-hidden ${className}`}>
      <CardHeader title={title} subtitle={subtitle} actions={actions} />
      <div className="flex-1 px-4 pb-4 pt-4 sm:px-5">{children}</div>
      {note && <p className="border-t border-[var(--border)] px-5 py-2.5 text-xs font-medium text-[var(--muted)]">{note}</p>}
    </Card>
  );
}
