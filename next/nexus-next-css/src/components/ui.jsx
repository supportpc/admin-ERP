'use client';

/** Small reusable UI pieces: Modal, Drawer, Confirm, Dropdown, Badge, PageHeader, Spinner, Empty. */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from '@/lib/router';
import { AlertTriangle, ChevronRight, Inbox, X } from 'lucide-react';
import { cx, humanize } from '../utils/format.js';
import { useClickOutside } from '../utils/hooks.js';

/* ---------- body scroll lock + Esc ---------- */
function useOverlay(open, onClose) {
  useEffect(() => {
    if (!open) return undefined;
    const h = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', h);
    document.body.classList.add('no-scroll');
    return () => { document.removeEventListener('keydown', h); document.body.classList.remove('no-scroll'); };
  }, [open, onClose]);
}

export function Modal({ open, onClose, title, subtitle, size = 'md', children, footer }) {
  useOverlay(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={cx('modal', `modal-${size}`)} role="dialog" aria-modal="true">
        <div className="modal-head">
          <div><h3>{title}</h3>{subtitle && <p className="muted small">{subtitle}</p>}</div>
          <button className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

export function Drawer({ open, onClose, title, children, footer, width = 520 }) {
  useOverlay(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="overlay overlay-drawer" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <aside className="drawer" style={{ '--drawer-w': `${width}px` }}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="drawer-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </aside>
    </div>,
    document.body
  );
}

export function Confirm({ open, title = 'Are you sure?', message, confirmText = 'Delete', danger = true, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  const run = async () => { setBusy(true); try { await onConfirm(); onClose(); } finally { setBusy(false); } };
  return (
    <Modal open={open} onClose={onClose} title="" size="sm"
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className={cx('btn', danger ? 'btn-danger' : 'btn-primary')} onClick={run} disabled={busy}>{busy && <Spinner />}{confirmText}</button></>}>
      <div className="confirm">
        <div className={cx('confirm-icon', danger && 'is-danger')}><AlertTriangle size={26} /></div>
        <h3>{title}</h3>
        {message && <p className="muted">{message}</p>}
      </div>
    </Modal>
  );
}

export function Dropdown({ icon, label, children, align = 'right', btnClass = 'btn btn-ghost btn-icon', title, menuClass, badge }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useClickOutside(ref, () => setOpen(false));
  return (
    <div className="dropdown" ref={ref}>
      <button type="button" className={btnClass} title={title} aria-label={title} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {icon}{label}{badge ? <span className="dot-badge">{badge}</span> : null}
      </button>
      {open && <div className={cx('dropdown-menu', align, menuClass)}>{typeof children === 'function' ? children(() => setOpen(false)) : children}</div>}
    </div>
  );
}

const TONES = {
  success: ['active', 'paid', 'published', 'won', 'present', 'approved', 'received', 'resolved', 'converted', 'in', 'processed', 'income', 'create', 'asset'],
  warning: ['pending', 'partial', 'negotiation', 'half_day', 'in_progress', 'contacted', 'on_leave', 'ordered', 'medium', 'proposal', 'adjust', 'update', 'reimbursed', 'liability'],
  danger: ['inactive', 'overdue', 'cancelled', 'lost', 'absent', 'rejected', 'failed', 'out', 'high', 'urgent', 'terminated', 'resigned', 'delete', 'expense', 'refunded'],
  info: ['sent', 'new', 'qualified', 'prospect', 'qualification', 'leave', 'open', 'login', 'payment', 'email', 'equity', 'holiday'],
};
export function Badge({ value, tone }) {
  if (value == null || value === '') return <span className="muted">—</span>;
  const v = String(value).toLowerCase();
  const t = tone || Object.keys(TONES).find((k) => TONES[k].includes(v)) || 'neutral';
  return <span className={`badge badge-${t}`}><i />{humanize(value)}</span>;
}

export function PageHeader({ title, subtitle, crumbs = [], actions }) {
  return (
    <div className="page-header">
      <div>
        {crumbs.length > 0 && (
          <nav className="crumbs">
            <Link to="/">Home</Link>
            {crumbs.map((c) => (
              <span key={c.label}><ChevronRight size={13} />{c.to ? <Link to={c.to}>{c.label}</Link> : c.label}</span>
            ))}
          </nav>
        )}
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

export const Spinner = ({ size = 16 }) => <span className="spinner" style={{ width: size, height: size }} />;

export function PageLoader() {
  return <div className="page-loader"><Spinner size={28} /></div>;
}

export function Empty({ icon: Icon = Inbox, title = 'Nothing here yet', text, action }) {
  return (
    <div className="empty">
      <div className="empty-icon"><Icon size={28} /></div>
      <h4>{title}</h4>
      {text && <p className="muted">{text}</p>}
      {action}
    </div>
  );
}
