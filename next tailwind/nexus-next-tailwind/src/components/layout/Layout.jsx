'use client';

import { Suspense, useEffect, useState } from 'react';
import { useLocation } from '@/lib/router';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';
import CommandPalette from './CommandPalette.jsx';
import { PageLoader } from '../ui.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useMediaQuery } from '../../utils/hooks.js';
import { cx } from '../../utils/format.js';

export default function Layout({ children }) {
  const { theme, setTheme } = useTheme();
  const isMobile = useMediaQuery('(max-width: 991px)');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => { setMobileOpen(false); window.scrollTo({ top: 0 }); }, [pathname]);
  useEffect(() => { if (!isMobile) setMobileOpen(false); }, [isMobile]);

  // Ctrl/Cmd + K opens global search
  useEffect(() => {
    const h = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(true); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const collapsed = !isMobile && theme.collapsed;
  const toggleMenu = () => (isMobile ? setMobileOpen((o) => !o) : setTheme({ collapsed: !theme.collapsed }));

  return (
    <div className={cx('app', collapsed && 'is-collapsed', mobileOpen && 'is-mobile-open')}>
      <Sidebar collapsed={collapsed} onNavigate={() => setMobileOpen(false)} />
      {mobileOpen && <div className="sidebar-backdrop" onClick={() => setMobileOpen(false)} />}
      <div className="main">
        <Topbar onMenu={toggleMenu} onSearch={() => setPalette(true)} collapsed={collapsed} />
        <main className="content">
          <Suspense fallback={<PageLoader />}>
            <div className="page-enter" key={pathname}>{children}</div>
          </Suspense>
        </main>
      </div>
      {palette && <CommandPalette onClose={() => setPalette(false)} />}
    </div>
  );
}
