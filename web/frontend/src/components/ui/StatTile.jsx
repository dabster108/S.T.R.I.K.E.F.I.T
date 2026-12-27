import { useCountUp, useInView } from "../../hooks/motion.js";
import Sparkline from "../charts/Sparkline.jsx";
import { useElementWidth } from "../charts/useElementWidth.js";
import Icon from "./Icon.jsx";

const TONES = {
  blue: "text-[var(--ice)]",
  indigo: "text-[var(--ice)]",
  green: "text-[var(--good-ink)]",
  amber: "text-[var(--warn-ink)]",
  rose: "text-[var(--bad-ink)]",
  slate: "text-[var(--ink-2)]",
};

function CountUp({ value, format, start }) {
  const v = useCountUp(value, start, 1200);
  return format(v);
}

// KPI card. Pass `count` (+ `format`) for an animated number, or `value` for any node.
// `spark` draws a sparkline; `trend` shows a badge and must only be passed when a
// real previous value exists. `feature` is the one large tile a row leads with:
// bigger figure, full-width sparkline. `icon={null}` drops the icon chip.
export default function StatTile({
  label,
  value,
  count,
  format = (v) => Math.round(v).toLocaleString(),
  hint,
  icon = "bolt",
  tone = "blue",
  trend,
  spark,
  sparkLabel,
  feature = false,
  className = "",
  children,
}) {
  const [ref, inView] = useInView({ rootMargin: "0px" });
  const numeric = typeof count === "number" && Number.isFinite(count);
  const figure = numeric ? <CountUp value={count} format={format} start={inView} /> : value;
  const hasSpark = spark && spark.length > 1;
  return (
    <div
      ref={ref}
      data-spotlight=""
      className={`spotlight sf-panel flex min-w-0 flex-col overflow-hidden ${feature ? "p-6 sm:p-7" : "p-5"} ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="t-kicker">{label}</p>
        {icon && (
          <Icon name={icon} className={`h-[1.1rem] w-[1.1rem] ${TONES[tone] || TONES.blue}`} />
        )}
      </div>
      {feature ? (
        <>
          <p className="t-figure mt-5 truncate text-[var(--ink)]">{figure}</p>
          <div className="mt-auto pt-6">
            {hasSpark && <FluidSpark values={spark} label={sparkLabel || `${label} trend`} animate={inView} />}
          </div>
        </>
      ) : (
        <div className="mt-3 flex items-end justify-between gap-3">
          <p className="t-stat shrink-0 text-[var(--ink)]">{figure}</p>
          {/* the trend takes whatever width the figure leaves, so a long figure ("20m 36s") is never cut short */}
          {hasSpark && (
            <div className="min-w-[3rem] max-w-[7rem] flex-1">
              <FluidSpark values={spark} height={30} label={sparkLabel || `${label} trend`} animate={inView} />
            </div>
          )}
        </div>
      )}
      <div className="mt-3 flex min-h-[1.5rem] flex-wrap items-center gap-2 text-xs font-medium text-[var(--muted)]">
        {trend && <TrendChip {...trend} />}
        {hint && <span className="min-w-0 truncate">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

// Sparkline that fills its container's width (for feature tiles).
function FluidSpark({ values, label, animate, height = 56 }) {
  const [ref, width] = useElementWidth(0);
  return (
    <div ref={ref} className="w-full">
      {width > 0 && <Sparkline values={values} width={width} height={height} label={label} animate={animate} />}
    </div>
  );
}

// A ruled ledger of figures in one card: no icons, the numbers carry it.
// items: [{ label, value, sub, lead, count, format }]; `lead` sets one figure larger than the rest. Pass `count` (+ `format`)
// for a number that counts up when the strip scrolls into view (reduced motion: shown at once).
export function FigureStrip({ items, className = "", caption }) {
  const rest = items.filter((it) => !it.lead).length;
  const [ref, inView] = useInView({ rootMargin: "0px" });
  return (
    <div ref={ref} className={`figure-strip min-w-0 overflow-hidden ${className}`}>
      {/* the gaps are the floor showing through between plates */}
      <dl className="grid grid-cols-2 gap-1.5 md:flex">
        {items.map((it, i) => (
          <div
            key={it.label}
            className={`min-w-0 bg-[var(--surface)] px-5 py-4 sm:px-6 sm:py-5 ${it.lead ? "col-span-2 md:flex-[1.6]" : "md:flex-1"} ${
              !it.lead && rest % 2 && i === items.length - 1 ? "col-span-2" : ""
            }`}
          >
            <dt className="t-kicker">{it.label}</dt>
            <dd className={`mt-2 [overflow-wrap:anywhere] text-[var(--ink)] ${it.lead ? "t-figure-md" : "t-figure-sm"}`}>
              {typeof it.count === "number" && Number.isFinite(it.count) ? <CountUp value={it.count} format={it.format || ((v) => Math.round(v).toLocaleString())} start={inView} /> : it.value}
            </dd>
            {it.sub && <dd className="mt-1 text-sm leading-snug text-[var(--ink-3)]">{it.sub}</dd>}
          </div>
        ))}
      </dl>
      {caption && <p className="pt-3 text-sm text-[var(--ink-3)]">{caption}</p>}
    </div>
  );
}

// "12% vs previous 7 days" with an arrow. A screen reader hears "up 12%".
export function TrendChip({ value, label, goodWhenUp = true, suffix }) {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  const up = value > 0;
  const flat = value === 0;
  const good = flat ? null : up === goodWhenUp;
  const cls = flat ? "bg-[var(--surface-muted)] text-[var(--ink-secondary)]" : good ? "bg-[var(--good-soft)] text-[var(--good-ink)]" : "bg-[var(--bad-soft)] text-[var(--bad-ink)]";
  const said = flat ? "no change" : `${up ? "up" : "down"} ${label ?? Math.abs(value)}`;
  return (
    <span className={`inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-xs font-semibold ${cls}`}>
      <span aria-hidden className="inline-flex items-center gap-1">
        {!flat && <Icon name="chevronRight" className={`h-3 w-3 ${up ? "-rotate-90" : "rotate-90"}`} strokeWidth={3} />}
        {flat ? "±0" : (label ?? Math.abs(value))}
      </span>
      <span className="sr-only">{said}</span>
      {suffix && <span className="font-semibold">{suffix}</span>}
    </span>
  );
}
