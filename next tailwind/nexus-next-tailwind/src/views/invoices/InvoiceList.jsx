'use client';

import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from '@/lib/router';
import { AlertTriangle, CheckCircle2, Eye, FileText, IndianRupee, Pencil, Plus, Printer, Trash2, Wallet } from 'lucide-react';
import { api, loadOptions } from '../../api/index.js';
import DataTable from '../../components/DataTable.jsx';
import { Badge, Confirm, PageHeader } from '../../components/ui.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useAsync } from '../../utils/hooks.js';
import { Kpi } from '../Dashboard.jsx';
import { fmtDate, money } from '../../utils/format.js';

const STATUSES = ['draft', 'sent', 'partial', 'paid', 'overdue', 'cancelled'];

export default function InvoiceList() {
  const navigate = useNavigate();
  const toast = useToast();
  const [reload, setReload] = useState(0);
  const [confirm, setConfirm] = useState(null);
  const { data: dash } = useAsync(() => api.dashboard(), [reload]);

  const fetchData = useCallback((p) => api.list('invoices', p), []);

  const columns = useMemo(() => [
    { key: 'invoice_no', label: 'Invoice #', render: (r) => <span className="fw-600 text-primary">{r.invoice_no}</span> },
    { key: 'customer_id', sortKey: 'customer_id_label', label: 'Customer', render: (r) => r.customer_id_label, exportValue: (r) => r.customer_id_label },
    { key: 'invoice_date', label: 'Date', render: (r) => fmtDate(r.invoice_date) },
    { key: 'due_date', label: 'Due date', render: (r) => fmtDate(r.due_date) },
    { key: 'grand_total', label: 'Amount', align: 'right', render: (r) => <b>{money(r.grand_total)}</b> },
    { key: 'balance_due', label: 'Balance', align: 'right', render: (r) => <span className={Number(r.balance_due) > 0 ? 'text-danger' : 'text-success'}>{money(r.balance_due)}</span> },
    { key: 'status', label: 'Status', render: (r) => <Badge value={r.status} /> },
  ], []);

  const filters = useMemo(() => [
    { key: 'status', label: 'Status', options: STATUSES },
    { key: 'customer_id', label: 'Customer', loadOptions: () => loadOptions('customers') },
  ], []);

  const del = async (ids) => {
    try { if (ids.length === 1) await api.remove('invoices', ids[0]); else await api.bulkDelete('invoices', ids); toast.success('Deleted'); setReload((r) => r + 1); }
    catch (e) { toast.error(e.message); }
  };
  const setStatus = async (ids, status, clear) => {
    try { await api.bulkStatus('invoices', ids, status); toast.success(`Marked as ${status}`); clear(); setReload((r) => r + 1); }
    catch (e) { toast.error(e.message); }
  };

  const k = dash?.kpis;
  return (
    <>
      <PageHeader title="Invoices" subtitle="Create GST invoices, record payments and email them to customers" crumbs={[{ label: 'Invoices' }]}
        actions={<button className="btn btn-primary" onClick={() => navigate('/invoices/new')}><Plus size={18} />New Invoice</button>} />

      <div className="kpi-grid">
        <Kpi icon={FileText} label="Total invoiced" value={k ? money(k.invoiced) : '…'} sub={k && `${k.invoices} invoices`} tone="primary" />
        <Kpi icon={IndianRupee} label="Received" value={k ? money(k.revenue) : '…'} tone="success" />
        <Kpi icon={Wallet} label="Outstanding" value={k ? money(k.outstanding) : '…'} tone="warning" />
        <Kpi icon={AlertTriangle} label="Overdue" value={dash ? (dash.invoiceStatus.find((s) => s.name === 'overdue')?.value || 0) : '…'} sub="invoices past due date" tone="danger" />
      </div>

      <DataTable
        columns={columns}
        fetchData={fetchData}
        filters={filters}
        dateRange
        reloadKey={reload}
        exportName="invoices"
        searchPlaceholder="Search invoice # or customer…"
        onRowClick={(r) => navigate(`/invoices/${r.id}`)}
        emptyAction={<button className="btn btn-primary btn-sm" onClick={() => navigate('/invoices/new')}><Plus size={16} />New invoice</button>}
        rowActions={(r) => [
          { icon: Eye, label: 'View', onClick: () => navigate(`/invoices/${r.id}`) },
          { icon: Pencil, label: 'Edit', onClick: () => navigate(`/invoices/${r.id}/edit`) },
          { icon: Printer, label: 'Print', onClick: () => navigate(`/invoices/${r.id}?print=1`) },
          { icon: Trash2, label: 'Delete', danger: true, onClick: () => setConfirm([r.id]) },
        ]}
        bulkActions={(ids, _rows, clear) => (<>
          <button className="btn btn-soft btn-sm" onClick={() => setStatus(ids, 'sent', clear)}><CheckCircle2 size={14} />Mark sent</button>
          <button className="btn btn-soft btn-sm" onClick={() => setStatus(ids, 'cancelled', clear)}>Cancel</button>
          <button className="btn btn-danger btn-sm" onClick={() => setConfirm(ids)}><Trash2 size={14} />Delete</button>
        </>)}
      />

      <Confirm open={!!confirm} title={`Delete ${confirm?.length || ''} invoice(s)?`} message="Items will be deleted too. Payments stay but are unlinked." onClose={() => setConfirm(null)} onConfirm={() => del(confirm)} />
    </>
  );
}
