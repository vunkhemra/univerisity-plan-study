import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Menu, LogOut, ChevronDown, Search, Bell } from 'lucide-react';
import { NAV_ITEMS } from './Sidebar.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { initials } from '../../utils/date.js';

export default function Topbar({ onMenuClick }) {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const pageMeta = useMemo(() => {
    const item = NAV_ITEMS.find((entry) => (entry.end ? location.pathname === entry.to : location.pathname.startsWith(entry.to)));
    return item || { label: 'University Hub', icon: null };
  }, [location.pathname]);

  const handleLogout = async () => {
    setMenuOpen(false);
    try {
      await logout();
      toast.info('Signed out.');
      navigate('/login', { replace: true });
    } catch (error) {
      toast.error(error.message || 'Could not sign out.');
    }
  };

  return (
    <header className="glass-card sticky top-4 z-30 mb-4 flex items-center justify-between gap-3 rounded-2xl px-3 py-2.5 sm:px-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="rounded-lg border border-white/10 bg-white/5 p-2 text-slate-300 transition hover:bg-white/10 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-violet-300/80">University Hub</p>
          <p className="text-sm font-semibold text-white">{pageMeta.label}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => navigate('/assignments')}
          className="hidden rounded-lg border border-white/10 bg-white/5 p-2 text-slate-400 transition hover:bg-white/10 hover:text-white sm:inline-flex"
          aria-label="Open assignments"
          title="Assignments"
        >
          <Search className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => navigate('/planner')}
          className="hidden rounded-lg border border-white/10 bg-white/5 p-2 text-slate-400 transition hover:bg-white/10 hover:text-white sm:inline-flex"
          aria-label="Open study planner"
          title="Study planner"
        >
          <Bell className="h-4 w-4" />
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 py-1.5 pl-1.5 pr-2.5 transition hover:bg-white/10"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-indigo-500 text-[11px] font-semibold text-white">
              {initials(user?.name || 'Student')}
            </span>
            <span className="hidden text-left sm:block">
              <span className="block max-w-[140px] truncate text-xs font-medium text-slate-100">{user?.name}</span>
              <span className="block max-w-[140px] truncate text-[10px] text-slate-400">{user?.major || user?.email}</span>
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {menuOpen ? (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 z-40 mt-2 w-56 overflow-hidden rounded-xl border border-white/10 bg-night-900/95 p-1.5 shadow-2xl backdrop-blur-xl">
                <div className="px-3 py-2">
                  <p className="truncate text-sm font-medium text-white">{user?.name}</p>
                  <p className="truncate text-xs text-slate-400">{user?.email}</p>
                </div>
                <div className="my-1 h-px bg-white/8" />
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    navigate('/profile');
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-200 hover:bg-white/8"
                >
                  Profile &amp; settings
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-rose-200 hover:bg-rose-500/15"
                >
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </header>
  );
}