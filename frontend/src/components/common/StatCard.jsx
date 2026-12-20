/**
 * Small stat card used on Dashboard / Reports.
 */
export default function StatCard({ label, value, sub = null, icon: Icon = null, tone = 'violet', className = '' }) {
  const tones = {
    violet: 'from-violet-500/20 text-violet-200 border-violet-400/25',
    blue: 'from-sky-500/20 text-sky-200 border-sky-400/25',
    emerald: 'from-emerald-500/20 text-emerald-200 border-emerald-400/25',
    amber: 'from-amber-500/20 text-amber-200 border-amber-400/25',
    rose: 'from-rose-500/20 text-rose-200 border-rose-400/25',
    cyan: 'from-cyan-500/20 text-cyan-200 border-cyan-400/25',
  };
  const toneClass = tones[tone] || tones.violet;
  return (
    <div className={`glass-card glass-card-hover p-4 transition ${className}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">{label}</p>
          <p className="mt-1.5 text-2xl font-semibold leading-none text-white">{value}</p>
          {sub ? <p className="mt-1.5 truncate text-xs text-slate-400">{sub}</p> : null}
        </div>
        {Icon ? (
          <span className={`shrink-0 rounded-xl border bg-gradient-to-br to-transparent p-2 ${toneClass}`}>
            <Icon className="h-4 w-4" />
          </span>
        ) : null}
      </div>
    </div>
  );
}