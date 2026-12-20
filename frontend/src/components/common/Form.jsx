/**
 * Form field primitives sharing the same dark glass styling.
 * Each accepts `error` (string from ApiError.errors or local validation).
 */

const BASE = 'w-full rounded-xl border bg-night-900/60 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 transition focus:outline-none focus:ring-2 focus:ring-violet-500/40';
const OK = 'border-white/10 focus:border-violet-400/50';
const BAD = 'border-rose-400/50 focus:border-rose-400';

// Tailwind resolves conflicting utilities by stylesheet order, not class attribute order.
// Drop the default utility when the caller passes a replacement from the same family.
const OVERRIDABLE = [
  { base: 'w-full', matches: (token) => /^w-/.test(token) },
  { base: 'text-sm', matches: (token) => /^text-(xs|sm|base|lg|xl|2xl)$/.test(token) },
  { base: 'py-2', matches: (token) => /^py-/.test(token) },
  { base: 'px-3', matches: (token) => /^px-/.test(token) },
];

function fieldClass(extra) {
  const extras = extra.split(/\s+/).filter(Boolean);
  const base = BASE.split(' ').filter((token) => {
    const rule = OVERRIDABLE.find((r) => r.base === token);
    return !rule || !extras.some(rule.matches);
  });
  return [...base, ...extras].join(' ');
}

export function Field({ label, htmlFor, error, hint, required = false, className = '', children }) {
  return (
    <div className={className}>
      {label ? (
        <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-medium text-slate-300">
          {label}
          {required ? <span className="ml-1 text-violet-300">*</span> : null}
        </label>
      ) : null}
      {children}
      {error ? <p className="mt-1 text-xs text-rose-300">{error}</p> : null}
      {!error && hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

export function Input({ error, className = '', ...rest }) {
  return <input className={`${fieldClass(className)} ${error ? BAD : OK}`} {...rest} />;
}

export function Textarea({ error, className = '', rows = 3, ...rest }) {
  return <textarea rows={rows} className={`${fieldClass(className)} ${error ? BAD : OK}`} {...rest} />;
}

export function Select({ error, className = '', children, ...rest }) {
  return (
    <select className={`${fieldClass(className)} ${error ? BAD : OK}`} {...rest}>
      {children}
    </select>
  );
}

export default Field;