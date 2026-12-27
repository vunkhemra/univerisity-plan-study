import { Loader2, Inbox, AlertTriangle } from 'lucide-react';

export default function LoadingState({ label = 'កំពុងផ្ទុក…', className = '' }) {
  return (
    <div className={`flex items-center justify-center gap-2 py-12 text-sm text-slate-400 ${className}`}>
      <Loader2 className="h-4 w-4 animate-spin" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({ error, onRetry, className = '' }) {
  const message = error?.message || 'មានបញ្ហាអ្វីមួយបានកើតឡើង។';
  return (
    <div className={`flex flex-col items-center justify-center gap-3 rounded-2xl border border-rose-400/20 bg-rose-500/5 px-4 py-10 text-center ${className}`}>
      <AlertTriangle className="h-6 w-6 text-rose-300" />
      <p className="max-w-md text-sm text-rose-100">{message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/10"
        >
          ព្យាយាមម្តងទៀត
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({ title = 'មិនទាន់មានទិន្នន័យនៅទីនេះទេ', description = '', action = null, icon: Icon = Inbox, className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/10 px-4 py-10 text-center ${className}`}>
      <span className="rounded-2xl border border-white/10 bg-white/5 p-3 text-slate-400">
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <p className="text-sm font-medium text-slate-200">{title}</p>
        {description ? <p className="mt-1 max-w-md text-xs text-slate-400">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}