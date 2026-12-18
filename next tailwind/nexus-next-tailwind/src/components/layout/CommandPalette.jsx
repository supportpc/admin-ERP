'use client';

// Ctrl+K global search: jump to any page or run a quick action with the keyboard.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from '@/lib/router';
import { CornerDownLeft, FileText, Mail, Moon, Plus, Search } from 'lucide-react';
import { ALL_MENU_ITEMS } from '../../config/menu.js';
import { useTheme } from '../../context/ThemeContext.jsx';
import { cx } from '../../utils/format.js';

export default function CommandPalette({ onClose }) {
  const navigate = useNavigate();
  const { toggleMode } = useTheme();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef(null);

  const items = useMemo(() => {
    const actions = [
      { label: 'Create new invoice', section: 'Actions', icon: Plus, run: () => navigate('/invoices/new') },
      { label: 'Compose email', section: 'Actions', icon: Mail, run: () => navigate('/mail?compose=1') },
      { label: 'Toggle dark / light mode', section: 'Actions', icon: Moon, run: toggleMode },
      { label: 'Open reports', section: 'Actions', icon: FileText, run: () => navigate('/reports') },
    ];
    const pages = ALL_MENU_ITEMS.map((i) => ({ ...i, run: () => navigate(i.to) }));
    const t = q.trim().toLowerCase();
    return [...actions, ...pages].filter((i) => !t || `${i.label} ${i.section}`.toLowerCase().includes(t));
  }, [q, navigate, toggleMode]);

  useEffect(() => { setActive(0); }, [q]);
  useEffect(() => { listRef.current?.querySelector('.is-active')?.scrollIntoView({ block: 'nearest' }); }, [active]);

  const run = (i) => { if (!i) return; onClose(); i.run(); };
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); run(items[active]); }
    else if (e.key === 'Escape') onClose();
  };

  return createPortal(
    <div className="overlay overlay-top" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette" role="dialog" aria-label="Search">
        <div className="palette-input">
          <Search size={18} />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} placeholder="Type a page name or action…" />
          <kbd>Esc</kbd>
        </div>
        <div className="palette-list" ref={listRef}>
          {items.length === 0 && <p className="muted pad">No results for “{q}”</p>}
          {items.map((i, idx) => (
            <button key={`${i.section}-${i.label}`} className={cx('palette-item', idx === active && 'is-active')} onMouseEnter={() => setActive(idx)} onClick={() => run(i)}>
              <i.icon size={17} /><span>{i.label}</span><small>{i.section}</small>{idx === active && <CornerDownLeft size={14} className="muted" />}
            </button>
          ))}
        </div>
      </div>
    </div>,
    document.body
  );
}
