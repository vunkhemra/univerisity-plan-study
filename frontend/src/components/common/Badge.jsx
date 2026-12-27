/**
 * Small pill badge. `color` maps to static Tailwind classes below so the
 * JIT compiler can see every class name at build time.
 */
const TONES = {
  violet: 'bg-violet-500/12 text-violet-200 border-violet-400/25',
  blue: 'bg-sky-500/12 text-sky-200 border-sky-400/25',
  emerald: 'bg-emerald-500/12 text-emerald-200 border-emerald-400/25',
  amber: 'bg-amber-500/12 text-amber-200 border-amber-400/25',
  rose: 'bg-rose-500/12 text-rose-200 border-rose-400/25',
  slate: 'bg-slate-500/12 text-slate-300 border-slate-400/20',
  cyan: 'bg-cyan-500/12 text-cyan-200 border-cyan-400/25',
};

export default function Badge({ children, color = 'slate', className = '', dot = false, ...rest }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium leading-normal ${TONES[color] || TONES.slate} ${className}`}
      {...rest}
    >
      {dot ? <span className="h-1.5 w-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  );
}

export function StatusBadge({ map, value }) {
  const entry = map[value] || { label: value, color: 'slate' };
  return <Badge color={entry.color}>{entry.label}</Badge>;
}