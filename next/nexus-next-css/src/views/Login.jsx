'use client';

import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from '@/lib/router';
import { BarChart3, Eye, EyeOff, FileText, Lock, Mail, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Spinner } from '../components/ui.jsx';
import { IS_MOCK } from '../api/index.js';
import { useMounted } from '../utils/hooks.js';

export default function Login() {
  const { user, ready, login } = useAuth();
  const mounted = useMounted();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: IS_MOCK ? 'admin@example.com' : '', password: IS_MOCK ? 'Admin@123' : '' });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (mounted && ready && user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.email || !form.password) { setError('Please enter email and password'); return; }
    setBusy(true);
    try {
      const u = await login(form.email, form.password);
      toast.success(`Welcome back, ${u.name.split(' ')[0]}!`);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="login">
      <section className="login-hero">
        <div className="login-brand"><div className="brand-logo">N</div><strong>Nexus</strong></div>
        <div>
          <h1>Run your whole business from one dashboard.</h1>
          <p>Invoices, CRM, HR & payroll, inventory, website CMS and email — fast, secure and built for mobile.</p>
          <ul className="login-features">
            <li><FileText size={18} />GST invoices with CGST / SGST / IGST</li>
            <li><Users size={18} />Customers, leads, deals & support</li>
            <li><BarChart3 size={18} />Live BI dashboards & reports</li>
            <li><ShieldCheck size={18} />JWT security, roles & audit logs</li>
          </ul>
        </div>
        <small>© {new Date().getFullYear()} Nexus ERP</small>
      </section>

      <section className="login-panel">
        <form className="login-card" onSubmit={submit} noValidate>
          <h2>Sign in</h2>
          <p className="muted">Enter your account details to continue.</p>
          {error && <div className="alert alert-danger">{error}</div>}
          <label className="field">
            <span className="field-label">Email</span>
            <div className="input-icon"><Mail size={16} /><input className="input" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@company.com" /></div>
          </label>
          <label className="field">
            <span className="field-label">Password</span>
            <div className="input-icon"><Lock size={16} />
              <input className="input" type={show ? 'text' : 'password'} autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" />
              <button type="button" className="icon-btn" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
            </div>
          </label>
          <button className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy && <Spinner />}Sign in</button>
          {IS_MOCK && <p className="login-demo">Demo login is pre-filled · <b>admin@example.com</b> / <b>Admin@123</b></p>}
        </form>
      </section>
    </div>
  );
}
