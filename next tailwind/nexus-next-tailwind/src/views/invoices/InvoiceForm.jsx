'use client';

/**
 * Create / edit a GST invoice with line items. Totals are previewed live here
 * and re-calculated on the server when saved (server is the source of truth).
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from '@/lib/router';
import { ArrowLeft, Copy, Plus, Save, Send, Trash2 } from 'lucide-react';
import { api } from '../../api/index.js';
import { PageHeader, PageLoader, Spinner } from '../../components/ui.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { addDays, INDIAN_STATES, money, toWords, today } from '../../utils/format.js';
import { blankItem, calcInvoice } from '../../utils/invoice.js';

export default function InvoiceForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState('');
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [company, setCompany] = useState({});
  const [errors, setErrors] = useState({});
  const [inv, setInv] = useState({
    invoice_no: '', customer_id: '', invoice_date: today(), due_date: addDays(today(), 15), reference_no: '', place_of_supply: '',
    currency: 'INR', billing_address: '', shipping_address: '', shipping_charge: 0, notes: '', terms: '', status: 'draft',
  });
  const [items, setItems] = useState([blankItem()]);

  useEffect(() => {
    (async () => {
      const [c, p, s] = await Promise.all([api.options('customers'), api.list('products', { limit: 2000, sort: 'name', order: 'asc', status: 'active' }), api.getSettings()]);
      setCustomers(c); setProducts(p.rows); setCompany(s);
      if (isEdit) {
        const d = await api.getInvoice(id);
        setInv({ ...d.invoice, customer_id: String(d.invoice.customer_id) });
        setItems(d.items.length ? d.items.map((i) => ({ ...i, product_id: i.product_id ? String(i.product_id) : '' })) : [blankItem()]);
      } else {
        const no = await api.nextInvoiceNo();
        setInv((v) => ({ ...v, invoice_no: no, notes: s.invoice_notes || '', terms: s.invoice_terms || '', place_of_supply: s.company_state || '', due_date: addDays(v.invoice_date, Number(s.payment_due_days || 15)) }));
      }
    })().catch((e) => toast.error(e.message)).finally(() => setLoading(false));
  }, [id, isEdit, toast]);

  const sameState = !inv.place_of_supply || !company.company_state || inv.place_of_supply === company.company_state;
  const calc = useMemo(() => calcInvoice(items, { sameState, shipping: inv.shipping_charge }), [items, sameState, inv.shipping_charge]);

  const set = (k, v) => { setInv((x) => ({ ...x, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };
  const setItem = (idx, patch) => setItems((list) => list.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  const addItem = () => setItems((l) => [...l, blankItem()]);
  const removeItem = (idx) => setItems((l) => (l.length === 1 ? [blankItem()] : l.filter((_, i) => i !== idx)));
  const dupItem = (idx) => setItems((l) => [...l.slice(0, idx + 1), { ...l[idx] }, ...l.slice(idx + 1)]);

  const pickCustomer = async (cid) => {
    set('customer_id', cid);
    if (!cid) return;
    try {
      const c = await api.get('customers', cid);
      const addr = [c.company || c.name, c.billing_address, [c.city, c.state, c.pincode].filter(Boolean).join(', '), c.gstin ? `GSTIN: ${c.gstin}` : ''].filter(Boolean).join('\n');
      setInv((v) => ({ ...v, customer_id: cid, billing_address: addr, shipping_address: c.shipping_address || '', place_of_supply: c.state || v.place_of_supply }));
    } catch (e) { toast.error(e.message); }
  };

  const pickProduct = (idx, pid) => {
    const p = products.find((x) => String(x.id) === String(pid));
    if (!p) { setItem(idx, { product_id: '' }); return; }
    setItem(idx, { product_id: String(p.id), description: p.name, hsn: p.hsn || '', rate: p.sale_price, tax_rate: Number(p.tax_rate), unit: p.unit_id_label?.match(/\((.+)\)/)?.[1] || 'Nos' });
  };

  const save = async (status) => {
    const errs = {};
    if (!inv.customer_id) errs.customer_id = 'Select a customer';
    if (!inv.invoice_date) errs.invoice_date = 'Required';
    if (!calc.lines.length) errs.items = 'Add at least one item';
    setErrors(errs);
    if (Object.keys(errs).length) { toast.error('Please fix the highlighted fields'); return; }
    setSaving(status);
    try {
      const res = await api.saveInvoice({ ...inv, status, items: calc.lines }, id);
      toast.success(isEdit ? 'Invoice updated' : 'Invoice created');
      navigate(`/invoices/${res.id}`, { replace: true });
    } catch (e) { toast.error(e.message); }
    finally { setSaving(''); }
  };

  if (loading) return <PageLoader />;

  return (
    <>
      <PageHeader
        title={isEdit ? `Edit ${inv.invoice_no}` : 'New Invoice'}
        crumbs={[{ label: 'Invoices', to: '/invoices' }, { label: isEdit ? 'Edit' : 'New' }]}
        actions={<button className="btn btn-ghost" onClick={() => navigate(-1)}><ArrowLeft size={17} />Back</button>}
      />

      <div className="invoice-editor">
        <div className="stack">
          <div className="card pad">
            <h3 className="section-title">Invoice details</h3>
            <div className="form-grid form-grid-3">
              <label className="field"><span className="field-label">Invoice number</span><input className="input" value={inv.invoice_no || ''} onChange={(e) => set('invoice_no', e.target.value)} /></label>
              <label className="field"><span className="field-label">Invoice date<em className="req">*</em></span><input type="date" className="input" value={inv.invoice_date} onChange={(e) => set('invoice_date', e.target.value)} /></label>
              <label className="field"><span className="field-label">Due date</span><input type="date" className="input" value={inv.due_date || ''} onChange={(e) => set('due_date', e.target.value)} /></label>
              <label className={`field ${errors.customer_id ? 'has-error' : ''}`}>
                <span className="field-label">Customer<em className="req">*</em></span>
                <select className="input" value={inv.customer_id} onChange={(e) => pickCustomer(e.target.value)}>
                  <option value="">Select customer</option>
                  {customers.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
                {errors.customer_id && <small className="field-error">{errors.customer_id}</small>}
              </label>
              <label className="field"><span className="field-label">Place of supply</span>
                <select className="input" value={inv.place_of_supply || ''} onChange={(e) => set('place_of_supply', e.target.value)}>
                  <option value="">Select state</option>{INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}
                </select>
                <small className="field-hint">{sameState ? 'Same state → CGST + SGST' : 'Other state → IGST'}</small>
              </label>
              <label className="field"><span className="field-label">PO / Reference #</span><input className="input" value={inv.reference_no || ''} onChange={(e) => set('reference_no', e.target.value)} /></label>
              <label className="field col-span-half"><span className="field-label">Bill to</span><textarea className="input" rows={4} value={inv.billing_address || ''} onChange={(e) => set('billing_address', e.target.value)} /></label>
              <label className="field col-span-half"><span className="field-label">Ship to <small className="muted">(optional)</small></span><textarea className="input" rows={4} value={inv.shipping_address || ''} onChange={(e) => set('shipping_address', e.target.value)} placeholder="Same as billing" /></label>
            </div>
          </div>

          <div className="card pad">
            <div className="card-head tight"><h3 className="section-title">Items</h3>{errors.items && <span className="text-danger small">{errors.items}</span>}</div>
            <div className="items-table-wrap">
              <table className="items-table">
                <thead>
                  <tr><th>#</th><th style={{ minWidth: 220 }}>Item / description</th><th>HSN</th><th>Qty</th><th>Rate (₹)</th><th>Disc %</th><th>GST %</th><th className="ta-right">Amount</th><th /></tr>
                </thead>
                <tbody>
                  {items.map((it, idx) => {
                    const line = calcInvoice([it]).lines[0];
                    return (
                      <tr key={idx}>
                        <td data-label="#">{idx + 1}</td>
                        <td data-label="Item">
                          <select className="input input-sm" value={it.product_id || ''} onChange={(e) => pickProduct(idx, e.target.value)}>
                            <option value="">— Custom item —</option>
                            {products.map((p) => <option key={p.id} value={p.id}>{p.name} · {money(p.sale_price)}</option>)}
                          </select>
                          <input className="input input-sm mt-1.5" placeholder="Description" value={it.description} onChange={(e) => setItem(idx, { description: e.target.value })} />
                        </td>
                        <td data-label="HSN"><input className="input input-sm w-[84px]" value={it.hsn || ''} onChange={(e) => setItem(idx, { hsn: e.target.value })} /></td>
                        <td data-label="Qty"><input type="number" min="0" step="any" className="input input-sm w-[70px]" value={it.qty} onChange={(e) => setItem(idx, { qty: e.target.value })} /></td>
                        <td data-label="Rate"><input type="number" min="0" step="any" className="input input-sm w-[110px]" value={it.rate} onChange={(e) => setItem(idx, { rate: e.target.value })} /></td>
                        <td data-label="Disc %"><input type="number" min="0" max="100" step="any" className="input input-sm w-[70px]" value={it.discount_pct} onChange={(e) => setItem(idx, { discount_pct: e.target.value })} /></td>
                        <td data-label="GST %">
                          <select className="input input-sm w-[84px]" value={Number(it.tax_rate)} onChange={(e) => setItem(idx, { tax_rate: e.target.value })}>
                            {[0, 5, 12, 18, 28].map((r) => <option key={r} value={r}>{r}%</option>)}
                          </select>
                        </td>
                        <td data-label="Amount" className="ta-right fw-600">{money(line?.amount || 0)}</td>
                        <td className="item-actions">
                          <button className="btn btn-ghost btn-icon btn-sm" onClick={() => dupItem(idx)} title="Duplicate row" aria-label="Duplicate row"><Copy size={15} /></button>
                          <button className="btn btn-ghost btn-icon btn-sm text-danger" onClick={() => removeItem(idx)} title="Remove row" aria-label="Remove row"><Trash2 size={15} /></button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <button className="btn btn-soft btn-sm mt-3" onClick={addItem}><Plus size={15} />Add line item</button>
          </div>

          <div className="card pad">
            <div className="form-grid">
              <label className="field"><span className="field-label">Notes to customer</span><textarea className="input" rows={3} value={inv.notes || ''} onChange={(e) => set('notes', e.target.value)} /></label>
              <label className="field"><span className="field-label">Terms & conditions</span><textarea className="input" rows={3} value={inv.terms || ''} onChange={(e) => set('terms', e.target.value)} /></label>
            </div>
          </div>
        </div>

        <aside className="invoice-summary card pad">
          <h3 className="section-title">Summary</h3>
          <dl className="totals">
            <div><dt>Subtotal</dt><dd>{money(calc.subtotal)}</dd></div>
            {calc.discount_total > 0 && <div><dt>Discount</dt><dd className="text-success">− {money(calc.discount_total)}</dd></div>}
            <div><dt>Taxable amount</dt><dd>{money(calc.taxable_total)}</dd></div>
            {sameState ? (<>
              <div><dt>CGST</dt><dd>{money(calc.cgst)}</dd></div>
              <div><dt>SGST</dt><dd>{money(calc.sgst)}</dd></div>
            </>) : <div><dt>IGST</dt><dd>{money(calc.igst)}</dd></div>}
            <div className="totals-input"><dt>Shipping</dt><dd><input type="number" min="0" className="input input-sm w-[110px] ta-right" value={inv.shipping_charge} onChange={(e) => set('shipping_charge', e.target.value)} /></dd></div>
            <div><dt>Round off</dt><dd>{money(calc.round_off)}</dd></div>
            <div className="grand"><dt>Grand total</dt><dd>{money(calc.grand_total)}</dd></div>
          </dl>
          <p className="words">{toWords(calc.grand_total)}</p>
          <div className="stack-sm">
            <button className="btn btn-primary btn-block" onClick={() => save('sent')} disabled={!!saving}>{saving === 'sent' ? <Spinner /> : <Send size={16} />}Save & mark as sent</button>
            <button className="btn btn-ghost btn-block" onClick={() => save('draft')} disabled={!!saving}>{saving === 'draft' ? <Spinner /> : <Save size={16} />}Save as draft</button>
          </div>
        </aside>
      </div>
    </>
  );
}
