'use client';

import { Link, useNavigate } from '@/lib/router';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  AlertTriangle, ArrowRight, Contact, FileText, IndianRupee, LifeBuoy, Package, Plus, Receipt, Target, TrendingUp, Users, Wallet,
} from 'lucide-react';
import { api } from '../api/index.js';
import { useAsync } from '../utils/hooks.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Badge, PageHeader } from '../components/ui.jsx';
import { compact, fmtDate, humanize, money, num, timeAgo } from '../utils/format.js';

export const STATUS_COLORS = { paid: '#22c55e', partial: '#f59e0b', sent: '#0ea5e9', draft: '#94a3b8', overdue: '#ef4444', cancelled: '#64748b' };
const STAGES = ['prospect', 'qualification', 'proposal', 'negotiation', 'won', 'lost'];

export function ChartTooltip({ active, payload, label, currency = true }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tip">
      {label && <strong>{label}</strong>}
      {payload.map((p) => (
        <div key={p.dataKey || p.name}><i style={{ background: p.color || p.payload?.fill }} />{humanize(p.name)}: <b>{currency ? money(p.value) : num(p.value)}</b></div>
      ))}
    </div>
  );
}

export function Kpi({ icon: Icon, label, value, sub, tone = 'primary', to }) {
  const body = (
    <>
      <div className={`kpi-icon tone-${tone}`}><Icon size={20} /></div>
      <div className="kpi-body"><span>{label}</span><strong>{value}</strong>{sub && <small>{sub}</small>}</div>
    </>
  );
  return to ? <Link to={to} className="kpi card">{body}</Link> : <div className="kpi card">{body}</div>;
}

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useAsync(() => api.dashboard(), []);
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  if (error) return <div className="card pad"><p className="text-danger">{error.message}</p><button className="btn btn-primary" onClick={reload}>Retry</button></div>;
  if (loading || !data) return <DashboardSkeleton />;

  const { kpis, monthly, invoiceStatus, pipeline, topProducts, recentInvoices, lowStock, activity } = data;
  const collectedPct = kpis.invoiced ? Math.round((kpis.revenue / kpis.invoiced) * 100) : 0;
  const pipe = STAGES.map((s) => pipeline.find((p) => p.stage === s) || { stage: s, value: 0, count: 0 });
  const maxTop = Math.max(1, ...topProducts.map((p) => p.amount));
  const thisMonth = monthly[monthly.length - 1] || { revenue: 0 };
  const lastMonth = monthly[monthly.length - 2] || { revenue: 0 };
  const growth = lastMonth.revenue ? Math.round(((thisMonth.revenue - lastMonth.revenue) / lastMonth.revenue) * 100) : 0;

  return (
    <>
      <PageHeader
        title={`${greet}, ${user?.name?.split(' ')[0] || 'there'} 👋`}
        subtitle={`Here's what's happening with your business today · ${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}`}
        actions={<>
          <button className="btn btn-ghost" onClick={() => navigate('/reports')}><TrendingUp size={17} />Reports</button>
          <button className="btn btn-primary" onClick={() => navigate('/invoices/new')}><Plus size={17} />New Invoice</button>
        </>}
      />

      <div className="kpi-grid">
        <Kpi icon={IndianRupee} label="Revenue collected" value={money(kpis.revenue)} sub={`${collectedPct}% of ${compact(kpis.invoiced)} invoiced`} tone="success" to="/m/payments" />
        <Kpi icon={Wallet} label="Outstanding" value={money(kpis.outstanding)} sub={`${kpis.invoices} invoices`} tone="warning" to="/invoices" />
        <Kpi icon={Receipt} label="Total expenses" value={money(kpis.expenses)} sub="All time" tone="danger" to="/m/expenses" />
        <Kpi icon={Target} label="Open pipeline" value={money(kpis.pipelineValue)} sub={`${kpis.newLeads} new leads`} tone="info" to="/m/deals" />
        <Kpi icon={Users} label="Customers" value={num(kpis.customers)} tone="primary" to="/m/customers" />
        <Kpi icon={Contact} label="Active employees" value={num(kpis.employees)} tone="purple" to="/m/employees" />
        <Kpi icon={Package} label="Products" value={num(kpis.products)} sub={kpis.lowStock ? `${kpis.lowStock} low on stock` : 'Stock healthy'} tone={kpis.lowStock ? 'danger' : 'success'} to="/m/products" />
        <Kpi icon={LifeBuoy} label="Open tickets" value={num(kpis.openTickets)} tone="warning" to="/m/tickets" />
      </div>

      <div className="grid grid-3-1">
        <div className="card chart-card">
          <div className="card-head">
            <div><h3>Revenue vs Expenses</h3><p className="muted small">Last 12 months · this month {growth >= 0 ? '▲' : '▼'} {Math.abs(growth)}% vs last month</p></div>
          </div>
          <div className="chart-box" style={{ height: 300 }}>
            <ResponsiveContainer>
              <AreaChart data={monthly} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gRev" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} /><stop offset="100%" stopColor="var(--primary)" stopOpacity={0} /></linearGradient>
                  <linearGradient id="gExp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#f43f5e" stopOpacity={0.25} /><stop offset="100%" stopColor="#f43f5e" stopOpacity={0} /></linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={compact} tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} width={64} />
                <Tooltip content={<ChartTooltip />} />
                <Area type="monotone" dataKey="revenue" name="revenue" stroke="var(--primary)" strokeWidth={2.5} fill="url(#gRev)" />
                <Area type="monotone" dataKey="expenses" name="expenses" stroke="#f43f5e" strokeWidth={2} fill="url(#gExp)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card chart-card">
          <div className="card-head"><div><h3>Invoice status</h3><p className="muted small">By number of invoices</p></div></div>
          <div className="chart-box" style={{ height: 210 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={invoiceStatus} dataKey="value" nameKey="name" innerRadius={58} outerRadius={88} paddingAngle={3} stroke="none">
                  {invoiceStatus.map((s) => <Cell key={s.name} fill={STATUS_COLORS[s.name] || '#94a3b8'} />)}
                </Pie>
                <Tooltip content={<ChartTooltip currency={false} />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="legend">
            {invoiceStatus.map((s) => <li key={s.name}><i style={{ background: STATUS_COLORS[s.name] || '#94a3b8' }} />{humanize(s.name)}<b>{s.value}</b></li>)}
          </ul>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="card chart-card">
          <div className="card-head"><div><h3>Sales pipeline</h3><p className="muted small">Deal value by stage</p></div><Link to="/m/deals" className="btn-link small">View deals <ArrowRight size={14} /></Link></div>
          <div className="chart-box" style={{ height: 250 }}>
            <ResponsiveContainer>
              <BarChart data={pipe} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="stage" tickFormatter={humanize} tick={{ fill: 'var(--muted)', fontSize: 11 }} axisLine={false} tickLine={false} interval={0} />
                <YAxis tickFormatter={compact} tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} width={64} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--hover)' }} />
                <Bar dataKey="value" name="value" radius={[8, 8, 0, 0]} maxBarSize={44}>
                  {pipe.map((p) => <Cell key={p.stage} fill={p.stage === 'won' ? '#22c55e' : p.stage === 'lost' ? '#ef4444' : 'var(--primary)'} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-head"><div><h3>Top selling products</h3><p className="muted small">By invoiced amount</p></div></div>
          <ul className="bar-list">
            {topProducts.map((p, i) => (
              <li key={p.name}>
                <div className="bar-list-top"><span><b className="rank">{i + 1}</b>{p.name}</span><strong>{money(p.amount)}</strong></div>
                <div className="progress"><span style={{ width: `${(p.amount / maxTop) * 100}%` }} /></div>
                <small className="muted">{num(p.qty)} units sold</small>
              </li>
            ))}
            {!topProducts.length && <li className="muted">No sales yet</li>}
          </ul>
        </div>
      </div>

      <div className="grid grid-3-1">
        <div className="card">
          <div className="card-head"><div><h3>Recent invoices</h3></div><Link to="/invoices" className="btn-link small">View all <ArrowRight size={14} /></Link></div>
          <div className="table-simple-wrap">
            <table className="table-simple">
              <thead><tr><th>Invoice</th><th>Customer</th><th>Date</th><th className="ta-right">Amount</th><th>Status</th></tr></thead>
              <tbody>
                {recentInvoices.map((i) => (
                  <tr key={i.id} className="clickable" onClick={() => navigate(`/invoices/${i.id}`)}>
                    <td className="fw-600">{i.invoice_no}</td><td>{i.customer_name}</td><td>{fmtDate(i.invoice_date)}</td>
                    <td className="ta-right">{money(i.grand_total)}</td><td><Badge value={i.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head"><div><h3>Low stock alert</h3></div><Link to="/m/products" className="btn-link small">Products</Link></div>
            <ul className="mini-list">
              {lowStock.map((p) => (
                <li key={p.id}><span className="mini-icon tone-danger"><AlertTriangle size={15} /></span><div><b>{p.name}</b><small>{p.sku}</small></div><span className="badge badge-danger">{Number(p.stock_qty)} left</span></li>
              ))}
              {!lowStock.length && <li className="muted">All products are well stocked ✅</li>}
            </ul>
          </div>
          <div className="card">
            <div className="card-head"><div><h3>Recent activity</h3></div><Link to="/m/activity_logs" className="btn-link small">All logs</Link></div>
            <ul className="timeline">
              {activity.map((a) => (
                <li key={a.id}><i className={`tl-dot tl-${a.action}`} /><div><span>{a.description}</span><small>{a.user_name || 'System'} · {timeAgo(a.created_at)}</small></div></li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="quick-actions">
        {[['New invoice', '/invoices/new', FileText], ['Add customer', '/m/customers?new=1', Users], ['Add product', '/m/products?new=1', Package], ['Add employee', '/m/employees?new=1', Contact]].map(([l, to, Icon]) => (
          <Link key={l} to={to} className="quick card"><Icon size={20} /><span>{l}</span><ArrowRight size={16} /></Link>
        ))}
      </div>
    </>
  );
}

function DashboardSkeleton() {
  return (
    <>
      <div className="page-header"><div><span className="skeleton" style={{ width: 260, height: 28 }} /><span className="skeleton" style={{ width: 360, height: 14, marginTop: 10 }} /></div></div>
      <div className="kpi-grid">{Array.from({ length: 8 }, (_, i) => <div key={i} className="kpi card"><span className="skeleton" style={{ height: 46 }} /></div>)}</div>
      <div className="grid grid-3-1"><div className="card"><span className="skeleton" style={{ height: 300 }} /></div><div className="card"><span className="skeleton" style={{ height: 300 }} /></div></div>
    </>
  );
}
