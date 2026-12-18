'use client';

import { useState } from 'react';
import { Link, useNavigate } from '@/lib/router';
import {
  AlertTriangle, Bell, Check, Contact, FileText, LogOut, Mail, Menu, Monitor, Moon, Package, Palette, PanelLeftClose,
  PenSquare, Plus, Search, Settings, Sun, Target, User, Users,
} from 'lucide-react';
import { Dropdown } from '../ui.jsx';
import { useTheme, ACCENTS } from '../../context/ThemeContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { api, IS_MOCK } from '../../api/index.js';
import { cx, humanize, initials, money } from '../../utils/format.js';

const QUICK = [
  { label: 'New Invoice', to: '/invoices/new', icon: FileText },
  { label: 'New Customer', to: '/m/customers?new=1', icon: Users },
  { label: 'New Lead', to: '/m/leads?new=1', icon: Target },
  { label: 'New Employee', to: '/m/employees?new=1', icon: Contact },
  { label: 'New Product', to: '/m/products?new=1', icon: Package },
  { label: 'New Blog Post', to: '/m/posts?new=1', icon: PenSquare },
  { label: 'Compose Email', to: '/mail?compose=1', icon: Mail },
];

export default function Topbar({ onMenu, onSearch, collapsed }) {
  const { theme, setTheme, resolvedMode, toggleMode } = useTheme();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [notes, setNotes] = useState(null);

  const loadNotes = () => {
    if (notes) return;
    api.dashboard().then((d) => {
      const list = [];
      const overdue = d.invoiceStatus.find((s) => s.name === 'overdue')?.value || 0;
      if (overdue) list.push({ icon: AlertTriangle, tone: 'danger', title: `${overdue} overdue invoice${overdue > 1 ? 's' : ''}`, text: `${money(d.kpis.outstanding)} outstanding`, to: '/invoices' });
      d.lowStock.slice(0, 4).forEach((p) => list.push({ icon: Package, tone: 'warning', title: `Low stock: ${p.name}`, text: `${Number(p.stock_qty)} left (reorder at ${Number(p.reorder_level)})`, to: '/m/products' }));
      if (d.kpis.newLeads) list.push({ icon: Target, tone: 'info', title: `${d.kpis.newLeads} new leads`, text: 'Waiting for first contact', to: '/m/leads' });
      if (d.kpis.openTickets) list.push({ icon: Bell, tone: 'info', title: `${d.kpis.openTickets} open tickets`, text: 'Customer support queue', to: '/m/tickets' });
      setNotes(list);
    }).catch(() => setNotes([]));
  };

  return (
    <header className="topbar">
      <button className="btn btn-ghost btn-icon" onClick={onMenu} aria-label="Toggle menu" title="Toggle menu">
        {collapsed ? <Menu size={20} /> : <><Menu size={20} className="show-mobile" /><PanelLeftClose size={20} className="hide-mobile" /></>}
      </button>

      <button className="topbar-search" onClick={onSearch} aria-label="Search">
        <Search size={16} /><span>Search pages, actions…</span><kbd>Ctrl K</kbd>
      </button>

      <div className="topbar-right">
        {IS_MOCK && <span className="demo-pill hide-sm" title="Data is stored in this browser. Set VITE_USE_MOCK=false to use the API.">Demo data</span>}

        <Dropdown icon={<Plus size={18} />} label={<span className="hide-sm">Create</span>} btnClass="btn btn-primary btn-sm" title="Quick create">
          {(close) => (<>
            <div className="dropdown-title">Quick create</div>
            {QUICK.map((q) => <button key={q.label} className="dropdown-item" onClick={() => { close(); navigate(q.to); }}><q.icon size={16} />{q.label}</button>)}
          </>)}
        </Dropdown>

        <Dropdown icon={<Palette size={19} />} title="Theme colour" menuClass="theme-menu">
          <div className="dropdown-title">Mode</div>
          <div className="seg">
            {[['light', Sun], ['dark', Moon], ['system', Monitor]].map(([m, Icon]) => (
              <button key={m} className={cx(theme.mode === m && 'active')} onClick={() => setTheme({ mode: m })}><Icon size={14} />{humanize(m)}</button>
            ))}
          </div>
          <div className="dropdown-title">Accent colour</div>
          <div className="swatches">
            {ACCENTS.map((c) => (
              <button key={c} className="swatch" style={{ background: c }} onClick={() => setTheme({ accent: c })} aria-label={`Accent ${c}`}>
                {theme.accent === c && <Check size={14} />}
              </button>
            ))}
            <label className="swatch swatch-custom" title="Custom colour"><input type="color" value={theme.accent} onChange={(e) => setTheme({ accent: e.target.value })} />+</label>
          </div>
          <div className="dropdown-title">Sidebar style</div>
          <div className="seg">
            {['light', 'dark', 'brand'].map((s) => <button key={s} className={cx(theme.sidebar === s && 'active')} onClick={() => setTheme({ sidebar: s })}>{humanize(s)}</button>)}
          </div>
          <Link to="/settings?tab=appearance" className="dropdown-link">More appearance settings →</Link>
        </Dropdown>

        <button className="btn btn-ghost btn-icon" onClick={toggleMode} title={resolvedMode === 'dark' ? 'Light mode' : 'Dark mode'} aria-label="Toggle dark mode">
          {resolvedMode === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
        </button>

        <div onMouseDown={loadNotes} onTouchStart={loadNotes}>
          <Dropdown icon={<Bell size={19} />} title="Notifications" menuClass="notif-menu" badge={notes?.length || null}>
            {(close) => (<>
              <div className="dropdown-title">Notifications</div>
              {!notes && <p className="muted small pad">Loading…</p>}
              {notes?.length === 0 && <p className="muted small pad">You're all caught up 🎉</p>}
              {notes?.map((n) => (
                <button key={n.title} className="notif" onClick={() => { close(); navigate(n.to); }}>
                  <span className={`notif-icon tone-${n.tone}`}><n.icon size={16} /></span>
                  <span><strong>{n.title}</strong><small>{n.text}</small></span>
                </button>
              ))}
            </>)}
          </Dropdown>
        </div>

        <Dropdown icon={<span className="avatar sm">{initials(user?.name)}</span>} btnClass="btn btn-ghost profile-btn" title="Account">
          {(close) => (<>
            <div className="profile-head"><span className="avatar">{initials(user?.name)}</span><div><strong>{user?.name}</strong><small>{user?.email}</small></div></div>
            <button className="dropdown-item" onClick={() => { close(); navigate('/settings?tab=profile'); }}><User size={16} />My profile</button>
            <button className="dropdown-item" onClick={() => { close(); navigate('/settings'); }}><Settings size={16} />Settings</button>
            <button className="dropdown-item" onClick={() => { close(); navigate('/mail'); }}><Mail size={16} />Mailbox</button>
            <hr />
            <button className="dropdown-item text-danger" onClick={logout}><LogOut size={16} />Logout</button>
          </>)}
        </Dropdown>
      </div>
    </header>
  );
}
