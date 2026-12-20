import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarDays,
  GraduationCap,
  BookOpen,
  ListChecks,
  Users,
  FolderKanban,
  Wallet,
  CalendarClock,
  StickyNote,
  BarChart3,
  UserCircle2,
  X,
  Sparkles,
} from 'lucide-react';

export const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/schedule', label: 'Schedule', icon: CalendarDays },
  { to: '/journey', label: 'Academic Journey', icon: GraduationCap },
  { to: '/subjects', label: 'Subjects & Teachers', icon: BookOpen },
  { to: '/assignments', label: 'Assignments', icon: ListChecks },
  { to: '/groups', label: 'Group Work', icon: Users },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/enrollment', label: 'Enrollment & Tuition', icon: Wallet },
  { to: '/planner', label: 'Study Planner', icon: CalendarClock },
  { to: '/notes', label: 'Notes', icon: StickyNote },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/profile', label: 'Profile', icon: UserCircle2 },
];

function NavList({ onNavigate }) {
  return (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
      {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            [
              'group flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-all duration-150',
              isActive
                ? 'border border-violet-400/30 bg-gradient-to-r from-violet-500/20 to-indigo-500/10 text-white shadow-[0_0_24px_-12px_rgba(139,92,246,0.8)]'
                : 'border border-transparent text-slate-400 hover:bg-white/5 hover:text-slate-100',
            ].join(' ')
          }
        >
          {({ isActive }) => (
            <>
              <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-violet-300' : 'text-slate-500 group-hover:text-slate-300'}`} />
              <span className="truncate">{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-3 px-5 py-5">
      <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-violet-400/30 bg-gradient-to-br from-violet-500/30 to-indigo-500/10 text-violet-200">
        <Sparkles className="h-5 w-5" />
      </span>
      <div>
        <p className="text-sm font-semibold leading-tight text-white">University Hub</p>
        <p className="text-[11px] text-slate-400">Personal academic OS</p>
      </div>
    </div>
  );
}

/** Desktop sidebar (fixed) */
export function DesktopSidebar() {
  return (
    <aside className="glass-card sticky top-4 ml-4 hidden h-[calc(100vh-2rem)] w-64 shrink-0 flex-col overflow-hidden rounded-2xl lg:flex">
      <Brand />
      <div className="mx-5 h-px bg-white/8" />
      <NavList />
      <div className="border-t border-white/8 px-5 py-3 text-[11px] leading-relaxed text-slate-500">
        Year 1 → Year 4 · all data stays in your local PostgreSQL database.
      </div>
    </aside>
  );
}

/** Mobile slide-over drawer */
export default function MobileSidebar({ open, onClose }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm" onClick={onClose} />
      <aside className="animate-slide-up absolute left-0 top-0 flex h-full w-72 flex-col border-r border-white/10 bg-night-900/95 shadow-2xl">
        <div className="flex items-center justify-between pr-3">
          <Brand />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mx-5 h-px bg-white/8" />
        <NavList onNavigate={onClose} />
      </aside>
    </div>
  );
}