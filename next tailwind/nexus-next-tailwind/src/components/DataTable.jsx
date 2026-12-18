'use client';

/**
 * DataTable – server-side search, filters, date range, sorting, pagination,
 * select one / select all, bulk actions, column chooser, density, CSV export.
 * On phones each row turns into a card (see .dt-table in global.css).
 *
 *  <DataTable
 *    columns={[{ key, label, render?, sortable?, sortKey?, align?, exportValue?, defaultHidden? }]}
 *    fetchData={(params) => Promise<{ rows, total }>}   // must be stable (useCallback)
 *    filters={[{ key, label, options? , loadOptions? }]}
 *    dateRange rowActions={(row) => [{ icon, label, onClick, danger }]}
 *    bulkActions={(ids, rows, clear) => <>buttons</>}
 *    reloadKey={n} onRowClick={(row) => {}} exportName="customers" />
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Columns3, Download,
  Inbox, RefreshCw, Rows3, Search, SlidersHorizontal, X,
} from 'lucide-react';
import { useDebounce, useClickOutside } from '../utils/hooks.js';
import { cx, downloadCSV, humanize, today } from '../utils/format.js';
import { useToast } from '../context/ToastContext.jsx';

function FilterSelect({ filter, value, onChange }) {
  const [opts, setOpts] = useState(filter.options || null);
  useEffect(() => {
    if (filter.loadOptions) filter.loadOptions().then((o) => setOpts(o.map((x) => ({ value: String(x.id), label: x.label })))).catch(() => setOpts([]));
  }, [filter]);
  const norm = (opts || []).map((o) => (typeof o === 'object' ? o : { value: String(o), label: humanize(String(o)) }));
  return (
    <label className="field">
      <span className="field-label">{filter.label}</span>
      <select className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value, norm.find((o) => String(o.value) === e.target.value)?.label)}>
        <option value="">{opts ? 'All' : 'Loading…'}</option>
        {norm.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

function pageList(cur, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const out = [1];
  if (cur > 3) out.push('l');
  for (let i = Math.max(2, cur - 1); i <= Math.min(total - 1, cur + 1); i++) out.push(i);
  if (cur < total - 2) out.push('r');
  out.push(total);
  return out;
}

export default function DataTable({
  columns, fetchData, filters = [], dateRange = false, rowActions, bulkActions, toolbarActions,
  reloadKey = 0, defaultSort = { key: 'id', order: 'desc' }, exportName = 'export', onRowClick,
  emptyText = 'No records found', emptyAction, searchPlaceholder = 'Search…', initialFilters = {},
}) {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const q = useDebounce(search.trim(), 350);
  const [sort, setSort] = useState(defaultSort);
  const [fv, setFv] = useState(initialFilters); // { key: { value, label } }
  const [range, setRange] = useState({ from: '', to: '' });
  const [state, setState] = useState({ rows: [], total: 0, loading: true });
  const [selected, setSelected] = useState(() => new Set());
  const [hidden, setHidden] = useState(() => new Set(columns.filter((c) => c.defaultHidden).map((c) => c.key)));
  const [panel, setPanel] = useState(false);
  const [colMenu, setColMenu] = useState(false);
  const [dense, setDense] = useState(false);
  const colRef = useRef(null);
  const headCheck = useRef(null);
  const reqId = useRef(0);
  useClickOutside(colRef, () => setColMenu(false));

  const params = useMemo(() => {
    const p = { page, limit, search: q, sort: sort.key, order: sort.order };
    Object.entries(fv).forEach(([k, v]) => { if (v?.value !== '' && v?.value != null) p[k] = v.value; });
    if (range.from) p.from = range.from;
    if (range.to) p.to = range.to;
    return p;
  }, [page, limit, q, sort, fv, range]);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    setState((s) => ({ ...s, loading: true }));
    try {
      const res = await fetchData(params);
      if (id !== reqId.current) return; // ignore out-of-order responses
      setState({ rows: res.rows || [], total: res.total || 0, loading: false });
      setSelected(new Set());
    } catch (e) {
      if (id !== reqId.current) return;
      setState((s) => ({ ...s, loading: false }));
      toast.error(e.message);
    }
  }, [fetchData, params, toast]);

  useEffect(() => { load(); }, [load, reloadKey]);
  useEffect(() => { setPage(1); }, [q]);

  const pages = Math.max(1, Math.ceil(state.total / limit));
  useEffect(() => { if (page > pages) setPage(pages); }, [page, pages]);

  const visible = columns.filter((c) => !hidden.has(c.key));
  const ids = state.rows.map((r) => r.id);
  const allSel = ids.length > 0 && ids.every((id) => selected.has(id));
  const someSel = ids.some((id) => selected.has(id));
  useEffect(() => { if (headCheck.current) headCheck.current.indeterminate = someSel && !allSel; }, [someSel, allSel]);

  const toggleAll = () => setSelected(allSel ? new Set() : new Set(ids));
  const toggleOne = (id) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const clearSel = () => setSelected(new Set());
  const selectedRows = state.rows.filter((r) => selected.has(r.id));

  const toggleSort = (key) => setSort((s) => (s.key === key ? { key, order: s.order === 'asc' ? 'desc' : 'asc' } : { key, order: 'asc' }));
  const setFilter = (key, value, label) => { setFv((s) => ({ ...s, [key]: { value, label } })); setPage(1); };
  const clearFilters = () => { setFv({}); setRange({ from: '', to: '' }); setPage(1); };

  const chips = [
    ...Object.entries(fv).filter(([, v]) => v?.value).map(([k, v]) => ({ key: k, text: `${filters.find((f) => f.key === k)?.label || humanize(k)}: ${v.label || v.value}` })),
    ...(range.from ? [{ key: '__from', text: `From: ${range.from}` }] : []),
    ...(range.to ? [{ key: '__to', text: `To: ${range.to}` }] : []),
  ];
  const removeChip = (k) => {
    if (k === '__from') setRange((r) => ({ ...r, from: '' }));
    else if (k === '__to') setRange((r) => ({ ...r, to: '' }));
    else setFv((s) => { const n = { ...s }; delete n[k]; return n; });
    setPage(1);
  };

  const exportCols = visible.filter((c) => !c.noExport).map((c) => ({ ...c, exportValue: c.exportValue || ((r) => r[`${c.key}_label`] ?? r[c.key]) }));
  const exportRows = (rows) => downloadCSV(`${exportName}-${today()}.csv`, exportCols, rows);
  const exportAll = async () => {
    try { const res = await fetchData({ ...params, page: 1, limit: 5000 }); exportRows(res.rows); toast.success(`Exported ${res.rows.length} rows`); }
    catch (e) { toast.error(e.message); }
  };

  const from = state.total ? (page - 1) * limit + 1 : 0;
  const to = Math.min(page * limit, state.total);
  const colSpan = visible.length + 1 + (rowActions ? 1 : 0);

  return (
    <div className={cx('dt card', dense && 'dt-dense')}>
      {/* ---------- toolbar ---------- */}
      <div className="dt-toolbar">
        <div className="search-box">
          <Search size={16} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={searchPlaceholder} aria-label="Search" />
          {search && <button className="icon-btn" onClick={() => setSearch('')} aria-label="Clear search"><X size={14} /></button>}
        </div>
        <div className="dt-tools">
          {(filters.length > 0 || dateRange) && (
            <button className={cx('btn btn-ghost', (panel || chips.length) && 'is-active')} onClick={() => setPanel((p) => !p)}>
              <SlidersHorizontal size={16} /><span className="hide-sm">Filters</span>{chips.length > 0 && <span className="count-pill">{chips.length}</span>}
            </button>
          )}
          <div className="dropdown" ref={colRef}>
            <button className="btn btn-ghost" onClick={() => setColMenu((v) => !v)} title="Show / hide columns">
              <Columns3 size={16} /><span className="hide-sm">Columns</span>
            </button>
            {colMenu && (
              <div className="dropdown-menu right">
                <div className="dropdown-title">Visible columns</div>
                {columns.map((c) => (
                  <label key={c.key} className="dropdown-check">
                    <input type="checkbox" checked={!hidden.has(c.key)} onChange={() => setHidden((h) => { const n = new Set(h); n.has(c.key) ? n.delete(c.key) : n.add(c.key); return n; })} />
                    {c.label}
                  </label>
                ))}
              </div>
            )}
          </div>
          <button className={cx('btn btn-ghost btn-icon', dense && 'is-active')} title="Compact rows" onClick={() => setDense((d) => !d)}><Rows3 size={16} /></button>
          <button className="btn btn-ghost btn-icon" title="Export all as CSV" onClick={exportAll}><Download size={16} /></button>
          <button className="btn btn-ghost btn-icon" title="Refresh" onClick={load}><RefreshCw size={16} className={state.loading ? 'spin' : ''} /></button>
          {toolbarActions}
        </div>
      </div>

      {/* ---------- filters ---------- */}
      {panel && (
        <div className="dt-filters">
          {filters.map((f) => <FilterSelect key={f.key} filter={f} value={fv[f.key]?.value} onChange={(v, l) => setFilter(f.key, v, l)} />)}
          {dateRange && (
            <>
              <label className="field"><span className="field-label">From date</span><input type="date" className="input" value={range.from} onChange={(e) => { setRange((r) => ({ ...r, from: e.target.value })); setPage(1); }} /></label>
              <label className="field"><span className="field-label">To date</span><input type="date" className="input" value={range.to} onChange={(e) => { setRange((r) => ({ ...r, to: e.target.value })); setPage(1); }} /></label>
            </>
          )}
          <div className="dt-filter-actions"><button className="btn btn-ghost btn-sm" onClick={clearFilters}>Reset</button></div>
        </div>
      )}
      {chips.length > 0 && (
        <div className="dt-chips">
          {chips.map((c) => <span key={c.key} className="chip">{c.text}<button onClick={() => removeChip(c.key)} aria-label="Remove filter"><X size={12} /></button></span>)}
          <button className="btn-link small" onClick={clearFilters}>Clear all</button>
        </div>
      )}

      {/* ---------- bulk bar ---------- */}
      {selected.size > 0 && (
        <div className="dt-bulkbar">
          <span><strong>{selected.size}</strong> selected</span>
          <div className="dt-bulk-actions">
            {bulkActions?.([...selected], selectedRows, clearSel)}
            <button className="btn btn-ghost btn-sm" onClick={() => exportRows(selectedRows)}><Download size={14} />Export</button>
            <button className="btn btn-ghost btn-sm" onClick={clearSel}><X size={14} />Clear</button>
          </div>
        </div>
      )}

      {/* ---------- table ---------- */}
      <div className={cx('dt-wrap', state.loading && state.rows.length > 0 && 'is-loading')}>
        <table className="dt-table">
          <thead>
            <tr>
              <th className="dt-check"><input type="checkbox" ref={headCheck} checked={allSel} onChange={toggleAll} aria-label="Select all on this page" /></th>
              {visible.map((c) => {
                const sk = c.sortKey || c.key;
                const can = c.sortable !== false;
                const active = sort.key === sk;
                return (
                  <th key={c.key} className={cx(can && 'sortable', c.align && `ta-${c.align}`, active && 'is-sorted')} style={{ width: c.width }} onClick={() => can && toggleSort(sk)}>
                    <span className="th-inner">{c.label}{can && (active ? (sort.order === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />) : <ArrowUpDown size={13} className="sort-idle" />)}</span>
                  </th>
                );
              })}
              {rowActions && <th className="ta-right dt-actions-h">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {state.loading && state.rows.length === 0 && Array.from({ length: Math.min(limit, 6) }, (_, i) => (
              <tr key={`sk${i}`} className="skeleton-row"><td colSpan={colSpan}><span className="skeleton" /></td></tr>
            ))}
            {!state.loading && state.rows.length === 0 && (
              <tr className="empty-row"><td colSpan={colSpan}>
                <div className="empty"><div className="empty-icon"><Inbox size={26} /></div><h4>{emptyText}</h4>
                  <p className="muted">{q || chips.length ? 'Try changing your search or filters.' : 'Create your first record to get started.'}</p>{emptyAction}</div>
              </td></tr>
            )}
            {state.rows.map((row) => (
              <tr key={row.id} className={cx(selected.has(row.id) && 'is-selected', onRowClick && 'clickable')} onClick={() => onRowClick?.(row)}>
                <td className="dt-check" onClick={(e) => e.stopPropagation()}>
                  <input type="checkbox" checked={selected.has(row.id)} onChange={() => toggleOne(row.id)} aria-label="Select row" />
                </td>
                {visible.map((c, i) => (
                  <td key={c.key} data-label={c.label} className={cx(c.align && `ta-${c.align}`, i === 0 && 'dt-primary')}>
                    {c.render ? c.render(row) : (row[c.key] ?? <span className="muted">—</span>)}
                  </td>
                ))}
                {rowActions && (
                  <td className="ta-right dt-actions" onClick={(e) => e.stopPropagation()}>
                    <div className="row-actions">
                      {rowActions(row).filter(Boolean).map((a) => (
                        <button key={a.label} className={cx('btn btn-ghost btn-icon btn-sm', a.danger && 'text-danger')} title={a.label} aria-label={a.label} onClick={() => a.onClick(row)}>
                          <a.icon size={16} />
                        </button>
                      ))}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ---------- pagination ---------- */}
      <div className="dt-footer">
        <div className="dt-info">
          <span>Showing <b>{from}</b>–<b>{to}</b> of <b>{state.total}</b></span>
          <select className="input input-sm" value={limit} onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }} aria-label="Rows per page">
            {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n} / page</option>)}
          </select>
        </div>
        <div className="pager">
          <button className="pg" disabled={page <= 1} onClick={() => setPage(1)} aria-label="First page"><ChevronsLeft size={15} /></button>
          <button className="pg" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page"><ChevronLeft size={15} /></button>
          {pageList(page, pages).map((p) => (typeof p === 'number'
            ? <button key={p} className={cx('pg pg-num', p === page && 'active')} onClick={() => setPage(p)}>{p}</button>
            : <span key={p} className="pg-gap">…</span>))}
          <button className="pg" disabled={page >= pages} onClick={() => setPage((p) => p + 1)} aria-label="Next page"><ChevronRight size={15} /></button>
          <button className="pg" disabled={page >= pages} onClick={() => setPage(pages)} aria-label="Last page"><ChevronsRight size={15} /></button>
        </div>
      </div>
    </div>
  );
}
