'use client';

import { useEffect, useState } from 'react';
import { NavLink } from '@/lib/router';
import { ChevronDown, LogOut, Search, X } from 'lucide-react';
import { MENU } from '../../config/menu.js';
import { api } from '../../api/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { cx, humanize, initials } from '../../utils/format.js';

export default function Sidebar({ collapsed, onNavigate }) {
  const { user, logout } = useAuth();
  const [q, setQ] = useState('');
  const [closed, setClosed] = useState(() => { try { return JSON.parse(window.localStorage.getItem('nx_closed_sections')) || []; } catch { return []; } });
  const [unread, setUnread] = useState(0);

  useEffect(() => { localStorage.setItem('nx_closed_sections', JSON.stringify(closed)); }, [closed]);

  // Unread mail badge – refreshes when the mailbox changes
  useEffect(() => {
    const load = () => api.mailCounts().then((c) => setUnread(c.inbox || 0)).catch(() => {});
    load();
    window.addEventListener('mail:changed', load);
    const t = setInterval(load, 60000);
    return () => { window.removeEventListener('mail:changed', load); clearInterval(t); };
  }, []);

  const term = q.trim().toLowerCase();
  const sections = MENU
    .map((s) => ({ ...s, items: s.items.filter((i) => !term || i.label.toLowerCase().includes(term) || s.section.toLowerCase().includes(term)) }))
    .filter((s) => s.items.length);
  const toggle = (name) => setClosed((c) => (c.includes(name) ? c.filter((x) => x !== name) : [...c, name]));

  return (
    <aside className="sidebar" aria-label="Main menu">
      <div className="sidebar-brand">
        <div className="brand-logo">N</div>
        <div className="brand-text"><strong>Nexus</strong><small>ERP · CRM · CMS</small></div>
      </div>

      <div className="sidebar-search">
        <Search size={15} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search menu…" aria-label="Search menu" />
        {q && <button onClick={() => setQ('')} aria-label="Clear"><X size={13} /></button>}
      </div>

      <nav className="sidebar-nav">
        {sections.map((s) => {
          const isClosed = !term && !collapsed && closed.includes(s.section);
          return (
            <div key={s.section} className="nav-section">
              <button className="nav-section-title" onClick={() => toggle(s.section)} aria-expanded={!isClosed}>
                <span>{s.section}</span><ChevronDown size={13} className={cx('chev', isClosed && 'is-closed')} />
              </button>
              <div className={cx('nav-items', isClosed && 'is-closed')}>
                {s.items.map((i) => (
                  <NavLink key={i.to} to={i.to} end={i.to === '/'} onClick={onNavigate} title={collapsed ? i.label : undefined}
                    className={({ isActive }) => cx('nav-link', isActive && 'active')}>
                    <i.icon size={18} strokeWidth={1.9} />
                    <span className="nav-label">{i.label}</span>
                    {i.badge === 'mail' && unread > 0 && <span className="nav-badge">{unread > 99 ? '99+' : unread}</span>}
                  </NavLink>
                ))}
              </div>
            </div>
          );
        })}
        {!sections.length && <p className="sidebar-empty">No menu matches “{q}”</p>}
      </nav>

      <div className="sidebar-footer">
        <div className="avatar">{initials(user?.name)}</div>
        <div className="sidebar-user">
          <strong>{user?.name}</strong>
          <small>{humanize(user?.role || 'admin')}</small>
        </div>
        <button className="btn btn-ghost btn-icon btn-sm" onClick={logout} title="Logout" aria-label="Logout"><LogOut size={16} /></button>
      </div>
    </aside>
  );
}
