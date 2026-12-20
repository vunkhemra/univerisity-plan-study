/**
 * Page title block used at the top of each route.
 */
export default function PageHeader({ title, subtitle = null, icon: Icon = null, actions = null, eyebrow = null }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex items-start gap-3">
        {Icon ? (
          <span className="mt-0.5 rounded-2xl border border-violet-400/25 bg-gradient-to-br from-violet-500/25 to-indigo-500/10 p-2.5 text-violet-200">
            <Icon className="h-5 w-5" />
          </span>
        ) : null}
        <div>
          {eyebrow ? (
            <p className="mb-0.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-violet-300/80">{eyebrow}</p>
          ) : null}
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-[28px]">{title}</h1>
          {subtitle ? <p className="mt-1 max-w-2xl text-sm text-slate-400">{subtitle}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}