// Flat steel drawings of the loadout, for when the 3D stage is off (reduced motion, Data Saver, small devices, no WebGL).
const P = {
  hammer: (
    <>
      <path d="M46 40h8v72h-8z" fill="var(--heat-0)" />
      <path d="M22 14h46l10 6v18l-10 6H22l-14-15z" fill="var(--heat-1)" />
      <path d="M68 10h12l6 6v26l-6 6H68z" fill="var(--ink-2)" />
    </>
  ),
  sword: (
    <>
      <path d="M50 4l7 10v66H43V14z" fill="var(--ink-2)" />
      <path d="M50 4v76h-7V14z" fill="var(--heat-1)" />
      <path d="M28 80h44v6H28z" fill="var(--ink-3)" />
      <path d="M46 86h8v22h-8z" fill="var(--heat-0)" />
      <circle cx="50" cy="112" r="5" fill="var(--ink-3)" />
    </>
  ),
  mace: (
    <>
      <path d="M46 46h8v68h-8z" fill="var(--heat-0)" />
      <path d="M50 4l10 8 14 14-8 16-16 8-16-8-8-16 14-14z" fill="var(--heat-1)" />
      <path d="M47 4h6v46h-6z" fill="var(--ink-2)" />
    </>
  ),
  flail: (
    <>
      <path d="M28 44h8v70h-8z" fill="var(--heat-0)" />
      <path d="M33 44c4-22 24-26 36-14" fill="none" stroke="var(--ink-3)" strokeWidth="4" strokeDasharray="7 4" />
      <path d="M74 26l4 9 10-3-3 10 9 5-9 5 3 10-10-3-4 9-5-9-10 3 3-10-9-5 9-5-3-10 10 3z" fill="var(--heat-1)" />
    </>
  ),
  katana: (
    <>
      <path d="M44 84C44 54 48 28 64 4c-4 28-10 52-12 80z" fill="var(--ink-2)" />
      <path d="M38 84h20v4H38z" fill="var(--ink-3)" />
      <path d="M44 88h8v26h-8z" fill="var(--heat-2)" />
    </>
  ),
  headset: (
    <>
      <path d="M14 42l10-12h52l10 12v26l-10 12H60L50 70 40 80H24L14 68z" fill="var(--ink-2)" />
      <path d="M20 46l8-10h44l8 10v18l-8 8H62L50 62 38 72H28l-8-8z" fill="var(--heat-1)" />
      <path d="M6 48h8v16H6zM86 48h8v16h-8z" fill="var(--heat-0)" />
    </>
  ),
};
export default function WeaponArt({ kind }) {
  return (
    <svg viewBox="0 0 100 120" focusable="false">
      {P[kind]}
    </svg>
  );
}
