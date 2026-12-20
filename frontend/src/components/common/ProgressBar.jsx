/**
 * Thin progress bar (0-100). Colour can be a hex value (subject colour).
 */
const GRADIENTS = {
  violet: 'from-violet-500 to-indigo-500',
  blue: 'from-sky-500 to-blue-500',
  emerald: 'from-emerald-500 to-teal-500',
  amber: 'from-amber-500 to-orange-500',
  rose: 'from-rose-500 to-pink-500',
};

export default function ProgressBar({ value = 0, color = 'violet', className = '', height = 'h-2', style }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  const useHex = typeof color === 'string' && color.startsWith('#');
  return (
    <div className={`w-full overflow-hidden rounded-full bg-white/8 ${height} ${className}`}>
      <div
        className={`h-full rounded-full transition-all duration-500 ${useHex ? '' : `bg-gradient-to-r ${GRADIENTS[color] || GRADIENTS.violet}`}`}
        style={{ width: `${pct}%`, ...(useHex ? { backgroundColor: color } : null), ...style }}
      />
    </div>
  );
}

export function ProgressRing({ value = 0, size = 72, stroke = 7, color = '#8b5cf6', label = null }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} className="stroke-white/10" fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          stroke={color}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.6s ease' }}
        />
      </svg>
      <span className="absolute text-xs font-semibold text-slate-100">{label ?? `${Math.round(pct)}%`}</span>
    </div>
  );
}