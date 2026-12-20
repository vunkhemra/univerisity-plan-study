import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary:
    'bg-gradient-to-r from-violet-600 to-indigo-600 text-white hover:from-violet-500 hover:to-indigo-500 btn-glow border border-violet-400/30',
  secondary:
    'bg-white/5 text-slate-200 hover:bg-white/10 border border-white/10',
  ghost: 'text-slate-300 hover:bg-white/5 border border-transparent',
  danger:
    'bg-rose-500/15 text-rose-200 hover:bg-rose-500/25 border border-rose-400/30',
  success:
    'bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 border border-emerald-400/30',
};

const SIZES = {
  sm: 'px-2.5 py-1.5 text-xs rounded-lg gap-1.5',
  md: 'px-4 py-2 text-sm rounded-xl gap-2',
  lg: 'px-5 py-2.5 text-sm rounded-xl gap-2',
  icon: 'p-2 rounded-lg',
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  loading = false,
  icon: Icon = null,
  type = 'button',
  disabled = false,
  ...rest
}) {
  const classes = [
    'inline-flex items-center justify-center font-medium transition-all duration-150',
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60',
    'disabled:cursor-not-allowed disabled:opacity-50',
    VARIANTS[variant] || VARIANTS.primary,
    SIZES[size] || SIZES.md,
    className,
  ].join(' ');

  return (
    <button type={type} disabled={disabled || loading} className={classes} {...rest}>
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : Icon ? (
        <Icon className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
      ) : null}
      {children}
    </button>
  );
}