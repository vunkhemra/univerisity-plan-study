import { useEffect } from 'react';
import { X } from 'lucide-react';

/**
 * Accessible-ish modal dialog: closes on backdrop click and Escape.
 * `footer` holds action buttons; children are the body.
 */
export default function Modal({
  open,
  onClose,
  title,
  subtitle = null,
  icon: Icon = null,
  children,
  footer = null,
  size = 'md',
  busy = false,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape' && !busy) onClose?.();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose, busy]);

  if (!open) return null;

  const widths = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-sm sm:items-center"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose?.();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`animate-slide-up glass-card relative my-auto w-full ${widths[size] || widths.md} border-white/10 bg-night-900/95 shadow-2xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/8 px-5 py-4">
          <div className="flex items-center gap-3">
            {Icon ? (
              <span className="rounded-xl border border-violet-400/25 bg-violet-500/15 p-2 text-violet-300">
                <Icon className="h-4 w-4" />
              </span>
            ) : null}
            <div>
              <h2 className="text-base font-semibold text-white">{title}</h2>
              {subtitle ? <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p> : null}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-5 py-4">{children}</div>
        {footer ? (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/8 px-5 py-4">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}