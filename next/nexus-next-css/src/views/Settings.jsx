'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from '@/lib/router';
import { Building2, Check, FileText, KeyRound, Mail, Monitor, Moon, Palette, RotateCcw, Save, Sun, User } from 'lucide-react';
import { api, IS_MOCK } from '../api/index.js';
import { ImageInput } from '../components/FormBuilder.jsx';
import { PageHeader, PageLoader, Spinner } from '../components/ui.jsx';
import { ACCENTS, useTheme } from '../context/ThemeContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { cx, humanize, INDIAN_STATES } from '../utils/format.js';

const TABS = [
  { key: 'company', label: 'Company', icon: Building2 },
  { key: 'invoice', label: 'Invoice', icon: FileText },
  { key: 'appearance', label: 'Appearance', icon: Palette },
  { key: 'email', label: 'Email (Gmail)', icon: Mail },
  { key: 'profile', label: 'My profile', icon: User },
];

export default function Settings() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'company';
  const toast = useToast();
  const [s, setS] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { api.getSettings().then(setS).catch((e) => toast.error(e.message)); }, [toast]);
  const set = (k, v) => setS((x) => ({ ...x, [k]: v }));
  const save = async () => {
    setSaving(true);
    try { setS(await api.saveSettings(s)); toast.success('Settings saved'); } catch (e) { toast.error(e.message); } finally { setSaving(false); }
  };

  const F = ({ k, label, type = 'text', rows, full, options, hint }) => (
    <label className={cx('field', full && 'col-full')}>
      <span className="field-label">{label}</span>
      {options ? <select className="input" value={s[k] || ''} onChange={(e) => set(k, e.target.value)}><option value="">Select</option>{options.map((o) => <option key={o}>{o}</option>)}</select>
        : rows ? <textarea className="input" rows={rows} value={s[k] || ''} onChange={(e) => set(k, e.target.value)} />
          : <input className="input" type={type} value={s[k] || ''} onChange={(e) => set(k, e.target.value)} />}
      {hint && <small className="field-hint">{hint}</small>}
    </label>
  );

  return (
    <>
      <PageHeader title="Settings" subtitle="Company profile, invoice defaults, theme and account" crumbs={[{ label: 'Settings' }]} />
      <div className="settings">
        <nav className="settings-tabs card">
          {TABS.map((t) => (
            <button key={t.key} className={cx('settings-tab', tab === t.key && 'active')} onClick={() => setParams({ tab: t.key })}><t.icon size={17} />{t.label}</button>
          ))}
        </nav>

        <div className="settings-body">
          {['company', 'invoice'].includes(tab) && !s && <PageLoader />}

          {tab === 'company' && s && (
            <div className="card pad">
              <h3 className="section-title">Company profile</h3>
              <p className="muted small mb-16">Shown on invoices, emails and reports.</p>
              <div className="form-grid">
                <div className="field col-full"><span className="field-label">Logo</span><ImageInput value={s.company_logo} onChange={(v) => set('company_logo', v)} /></div>
                {F({ k: 'company_name', label: 'Company name' })}
                {F({ k: 'company_email', label: 'Email', type: 'email' })}
                {F({ k: 'company_phone', label: 'Phone' })}
                {F({ k: 'company_website', label: 'Website' })}
                {F({ k: 'company_gstin', label: 'GSTIN' })}
                {F({ k: 'company_pan', label: 'PAN' })}
                {F({ k: 'company_address', label: 'Address', full: true })}
                {F({ k: 'company_city', label: 'City' })}
                {F({ k: 'company_state', label: 'State', options: INDIAN_STATES, hint: 'Used to decide CGST+SGST or IGST' })}
                {F({ k: 'company_pincode', label: 'Pincode' })}
              </div>
              <div className="form-actions"><button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? <Spinner /> : <Save size={16} />}Save changes</button></div>
            </div>
          )}

          {tab === 'invoice' && s && (
            <div className="card pad">
              <h3 className="section-title">Invoice defaults</h3>
              <div className="form-grid">
                {F({ k: 'invoice_prefix', label: 'Invoice number prefix', hint: 'e.g. INV-, NX/24-25/' })}
                {F({ k: 'payment_due_days', label: 'Default due days', type: 'number' })}
                {F({ k: 'signature_label', label: 'Signature label' })}
                {F({ k: 'currency', label: 'Currency', options: ['INR', 'USD', 'EUR', 'AED', 'GBP'] })}
                {F({ k: 'bank_details', label: 'Bank details (printed on invoice)', rows: 5, full: true })}
                {F({ k: 'invoice_notes', label: 'Default notes', rows: 2, full: true })}
                {F({ k: 'invoice_terms', label: 'Default terms & conditions', rows: 4, full: true })}
              </div>
              <div className="form-actions"><button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? <Spinner /> : <Save size={16} />}Save changes</button></div>
            </div>
          )}

          {tab === 'appearance' && <Appearance />}
          {tab === 'email' && <EmailHelp />}
          {tab === 'profile' && <Profile />}
        </div>
      </div>
    </>
  );
}

function Appearance() {
  const { theme, setTheme, resetTheme } = useTheme();
  const toast = useToast();
  return (
    <div className="card pad">
      <h3 className="section-title">Appearance</h3>
      <p className="muted small mb-16">Changes apply instantly and are saved in this browser.</p>

      <h4 className="sub-title">Theme mode</h4>
      <div className="choice-grid">
        {[['light', Sun, 'Light'], ['dark', Moon, 'Dark'], ['system', Monitor, 'System']].map(([m, Icon, l]) => (
          <button key={m} className={cx('choice', theme.mode === m && 'active')} onClick={() => setTheme({ mode: m })}>
            <div className={`preview preview-${m}`}><span /><span /><span /></div><Icon size={16} />{l}{theme.mode === m && <Check size={16} className="choice-check" />}
          </button>
        ))}
      </div>

      <h4 className="sub-title">Accent colour <small className="muted">(buttons, links, active menu)</small></h4>
      <div className="swatches lg">
        {ACCENTS.map((c) => <button key={c} className="swatch" style={{ background: c }} onClick={() => setTheme({ accent: c })} aria-label={c}>{theme.accent === c && <Check size={16} />}</button>)}
        <label className="swatch swatch-custom" title="Pick any colour"><input type="color" value={theme.accent} onChange={(e) => setTheme({ accent: e.target.value })} />+</label>
        <code className="muted small">{theme.accent}</code>
      </div>

      <h4 className="sub-title">Sidebar style</h4>
      <div className="choice-grid">
        {['light', 'dark', 'brand'].map((x) => (
          <button key={x} className={cx('choice', theme.sidebar === x && 'active')} onClick={() => setTheme({ sidebar: x })}>
            <div className={`preview preview-side-${x}`}><span /><span /><span /></div>{humanize(x)}{theme.sidebar === x && <Check size={16} className="choice-check" />}
          </button>
        ))}
      </div>

      <div className="form-grid mt-16">
        <label className="field"><span className="field-label">Sidebar</span>
          <select className="input" value={theme.collapsed ? 'icons' : 'full'} onChange={(e) => setTheme({ collapsed: e.target.value === 'icons' })}><option value="full">Full (icons + text)</option><option value="icons">Collapsed (icons only)</option></select></label>
        <label className="field"><span className="field-label">Density</span>
          <select className="input" value={theme.density} onChange={(e) => setTheme({ density: e.target.value })}><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select></label>
        <label className="field col-full"><span className="field-label">Corner roundness: {theme.radius}px</span>
          <input type="range" min="4" max="20" value={theme.radius} onChange={(e) => setTheme({ radius: Number(e.target.value) })} /></label>
      </div>
      <div className="form-actions">
        <button className="btn btn-ghost" onClick={resetTheme}><RotateCcw size={16} />Reset to default</button>
        {IS_MOCK && <button className="btn btn-ghost text-danger" onClick={() => { if (window.confirm('Reset all demo data?')) { api.resetDemo(); toast.success('Demo data reset'); setTimeout(() => window.location.reload(), 500); } }}>Reset demo data</button>}
      </div>
    </div>
  );
}

function EmailHelp() {
  const [c, setC] = useState(null);
  useEffect(() => { api.mailCounts().then(setC).catch(() => setC({})); }, []);
  return (
    <div className="card pad">
      <h3 className="section-title">Gmail connection</h3>
      <div className="status-row">
        <span className={cx('dot', c?.smtp ? 'on' : 'off')} />Sending (SMTP): <b>{c?.smtp ? 'Connected' : 'Not configured'}</b>
        <span className={cx('dot', c?.imap ? 'on' : 'off')} />Receiving (IMAP): <b>{c?.imap ? 'Connected' : 'Not configured'}</b>
      </div>
      <ol className="steps">
        <li>Open your Google Account → <b>Security</b> → turn on <b>2-Step Verification</b>.</li>
        <li>Go to <b>myaccount.google.com/apppasswords</b> and create an App Password (name it “Nexus ERP”).</li>
        <li>In <code>.env.local</code> set <code>SMTP_USER=you@gmail.com</code> and <code>SMTP_PASS=the16charpassword</code>.</li>
        <li>In Gmail → Settings → <b>Forwarding and POP/IMAP</b> → enable IMAP (for inbox sync).</li>
        <li>Restart the app (npm run dev). Click the ⟳ button in Mailbox to pull new emails.</li>
      </ol>
      <p className="muted small">Passwords are kept only in the server .env.local file — never in the browser or database.</p>
    </div>
  );
}

function Profile() {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const [p, setP] = useState({ name: user?.name || '', phone: user?.phone || '' });
  const [pw, setPw] = useState({ current_password: '', new_password: '', confirm: '' });
  const [busy, setBusy] = useState('');
  if (!user) return <PageLoader />;

  const saveProfile = async () => {
    setBusy('p');
    try { const u = await api.updateProfile(p); updateUser({ ...user, ...u }); toast.success('Profile updated'); } catch (e) { toast.error(e.message); } finally { setBusy(''); }
  };
  const savePw = async () => {
    if (pw.new_password.length < 6) return toast.error('New password must be at least 6 characters');
    if (pw.new_password !== pw.confirm) return toast.error('Passwords do not match');
    setBusy('w');
    try { await api.changePassword(pw); toast.success('Password changed'); setPw({ current_password: '', new_password: '', confirm: '' }); } catch (e) { toast.error(e.message); } finally { setBusy(''); }
    return undefined;
  };

  return (
    <div className="stack">
      <div className="card pad">
        <h3 className="section-title">My profile</h3>
        <div className="form-grid">
          <label className="field"><span className="field-label">Full name</span><input className="input" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></label>
          <label className="field"><span className="field-label">Phone</span><input className="input" value={p.phone || ''} onChange={(e) => setP({ ...p, phone: e.target.value })} /></label>
          <label className="field"><span className="field-label">Email</span><input className="input" value={user.email} disabled /></label>
          <label className="field"><span className="field-label">Role</span><input className="input" value={humanize(user.role || '')} disabled /></label>
        </div>
        <div className="form-actions"><button className="btn btn-primary" onClick={saveProfile} disabled={busy === 'p'}>{busy === 'p' ? <Spinner /> : <Save size={16} />}Save profile</button></div>
      </div>
      <div className="card pad">
        <h3 className="section-title">Change password</h3>
        <div className="form-grid form-grid-3">
          <label className="field"><span className="field-label">Current password</span><input type="password" className="input" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} /></label>
          <label className="field"><span className="field-label">New password</span><input type="password" className="input" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} /></label>
          <label className="field"><span className="field-label">Confirm new password</span><input type="password" className="input" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></label>
        </div>
        <div className="form-actions"><button className="btn btn-primary" onClick={savePw} disabled={busy === 'w'}>{busy === 'w' ? <Spinner /> : <KeyRound size={16} />}Update password</button></div>
      </div>
    </div>
  );
}
