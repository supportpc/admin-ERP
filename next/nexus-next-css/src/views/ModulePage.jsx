'use client';

/**
 * Generic master/CRUD screen used by every module in config/modules.jsx
 * (customers, employees, products, pages, taxes, users…).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from '@/lib/router';
import { CheckCircle2, Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { MODULES } from '../config/modules.jsx';
import { api, loadOptions, invalidateOptions } from '../api/index.js';
import DataTable from '../components/DataTable.jsx';
import FormBuilder, { defaultsFor, validate } from '../components/FormBuilder.jsx';
import { Badge, Confirm, Drawer, Modal, PageHeader, Spinner } from '../components/ui.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { fmtDate, fmtDateTime, humanize, money } from '../utils/format.js';
import NotFound from './NotFound.jsx';

const BADGE_FIELDS = ['status', 'stage', 'priority'];

/** Default way to show a value in table / view */
export function renderValue(f, row) {
  const v = row[f.name];
  if (f.type === 'ref') return row[`${f.name}_label`] || <span className="muted">—</span>;
  if (v === null || v === undefined || v === '') return <span className="muted">—</span>;
  switch (f.type) {
    case 'currency': return money(v);
    case 'percent': return `${Number(v)}%`;
    case 'date': return fmtDate(v);
    case 'datetime': return fmtDateTime(v);
    case 'checkbox': return Number(v) ? <Badge value="yes" tone="success" /> : <Badge value="no" tone="neutral" />;
    case 'image': return <img className="thumb" src={v} alt="" loading="lazy" />;
    case 'email': return <a href={`mailto:${v}`} onClick={(e) => e.stopPropagation()}>{v}</a>;
    case 'tel': return <a href={`tel:${v}`} onClick={(e) => e.stopPropagation()}>{v}</a>;
    case 'richtext': return <div className="prose" dangerouslySetInnerHTML={{ __html: v }} />;
    case 'select': {
      if (f.badge || BADGE_FIELDS.includes(f.name)) return <Badge value={v} />;
      const o = f.options.find((x) => (typeof x === 'object' ? x.value : x) === v);
      return typeof o === 'object' ? o.label : humanize(String(v));
    }
    default: return String(v).length > 60 ? `${String(v).slice(0, 60)}…` : String(v);
  }
}

export default function ModulePage() {
  const { module } = useParams();
  const cfg = MODULES[module];
  if (!cfg || cfg.custom) return <NotFound />;
  return <ModuleCrud key={module} module={module} cfg={cfg} />;
}

function ModuleCrud({ module, cfg }) {
  const toast = useToast();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [reload, setReload] = useState(0);
  const [form, setForm] = useState(null);       // { mode, values, id }
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [confirm, setConfirm] = useState(null); // { ids, title }

  const canWrite = !cfg.readOnly && !(cfg.adminOnly && user?.role !== 'admin');
  const statusField = cfg.fields.find((f) => f.name === 'status' && f.type === 'select');

  const fetchData = useCallback((p) => api.list(module, p), [module]);

  const columns = useMemo(() => cfg.fields.filter((f) => f.table).map((f) => ({
    key: f.name,
    sortKey: f.type === 'ref' ? `${f.name}_label` : f.name,
    label: f.label,
    align: ['currency', 'number', 'percent'].includes(f.type) ? 'right' : undefined,
    sortable: f.type !== 'image',
    render: f.render || ((r) => renderValue(f, r)),
    exportValue: (r) => (f.type === 'ref' ? r[`${f.name}_label`] : r[f.name]),
  })), [cfg]);

  const filters = useMemo(() => cfg.fields.filter((f) => f.filter).map((f) => ({
    key: f.name, label: f.label,
    ...(f.type === 'ref' ? { loadOptions: () => loadOptions(f.ref) } : { options: f.options }),
  })), [cfg]);

  const openCreate = useCallback(() => { setErrors({}); setForm({ mode: 'create', values: defaultsFor(cfg.fields) }); }, [cfg]);
  const openEdit = (row) => { setErrors({}); setForm({ mode: 'edit', id: row.id, values: { ...row, password: '' } }); };

  // Support /m/customers?new=1 links from "Quick create"
  useEffect(() => {
    if (params.get('new') === '1' && canWrite) { openCreate(); params.delete('new'); setParams(params, { replace: true }); }
  }, [params, setParams, openCreate, canWrite]);

  const save = async (e) => {
    e?.preventDefault();
    const errs = validate(cfg.fields, form.values, form.mode);
    setErrors(errs);
    if (Object.keys(errs).length) { toast.error('Please fix the highlighted fields'); return; }
    const payload = {};
    cfg.fields.forEach((f) => { if (!f.readOnly && !f.hideInForm) payload[f.name] = form.values[f.name] ?? ''; });
    if (cfg.fields.some((f) => f.type === 'password') && !payload.password) delete payload.password;
    setSaving(true);
    try {
      if (form.mode === 'create') await api.create(module, payload);
      else await api.update(module, form.id, payload);
      invalidateOptions(module);
      toast.success(`${cfg.singular} ${form.mode === 'create' ? 'created' : 'updated'}`);
      setForm(null);
      setReload((r) => r + 1);
    } catch (err) { toast.error(err.message); }
    finally { setSaving(false); }
  };

  const doDelete = async (ids) => {
    try {
      if (ids.length === 1) await api.remove(module, ids[0]); else await api.bulkDelete(module, ids);
      invalidateOptions(module);
      toast.success(`${ids.length} record${ids.length > 1 ? 's' : ''} deleted`);
      setViewing(null);
      setReload((r) => r + 1);
    } catch (err) { toast.error(err.message); }
  };

  const doStatus = async (ids, status, clear) => {
    try { await api.bulkStatus(module, ids, status); toast.success(`Status changed to ${humanize(status)}`); clear(); setReload((r) => r + 1); }
    catch (err) { toast.error(err.message); }
  };

  return (
    <>
      <PageHeader
        title={cfg.title}
        subtitle={cfg.subtitle}
        crumbs={[{ label: cfg.title }]}
        actions={canWrite && <button className="btn btn-primary" onClick={openCreate}><Plus size={18} />Add {cfg.singular}</button>}
      />

      <DataTable
        columns={columns}
        fetchData={fetchData}
        filters={filters}
        dateRange={!!cfg.dateField}
        reloadKey={reload}
        exportName={module}
        searchPlaceholder={`Search ${cfg.title.toLowerCase()}…`}
        onRowClick={setViewing}
        emptyAction={canWrite && <button className="btn btn-primary btn-sm" onClick={openCreate}><Plus size={16} />Add {cfg.singular}</button>}
        rowActions={(row) => [
          { icon: Eye, label: 'View', onClick: setViewing },
          canWrite && { icon: Pencil, label: 'Edit', onClick: openEdit },
          canWrite && { icon: Trash2, label: 'Delete', danger: true, onClick: () => setConfirm({ ids: [row.id], title: `Delete this ${cfg.singular.toLowerCase()}?` }) },
        ]}
        bulkActions={canWrite ? (ids, _rows, clear) => (
          <>
            {statusField && (
              <select className="input input-sm" value="" onChange={(e) => e.target.value && doStatus(ids, e.target.value, clear)} aria-label="Change status">
                <option value="">Set status…</option>
                {statusField.options.map((o) => <option key={o} value={o}>{humanize(o)}</option>)}
              </select>
            )}
            <button className="btn btn-danger btn-sm" onClick={() => setConfirm({ ids, title: `Delete ${ids.length} records?` })}><Trash2 size={14} />Delete</button>
          </>
        ) : undefined}
      />

      {/* ---------- Add / Edit ---------- */}
      <Modal
        open={!!form}
        onClose={() => !saving && setForm(null)}
        size={cfg.fields.some((f) => f.type === 'richtext') ? 'xl' : 'lg'}
        title={form?.mode === 'edit' ? `Edit ${cfg.singular}` : `Add ${cfg.singular}`}
        subtitle="Fields marked * are required"
        footer={<>
          <button className="btn btn-ghost" onClick={() => setForm(null)} disabled={saving}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? <Spinner /> : <CheckCircle2 size={17} />}{form?.mode === 'edit' ? 'Save changes' : `Create ${cfg.singular}`}</button>
        </>}
      >
        {form && (
          <form onSubmit={save} noValidate>
            <FormBuilder fields={cfg.fields} values={form.values} errors={errors} mode={form.mode}
              onChange={(k, v) => { setForm((f) => ({ ...f, values: { ...f.values, [k]: v } })); if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined })); }} />
            <button type="submit" hidden />
          </form>
        )}
      </Modal>

      {/* ---------- View ---------- */}
      <Drawer
        open={!!viewing}
        onClose={() => setViewing(null)}
        title={`${cfg.singular} details`}
        footer={canWrite && viewing && <>
          <button className="btn btn-ghost text-danger" onClick={() => setConfirm({ ids: [viewing.id], title: `Delete this ${cfg.singular.toLowerCase()}?` })}><Trash2 size={16} />Delete</button>
          <button className="btn btn-primary" onClick={() => { openEdit(viewing); setViewing(null); }}><Pencil size={16} />Edit</button>
        </>}
      >
        {viewing && (
          <dl className="detail-list">
            {cfg.fields.filter((f) => !f.noView).map((f) => (
              <div key={f.name} className={['richtext', 'textarea', 'image'].includes(f.type) ? 'full' : ''}>
                <dt>{f.label}</dt>
                <dd className={f.type === 'textarea' ? 'pre' : ''}>{f.type === 'textarea' ? (viewing[f.name] || '—') : renderValue(f, viewing)}</dd>
              </div>
            ))}
            <div><dt>Created</dt><dd>{fmtDateTime(viewing.created_at)}</dd></div>
            <div><dt>Last updated</dt><dd>{fmtDateTime(viewing.updated_at)}</dd></div>
          </dl>
        )}
      </Drawer>

      <Confirm
        open={!!confirm}
        title={confirm?.title}
        message="This action cannot be undone."
        onClose={() => setConfirm(null)}
        onConfirm={() => doDelete(confirm.ids)}
      />
    </>
  );
}
