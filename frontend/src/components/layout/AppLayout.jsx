import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import MobileSidebar, { DesktopSidebar } from './Sidebar.jsx';
import Topbar from './Topbar.jsx';

/**
 * App shell: fixed sidebar on desktop, slide-over drawer on mobile,
 * sticky top bar, and routed page content.
 */
export default function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen w-full">
      <DesktopSidebar />
      <MobileSidebar open={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="min-w-0 flex-1 px-3 pb-10 pt-4 sm:px-5">
        <Topbar onMenuClick={() => setMobileOpen(true)} />
        <main className="animate-fade-in mx-auto w-full max-w-7xl">
          <Outlet />
        </main>
      </div>
    </div>
  );
}