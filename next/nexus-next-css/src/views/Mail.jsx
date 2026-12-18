'use client';

/**
 * Gmail-style mailbox: folders, search, select all / one, bulk actions,
 * reading pane, reply / reply-all / forward, drafts, compose window
 * (minimise / maximise), attachments and Gmail IMAP sync.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from '@/lib/router';
import {
  AlertOctagon, Archive, ArrowLeft, ChevronLeft, ChevronRight, File, Forward, Inbox, Mail as MailIcon, MailOpen, Maximize2, Menu,
  Minimize2, Paperclip, PenSquare, RefreshCw, Reply, ReplyAll, Search, Send, Star, Trash2, X, FileEdit,
} from 'lucide-react';
import { api, IS_MOCK } from '../api/index.js';
import { RichText } from '../components/FormBuilder.jsx';
import { Empty, Spinner } from '../components/ui.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useDebounce, useMediaQuery } from '../utils/hooks.js';
import { cx, fmtDateTime, initials, mailDate } from '../utils/format.js';

const FOLDERS = [
  { key: 'inbox', label: 'Inbox', icon: Inbox, count: 'inbox' },
  { key: 'starred', label: 'Starred', icon: Star },
  { key: 'sent', label: 'Sent', icon: Send },
  { key: 'drafts', label: 'Drafts', icon: FileEdit, count: 'drafts' },
  { key: 'archive', label: 'Archive', icon: Archive },
  { key: 'spam', label: 'Spam', icon: AlertOctagon, count: 'spam' },
  { key: 'trash', label: 'Trash', icon: Trash2 },
];
const LIMIT = 25;
const changed = () => window.dispatchEvent(new Event('mail:changed'));
const esc = (s = '') => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

export default function Mail() {
  const toast = useToast();
  const isMobile = useMediaQuery('(max-width: 900px)');
  const [params, setParams] = useSearchParams();
  const [folder, setFolder] = useState('inbox');
  const [search, setSearch] = useState('');
  const q = useDebounce(search.trim(), 350);
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ rows: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useState({});
  const [selected, setSelected] = useState(new Set());
  const [openId, setOpenId] = useState(null);
  const [current, setCurrent] = useState(null);
  const [compose, setCompose] = useState(null);
  const [foldersOpen, setFoldersOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, c] = await Promise.all([api.mailList({ folder, search: q, page, limit: LIMIT }), api.mailCounts()]);
      setData(list); setCounts(c); setSelected(new Set());
    } catch (e) { toast.error(e.message); }
    finally { setLoading(false); }
  }, [folder, q, page, toast]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [folder, q]);
  useEffect(() => { if (params.get('compose') === '1') { setCompose({}); params.delete('compose'); setParams(params, { replace: true }); } }, [params, setParams]);

  useEffect(() => {
    if (!openId) { setCurrent(null); return; }
    let alive = true;
    api.mailGet(openId).then((m) => { if (alive) { setCurrent(m); changed(); setData((d) => ({ ...d, rows: d.rows.map((r) => (r.id === m.id ? { ...r, is_read: 1 } : r)) })); } })
      .catch((e) => toast.error(e.message));
    return () => { alive = false; };
  }, [openId, toast]);

  const ids = data.rows.map((r) => r.id);
  const allSel = ids.length > 0 && ids.every((i) => selected.has(i));
  const someSel = selected.size > 0;
  const toggle = (id) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const bulk = async (action, list = [...selected]) => {
    if (!list.length) return;
    try {
      await api.mailBulk(list, action);
      if (['archive', 'spam', 'trash', 'delete', 'inbox'].includes(action) && list.includes(openId)) setOpenId(null);
      toast.success(action === 'trash' && folder === 'trash' ? 'Deleted forever' : 'Done');
      load(); changed();
    } catch (e) { toast.error(e.message); }
  };
  const star = async (row, e) => {
    e?.stopPropagation();
    await api.mailUpdate(row.id, { is_starred: row.is_starred ? 0 : 1 });
    setData((d) => ({ ...d, rows: d.rows.map((r) => (r.id === row.id ? { ...r, is_starred: r.is_starred ? 0 : 1 } : r)) }));
    if (current?.id === row.id) setCurrent((c) => ({ ...c, is_starred: c.is_starred ? 0 : 1 }));
  };

  const openRow = (row) => {
    if (row.folder === 'drafts') { api.mailGet(row.id).then((m) => setCompose({ draft_id: m.id, to: m.to_emails, cc: m.cc, bcc: m.bcc, subject: m.subject, html: m.body_html })); return; }
    setOpenId(row.id);
  };

  const sync = async () => {
    setSyncing(true);
    try { const r = await api.mailSync(); toast.success(`Fetched ${r.fetched} · ${r.imported} new`); load(); changed(); }
    catch (e) { toast.error(e.message); } finally { setSyncing(false); }
  };

  const reply = (mode) => {
    const m = current;
    const quote = `<br><br><div class="quote">On ${fmtDateTime(m.sent_at || m.created_at)}, ${esc(m.from_name || m.from_email)} wrote:<blockquote>${m.body_html || esc(m.body_text || '')}</blockquote></div>`;
    if (mode === 'forward') setCompose({ subject: `Fwd: ${m.subject || ''}`, html: `<br>---------- Forwarded message ----------<br>From: ${esc(m.from_email)}<br>Subject: ${esc(m.subject)}<br>${quote}` });
    else setCompose({ to: m.from_email, cc: mode === 'all' ? [m.to_emails, m.cc].filter(Boolean).join(', ') : '', subject: m.subject?.startsWith('Re:') ? m.subject : `Re: ${m.subject || ''}`, html: quote, in_reply_to: m.message_id });
  };

  const pages = Math.max(1, Math.ceil(data.total / LIMIT));
  const showList = !isMobile || !openId;
  const showReader = !isMobile || openId;

  return (
    <div className={cx('mail', openId && 'has-open')}>
      {/* ---------- folders ---------- */}
      <aside className={cx('mail-folders card', foldersOpen && 'is-open')}>
        <button className="btn btn-primary btn-block btn-lg compose-btn" onClick={() => { setCompose({}); setFoldersOpen(false); }}><PenSquare size={18} />Compose</button>
        <nav>
          {FOLDERS.map((f) => (
            <button key={f.key} className={cx('folder', folder === f.key && 'active')} onClick={() => { setFolder(f.key); setOpenId(null); setFoldersOpen(false); }}>
              <f.icon size={17} /><span>{f.label}</span>{f.count && counts[f.count] > 0 && <b>{counts[f.count]}</b>}
            </button>
          ))}
        </nav>
        <div className="mail-conn">
          <span className={cx('dot', counts.smtp ? 'on' : 'off')} />{counts.smtp ? 'Gmail connected' : IS_MOCK ? 'Demo mailbox' : 'SMTP not configured'}
          <small>{counts.smtp ? 'Sending via Gmail SMTP' : 'Add Gmail App Password in .env.local'}</small>
        </div>
      </aside>
      {foldersOpen && <div className="sidebar-backdrop" onClick={() => setFoldersOpen(false)} />}

      {/* ---------- list ---------- */}
      {showList && (
        <section className="mail-list card">
          <div className="mail-toolbar">
            <button className="btn btn-ghost btn-icon show-mobile-mail" onClick={() => setFoldersOpen(true)} aria-label="Folders"><Menu size={18} /></button>
            <input type="checkbox" checked={allSel} ref={(el) => { if (el) el.indeterminate = someSel && !allSel; }} onChange={() => setSelected(allSel ? new Set() : new Set(ids))} aria-label="Select all" />
            {someSel ? (
              <div className="mail-bulk">
                {folder !== 'archive' && <button className="btn btn-ghost btn-icon btn-sm" title="Archive" onClick={() => bulk('archive')}><Archive size={16} /></button>}
                {folder !== 'spam' ? <button className="btn btn-ghost btn-icon btn-sm" title="Report spam" onClick={() => bulk('spam')}><AlertOctagon size={16} /></button>
                  : <button className="btn btn-ghost btn-sm" onClick={() => bulk('inbox')}>Not spam</button>}
                <button className="btn btn-ghost btn-icon btn-sm" title={folder === 'trash' ? 'Delete forever' : 'Delete'} onClick={() => bulk('trash')}><Trash2 size={16} /></button>
                <button className="btn btn-ghost btn-icon btn-sm" title="Mark as read" onClick={() => bulk('read')}><MailOpen size={16} /></button>
                <button className="btn btn-ghost btn-icon btn-sm" title="Mark as unread" onClick={() => bulk('unread')}><MailIcon size={16} /></button>
                <button className="btn btn-ghost btn-icon btn-sm" title="Star" onClick={() => bulk('star')}><Star size={16} /></button>
                <span className="muted small">{selected.size} selected</span>
              </div>
            ) : (
              <>
                <div className="search-box grow"><Search size={15} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search mail" />{search && <button className="icon-btn" onClick={() => setSearch('')}><X size={14} /></button>}</div>
                <button className="btn btn-ghost btn-icon" title="Sync with Gmail" onClick={sync} disabled={syncing}><RefreshCw size={16} className={syncing ? 'spin' : ''} /></button>
              </>
            )}
          </div>

          <div className="mail-rows">
            {loading && !data.rows.length && Array.from({ length: 8 }, (_, i) => <div key={i} className="mail-row"><span className="skeleton" style={{ height: 34 }} /></div>)}
            {!loading && !data.rows.length && <Empty icon={Inbox} title={`No mail in ${folder}`} text={q ? 'Try another search.' : 'Messages will show up here.'} />}
            {data.rows.map((m) => (
              <div key={m.id} className={cx('mail-row', !m.is_read && 'unread', selected.has(m.id) && 'selected', openId === m.id && 'active')} onClick={() => openRow(m)}>
                <input type="checkbox" checked={selected.has(m.id)} onClick={(e) => e.stopPropagation()} onChange={() => toggle(m.id)} aria-label="Select" />
                <button className={cx('star', m.is_starred && 'on')} onClick={(e) => star(m, e)} aria-label="Star"><Star size={16} /></button>
                <span className="avatar sm">{initials(['sent', 'drafts'].includes(m.folder) ? m.to_emails : m.from_name || m.from_email)}</span>
                <div className="mail-row-main">
                  <div className="mail-row-top">
                    <span className="mail-from">{m.folder === 'drafts' ? <em className="text-danger">Draft</em> : ['sent'].includes(m.folder) ? `To: ${m.to_emails}` : (m.from_name || m.from_email)}</span>
                    <span className="mail-date">{m.has_attachments ? <Paperclip size={13} /> : null}{mailDate(m.date)}</span>
                  </div>
                  <div className="mail-subject"><b>{m.subject || '(no subject)'}</b><span> — {m.snippet}</span></div>
                </div>
              </div>
            ))}
          </div>

          <div className="mail-pager">
            <span className="muted small">{data.total ? `${(page - 1) * LIMIT + 1}–${Math.min(page * LIMIT, data.total)} of ${data.total}` : '0'}</span>
            <button className="btn btn-ghost btn-icon btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Newer"><ChevronLeft size={16} /></button>
            <button className="btn btn-ghost btn-icon btn-sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)} aria-label="Older"><ChevronRight size={16} /></button>
          </div>
        </section>
      )}

      {/* ---------- reader ---------- */}
      {showReader && (
        <section className="mail-reader card">
          {!openId && <Empty icon={MailOpen} title="Select an email to read" text="Choose a message from the list." />}
          {openId && !current && <div className="page-loader"><Spinner size={24} /></div>}
          {current && (
            <>
              <div className="reader-toolbar">
                <button className="btn btn-ghost btn-icon" onClick={() => setOpenId(null)} aria-label="Back"><ArrowLeft size={18} /></button>
                <div className="grow" />
                <button className="btn btn-ghost btn-icon" title="Archive" onClick={() => bulk('archive', [current.id])}><Archive size={17} /></button>
                <button className="btn btn-ghost btn-icon" title="Spam" onClick={() => bulk('spam', [current.id])}><AlertOctagon size={17} /></button>
                <button className="btn btn-ghost btn-icon" title="Delete" onClick={() => bulk('trash', [current.id])}><Trash2 size={17} /></button>
                <button className="btn btn-ghost btn-icon" title="Mark unread" onClick={() => { bulk('unread', [current.id]); setOpenId(null); }}><MailIcon size={17} /></button>
                <button className={cx('btn btn-ghost btn-icon star', current.is_starred && 'on')} title="Star" onClick={() => star(current)}><Star size={17} /></button>
              </div>
              <div className="reader-body">
                <h2>{current.subject || '(no subject)'}</h2>
                <div className="reader-from">
                  <span className="avatar">{initials(current.from_name || current.from_email)}</span>
                  <div className="grow">
                    <b>{current.from_name}</b> <span className="muted small">&lt;{current.from_email}&gt;</span>
                    <small className="muted d-block">to {current.to_emails}{current.cc && `, cc ${current.cc}`}</small>
                  </div>
                  <small className="muted">{fmtDateTime(current.sent_at || current.created_at)}</small>
                </div>
                <SafeHtml html={current.body_html || `<pre>${esc(current.body_text || '')}</pre>`} />
                {current.attachments?.length > 0 && (
                  <div className="attachments">
                    {current.attachments.map((a) => <a key={a.id} className="attachment" href={a.url} target="_blank" rel="noreferrer"><File size={16} />{a.filename}<small>{a.size ? `${Math.round(a.size / 1024)} KB` : ''}</small></a>)}
                  </div>
                )}
                <div className="reader-actions">
                  <button className="btn btn-ghost" onClick={() => reply('reply')}><Reply size={16} />Reply</button>
                  <button className="btn btn-ghost" onClick={() => reply('all')}><ReplyAll size={16} />Reply all</button>
                  <button className="btn btn-ghost" onClick={() => reply('forward')}><Forward size={16} />Forward</button>
                </div>
              </div>
            </>
          )}
        </section>
      )}

      {compose && <Compose initial={compose} onClose={() => { setCompose(null); load(); changed(); }} />}
    </div>
  );
}

/** Email HTML is shown in a sandboxed iframe (no scripts) so it can't affect the panel. */
function SafeHtml({ html }) {
  const ref = useRef(null);
  const [h, setH] = useState(200);
  const doc = `<!doctype html><html><head><base target="_blank"><style>body{font:14px/1.6 Inter,system-ui,sans-serif;color:#1f2937;margin:0;word-wrap:break-word}img{max-width:100%;height:auto}blockquote{margin:8px 0;padding-left:12px;border-left:3px solid #ddd;color:#555}pre{white-space:pre-wrap}</style></head><body>${html}</body></html>`;
  return (
    <iframe ref={ref} title="Email content" className="mail-frame" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" srcDoc={doc} style={{ height: h }}
      onLoad={() => { try { setH(ref.current.contentDocument.body.scrollHeight + 24); } catch { /* ignore */ } }} />
  );
}

function Compose({ initial, onClose }) {
  const toast = useToast();
  const [m, setM] = useState({ to: '', cc: '', bcc: '', subject: '', html: '', ...initial });
  const [showCc, setShowCc] = useState(Boolean(initial.cc || initial.bcc));
  const [files, setFiles] = useState([]);
  const [mode, setMode] = useState('normal'); // normal | min | max
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const set = (k, v) => setM((x) => ({ ...x, [k]: v }));

  const hasContent = m.to || m.subject || String(m.html).replace(/<[^>]+>/g, '').trim();

  const send = async () => {
    if (!m.to.trim()) { toast.error('Add at least one recipient'); return; }
    setBusy(true);
    try {
      const r = await api.mailSend({ to: m.to, cc: m.cc, bcc: m.bcc, subject: m.subject, html: m.html, draft_id: m.draft_id, in_reply_to: m.in_reply_to, files });
      toast.success(r.smtp ? 'Message sent' : 'Saved to Sent (SMTP not configured)');
      onClose();
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  const close = async () => {
    if (hasContent) {
      try { await api.mailSaveDraft({ id: m.draft_id, to: m.to, cc: m.cc, bcc: m.bcc, subject: m.subject, html: m.html }); toast.info('Draft saved'); } catch { /* ignore */ }
    }
    onClose();
  };
  const discard = async () => {
    if (m.draft_id) await api.mailBulk([m.draft_id], 'trash').catch(() => {});
    onClose();
  };

  return (
    <div className={cx('compose', `compose-${mode}`)}>
      <div className="compose-head" onClick={() => mode === 'min' && setMode('normal')}>
        <strong>{m.subject || 'New message'}</strong>
        <div onClick={(e) => e.stopPropagation()}>
          <button onClick={() => setMode(mode === 'min' ? 'normal' : 'min')} aria-label="Minimise"><Minimize2 size={15} /></button>
          <button onClick={() => setMode(mode === 'max' ? 'normal' : 'max')} aria-label="Maximise" className="hide-mobile"><Maximize2 size={15} /></button>
          <button onClick={close} aria-label="Close"><X size={16} /></button>
        </div>
      </div>
      {mode !== 'min' && (
        <>
          <div className="compose-fields">
            <div className="compose-line"><span>To</span><input value={m.to} onChange={(e) => set('to', e.target.value)} placeholder="name@example.com, other@example.com" autoFocus={!m.to} />
              {!showCc && <button className="btn-link small" onClick={() => setShowCc(true)}>Cc Bcc</button>}</div>
            {showCc && <div className="compose-line"><span>Cc</span><input value={m.cc} onChange={(e) => set('cc', e.target.value)} /></div>}
            {showCc && <div className="compose-line"><span>Bcc</span><input value={m.bcc} onChange={(e) => set('bcc', e.target.value)} /></div>}
            <div className="compose-line"><input value={m.subject} onChange={(e) => set('subject', e.target.value)} placeholder="Subject" /></div>
          </div>
          <div className="compose-body"><RichText value={m.html} onChange={(v) => set('html', v)} minHeight={mode === 'max' ? 360 : 200} /></div>
          {files.length > 0 && (
            <div className="attachments pad-x">
              {files.map((f, i) => <span key={f.name + i} className="attachment"><Paperclip size={14} />{f.name}<small>{Math.round(f.size / 1024)} KB</small><button onClick={() => setFiles((l) => l.filter((_, j) => j !== i))} aria-label="Remove"><X size={12} /></button></span>)}
            </div>
          )}
          <div className="compose-foot">
            <button className="btn btn-primary" onClick={send} disabled={busy}>{busy ? <Spinner /> : <Send size={16} />}Send</button>
            <button className="btn btn-ghost btn-icon" title="Attach files" onClick={() => fileRef.current?.click()}><Paperclip size={17} /></button>
            <input ref={fileRef} type="file" multiple hidden onChange={(e) => { setFiles((l) => [...l, ...Array.from(e.target.files || [])].slice(0, 10)); e.target.value = ''; }} />
            <div className="grow" />
            <button className="btn btn-ghost btn-icon text-danger" title="Discard" onClick={discard}><Trash2 size={17} /></button>
          </div>
        </>
      )}
    </div>
  );
}
