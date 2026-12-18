'use client';

// Business Intelligence: sales, collections, expenses, customers, HR and stock reports for any date range.
import { useMemo, useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, ComposedChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { Download, IndianRupee, Printer, Receipt, TrendingDown, TrendingUp, Wallet, FileText } from 'lucide-react';
import { api } from '../api/index.js';
import { useAsync } from '../utils/hooks.js';
import { PageHeader } from '../components/ui.jsx';
import { ChartTooltip, Kpi } from './Dashboard.jsx';
import { compact, cx, downloadCSV, humanize, money, num, today } from '../utils/format.js';

const PALETTE = ['var(--primary)', '#22c55e', '#f59e0b', '#ef4444', '#0ea5e9', '#a855f7', '#14b8a6', '#f97316', '#64748b'];

function presetRange(p) {
  const d = new Date(); const y = d.getFullYear(); const m = d.getMonth();
  const iso = (x) => new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  switch (p) {
    case 'month': return { from: iso(new Date(y, m, 1)), to: today() };
    case 'quarter': return { from: iso(new Date(y, m - 2, 1)), to: today() };
    case 'fy': { const start = m >= 3 ? y : y - 1; return { from: `${start}-04-01`, to: today() }; } // Indian financial year
    case 'year': return { from: iso(new Date(y, m - 11, 1)), to: today() };
    default: return { from: `${y}-01-01`, to: today() };
  }
}

function ExportBtn({ name, rows, cols }) {
  return (
    <button className="btn btn-ghost btn-sm" onClick={() => downloadCSV(`${name}-${today()}.csv`, cols, rows)} title="Download CSV"><Download size={14} />CSV</button>
  );
}

export default function Reports() {
  const [preset, setPreset] = useState('year');
  const [range, setRange] = useState(presetRange('year'));
  const { data, loading, error } = useAsync(() => api.reports(range), [range.from, range.to]);

  const choose = (p) => { setPreset(p); if (p !== 'custom') setRange(presetRange(p)); };
  const s = data?.summary;
  const margin = useMemo(() => (s?.collected ? Math.round((s.profit / s.collected) * 100) : 0), [s]);

  return (
    <>
      <PageHeader
        title="Business Intelligence"
        subtitle="Turn your operational data into decisions"
        crumbs={[{ label: 'Reports' }]}
        actions={<button className="btn btn-ghost" onClick={() => window.print()}><Printer size={17} />Print</button>}
      />

      <div className="card filter-bar no-print">
        <div className="seg">
          {[['month', 'This month'], ['quarter', '3 months'], ['fy', 'Financial year'], ['year', '12 months'], ['custom', 'Custom']].map(([k, l]) => (
            <button key={k} className={cx(preset === k && 'active')} onClick={() => choose(k)}>{l}</button>
          ))}
        </div>
        <div className="range-inputs">
          <input type="date" className="input input-sm" value={range.from} onChange={(e) => { setPreset('custom'); setRange((r) => ({ ...r, from: e.target.value })); }} aria-label="From" />
          <span className="muted">to</span>
          <input type="date" className="input input-sm" value={range.to} onChange={(e) => { setPreset('custom'); setRange((r) => ({ ...r, to: e.target.value })); }} aria-label="To" />
        </div>
      </div>

      {error && <div className="card pad text-danger">{error.message}</div>}
      {(loading || !data) && !error && <div className="kpi-grid">{Array.from({ length: 6 }, (_, i) => <div key={i} className="kpi card"><span className="skeleton" style={{ height: 46 }} /></div>)}</div>}

      {data && !loading && (
        <>
          <div className="kpi-grid kpi-grid-6">
            <Kpi icon={FileText} label="Sales (invoiced)" value={money(s.sales)} sub={`${s.invoices} invoices`} tone="primary" />
            <Kpi icon={IndianRupee} label="Collected" value={money(s.collected)} tone="success" />
            <Kpi icon={Receipt} label="Expenses" value={money(s.expenses)} tone="danger" />
            <Kpi icon={s.profit >= 0 ? TrendingUp : TrendingDown} label="Net cash profit" value={money(s.profit)} sub={`${margin}% margin`} tone={s.profit >= 0 ? 'success' : 'danger'} />
            <Kpi icon={Wallet} label="Avg. invoice value" value={money(s.avgInvoice)} tone="info" />
            <Kpi icon={TrendingUp} label="Collection rate" value={`${s.sales ? Math.round((s.collected / s.sales) * 100) : 0}%`} tone="purple" />
          </div>

          <div className="card chart-card">
            <div className="card-head"><div><h3>Sales, collections & expenses</h3><p className="muted small">Month by month</p></div>
              <ExportBtn name="sales-by-month" rows={data.salesByMonth} cols={[{ key: 'month', label: 'Month' }, { key: 'sales', label: 'Sales' }, { key: 'collected', label: 'Collected' }, { key: 'expenses', label: 'Expenses' }]} />
            </div>
            <div className="chart-box" style={{ height: 320 }}>
              <ResponsiveContainer>
                <ComposedChart data={data.salesByMonth} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={compact} tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} width={64} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--hover)' }} />
                  <Legend formatter={(v) => <span style={{ color: 'var(--muted)' }}>{humanize(v)}</span>} />
                  <Bar dataKey="sales" name="sales" fill="var(--primary)" radius={[6, 6, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="collected" name="collected" fill="#22c55e" radius={[6, 6, 0, 0]} maxBarSize={28} />
                  <Line type="monotone" dataKey="expenses" name="expenses" stroke="#ef4444" strokeWidth={2.5} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-2">
            <DonutCard title="Expenses by category" rows={data.expensesByCategory} name="expenses-by-category" />
            <RankCard title="Top customers" subtitle="By invoiced amount" rows={data.salesByCustomer} name="top-customers" />
          </div>

          <div className="grid grid-3">
            <DonutCard title="Headcount by department" rows={data.headcountByDept} name="headcount" currency={false} />
            <DonutCard title="Leads by source" rows={data.leadsBySource} name="leads-by-source" currency={false} />
            <RankCard title="Stock value by category" subtitle="Qty × purchase price" rows={data.stockByCategory} name="stock-value" />
          </div>
        </>
      )}
    </>
  );
}

function DonutCard({ title, rows, name, currency = true }) {
  const total = rows.reduce((a, r) => a + Number(r.value), 0);
  return (
    <div className="card chart-card">
      <div className="card-head"><div><h3>{title}</h3><p className="muted small">Total {currency ? money(total) : num(total)}</p></div>
        <ExportBtn name={name} rows={rows} cols={[{ key: 'name', label: 'Name' }, { key: 'value', label: 'Value' }]} /></div>
      {rows.length ? (
        <div className="donut-row">
          <div className="chart-box" style={{ height: 200, flex: '0 0 200px' }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={rows} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2} stroke="none">
                  {rows.map((r, i) => <Cell key={r.name} fill={PALETTE[i % PALETTE.length]} />)}
                </Pie>
                <Tooltip content={<ChartTooltip currency={currency} />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="legend legend-col">
            {rows.slice(0, 8).map((r, i) => (
              <li key={r.name}><i style={{ background: PALETTE[i % PALETTE.length] }} />{humanize(r.name)}<b>{currency ? compact(r.value) : num(r.value)}</b></li>
            ))}
          </ul>
        </div>
      ) : <p className="muted pad">No data in this period</p>}
    </div>
  );
}

function RankCard({ title, subtitle, rows, name }) {
  const max = Math.max(1, ...rows.map((r) => Number(r.value)));
  return (
    <div className="card">
      <div className="card-head"><div><h3>{title}</h3><p className="muted small">{subtitle}</p></div>
        <ExportBtn name={name} rows={rows} cols={[{ key: 'name', label: 'Name' }, { key: 'value', label: 'Value' }]} /></div>
      <div className="chart-box" style={{ height: Math.max(180, rows.length * 34) }}>
        <ResponsiveContainer>
          <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
            <XAxis type="number" hide domain={[0, max]} />
            <YAxis type="category" dataKey="name" width={120} tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--hover)' }} />
            <Bar dataKey="value" name="value" fill="var(--primary)" radius={[0, 6, 6, 0]} maxBarSize={18} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
