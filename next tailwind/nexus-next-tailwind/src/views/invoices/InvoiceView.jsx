'use client';

/** Printable GST tax invoice + payments + email. Use "Print / PDF" → Save as PDF. */
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from '@/lib/router';
import { ArrowLeft, Ban, IndianRupee, Mail, Pencil, Printer, Send } from 'lucide-react';
import { api } from '../../api/index.js';
import { Badge, Modal, PageHeader, PageLoader, Spinner } from '../../components/ui.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { fmtDate, humanize, money, toWords, today } from '../../utils/format.js';
import { taxSummary } from '../../utils/invoice.js';

export default function InvoiceView() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [payments, setPayments] = useState([]);
  const [payOpen, setPayOpen] = useState(false);
  const [mailOpen, setMailOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pay, setPay] = useState({});
  const [mail, setMail] = useState({});

  const load = useCallback(async () => {
    try {
      const d = await api.getInvoice(id);
      setData(d);
      const p = await api.list('payments', { invoice_id: id, limit: 100, sort: 'payment_date', order: 'asc' });
      setPayments(p.rows);
    } catch (e) { toast.error(e.message); navigate('/invoices'); }
  }, [id, navigate, toast]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (data && params.get('print') === '1') setTimeout(() => window.print(), 400); }, [data, params]);

  if (!data) return <PageLoader />;
  const { invoice: inv, items, customer, company: co } = data;
  const sameState = Number(inv.igst) === 0;
  const summary = taxSummary(items, sameState);

  const openPay = () => { setPay({ amount: inv.balance_due, payment_date: today(), mode: 'upi', reference: '', notes: '' }); setPayOpen(true); };
  const openMail = () => {
    setMail({ to: customer?.email || '', subject: `Invoice ${inv.invoice_no} from ${co.company_name || ''}`,
      message: `Please find invoice ${inv.invoice_no} for ${money(inv.grand_total)} due on ${fmtDate(inv.due_date)}.\n\nThank you for your business!` });
    setMailOpen(true);
  };

  const submitPay = async () => {
    setBusy(true);
    try { await api.recordPayment(inv.id, pay); toast.success('Payment recorded'); setPayOpen(false); load(); }
    catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  const submitMail = async () => {
    setBusy(true);
    try {
      const r = await api.emailInvoice(inv.id, mail);
      toast.success(r.smtp ? 'Invoice emailed' : 'Saved to Sent (SMTP not configured, email not delivered)');
      setMailOpen(false); load(); window.dispatchEvent(new Event('mail:changed'));
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  const cancel = async () => {
    if (!window.confirm('Cancel this invoice?')) return;
    try { await api.bulkStatus('invoices', [inv.id], 'cancelled'); toast.success('Invoice cancelled'); load(); } catch (e) { toast.error(e.message); }
  };

  return (
    <>
      <div className="no-print">
        <PageHeader
          title={inv.invoice_no}
          subtitle={<span className="inline-flex items-center gap-2">{customer?.name} · <Badge value={inv.status} /></span>}
          crumbs={[{ label: 'Invoices', to: '/invoices' }, { label: inv.invoice_no }]}
          actions={<>
            <button className="btn btn-ghost" onClick={() => navigate('/invoices')}><ArrowLeft size={17} /><span className="hide-sm">Back</span></button>
            <button className="btn btn-ghost" onClick={() => navigate(`/invoices/${inv.id}/edit`)}><Pencil size={16} /><span className="hide-sm">Edit</span></button>
            <button className="btn btn-ghost" onClick={() => window.print()}><Printer size={16} /><span className="hide-sm">Print / PDF</span></button>
            <button className="btn btn-ghost" onClick={openMail}><Mail size={16} /><span className="hide-sm">Email</span></button>
            {inv.status !== 'cancelled' && Number(inv.balance_due) > 0 && <button className="btn btn-primary" onClick={openPay}><IndianRupee size={16} />Record payment</button>}
          </>}
        />
      </div>

      <div className="invoice-layout">
        <article className="invoice-paper print-area">
          <header className="inv-head">
            <div className="inv-company">
              {co.company_logo ? <img src={co.company_logo} alt="" className="inv-logo" /> : <div className="brand-logo lg">{(co.company_name || 'N')[0]}</div>}
              <div>
                <h2>{co.company_name}</h2>
                <p>{co.company_address}<br />{[co.company_city, co.company_state, co.company_pincode].filter(Boolean).join(', ')}</p>
                <p>{co.company_phone}{co.company_email && ` · ${co.company_email}`}</p>
                {co.company_gstin && <p><b>GSTIN:</b> {co.company_gstin}{co.company_pan && <> · <b>PAN:</b> {co.company_pan}</>}</p>}
              </div>
            </div>
            <div className="inv-title">
              <h1>TAX INVOICE</h1>
              <table className="inv-meta">
                <tbody>
                  <tr><td>Invoice #</td><td>{inv.invoice_no}</td></tr>
                  <tr><td>Invoice date</td><td>{fmtDate(inv.invoice_date)}</td></tr>
                  <tr><td>Due date</td><td>{fmtDate(inv.due_date)}</td></tr>
                  {inv.reference_no && <tr><td>PO / Ref</td><td>{inv.reference_no}</td></tr>}
                  <tr><td>Place of supply</td><td>{inv.place_of_supply || '—'}</td></tr>
                </tbody>
              </table>
              <span className={`inv-stamp stamp-${inv.status}`}>{humanize(inv.status)}</span>
            </div>
          </header>

          <section className="inv-parties">
            <div><h4>Bill to</h4><p className="pre">{inv.billing_address || customer?.name}</p>{customer?.email && <p>{customer.email} · {customer.phone}</p>}</div>
            <div><h4>Ship to</h4><p className="pre">{inv.shipping_address || inv.billing_address || '—'}</p></div>
          </section>

          <div className="inv-table-wrap">
            <table className="inv-table">
              <thead>
                <tr><th>#</th><th>Item & description</th><th>HSN/SAC</th><th className="ta-right">Qty</th><th className="ta-right">Rate</th><th className="ta-right">Disc</th><th className="ta-right">Taxable</th><th className="ta-right">GST</th><th className="ta-right">Amount</th></tr>
              </thead>
              <tbody>
                {items.map((it, i) => (
                  <tr key={it.id || i}>
                    <td>{i + 1}</td><td><b>{it.description}</b></td><td>{it.hsn || '—'}</td>
                    <td className="ta-right">{Number(it.qty)} {it.unit}</td><td className="ta-right">{money(it.rate)}</td>
                    <td className="ta-right">{Number(it.discount_pct) ? `${Number(it.discount_pct)}%` : '—'}</td>
                    <td className="ta-right">{money(it.taxable_amount)}</td>
                    <td className="ta-right">{money(it.tax_amount)}<small> ({Number(it.tax_rate)}%)</small></td>
                    <td className="ta-right fw-600">{money(it.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <section className="inv-bottom">
            <div className="inv-left">
              <p className="inv-words"><b>Amount in words:</b> {toWords(inv.grand_total)}</p>
              <table className="inv-tax">
                <thead><tr><th>HSN/SAC</th><th className="ta-right">Taxable</th>{sameState ? <><th className="ta-right">CGST</th><th className="ta-right">SGST</th></> : <th className="ta-right">IGST</th>}<th className="ta-right">Total tax</th></tr></thead>
                <tbody>
                  {summary.map((r) => (
                    <tr key={`${r.hsn}-${r.rate}`}>
                      <td>{r.hsn} <small>@{r.rate}%</small></td><td className="ta-right">{money(r.taxable)}</td>
                      {sameState ? <><td className="ta-right">{money(r.cgst)}</td><td className="ta-right">{money(r.sgst)}</td></> : <td className="ta-right">{money(r.igst)}</td>}
                      <td className="ta-right">{money(r.tax)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {co.bank_details && <div className="inv-block"><h4>Bank details</h4><p className="pre">{co.bank_details}</p></div>}
              {inv.notes && <div className="inv-block"><h4>Notes</h4><p className="pre">{inv.notes}</p></div>}
              {inv.terms && <div className="inv-block"><h4>Terms & conditions</h4><p className="pre small">{inv.terms}</p></div>}
            </div>
            <div className="inv-right">
              <dl className="totals">
                <div><dt>Subtotal</dt><dd>{money(inv.subtotal)}</dd></div>
                {Number(inv.discount_total) > 0 && <div><dt>Discount</dt><dd>− {money(inv.discount_total)}</dd></div>}
                <div><dt>Taxable amount</dt><dd>{money(inv.taxable_total)}</dd></div>
                {sameState ? <><div><dt>CGST</dt><dd>{money(inv.cgst)}</dd></div><div><dt>SGST</dt><dd>{money(inv.sgst)}</dd></div></> : <div><dt>IGST</dt><dd>{money(inv.igst)}</dd></div>}
                {Number(inv.shipping_charge) > 0 && <div><dt>Shipping</dt><dd>{money(inv.shipping_charge)}</dd></div>}
                {Number(inv.round_off) !== 0 && <div><dt>Round off</dt><dd>{money(inv.round_off)}</dd></div>}
                <div className="grand"><dt>Grand total</dt><dd>{money(inv.grand_total)}</dd></div>
                <div><dt>Amount paid</dt><dd className="text-success">{money(inv.amount_paid)}</dd></div>
                <div className="due"><dt>Balance due</dt><dd>{money(inv.balance_due)}</dd></div>
              </dl>
              <div className="inv-sign">
                <p>For <b>{co.company_name}</b></p>
                <div className="sign-space" />
                <p>{co.signature_label || 'Authorised Signatory'}</p>
              </div>
            </div>
          </section>
          <footer className="inv-foot">This is a computer-generated invoice. {co.company_website}</footer>
        </article>

        <aside className="stack no-print">
          <div className="card pad">
            <h3 className="section-title">Payment status</h3>
            <div className="progress lg"><span style={{ width: `${Math.min(100, (Number(inv.amount_paid) / Math.max(1, Number(inv.grand_total))) * 100)}%` }} /></div>
            <p className="small muted mt-1.5">{money(inv.amount_paid)} of {money(inv.grand_total)} received</p>
            {inv.status !== 'cancelled' && Number(inv.balance_due) > 0 && <button className="btn btn-primary btn-block mt-3" onClick={openPay}><IndianRupee size={16} />Record payment</button>}
          </div>
          <div className="card pad">
            <h3 className="section-title">Payments ({payments.length})</h3>
            <ul className="mini-list">
              {payments.map((p) => (
                <li key={p.id}><span className="mini-icon tone-success"><IndianRupee size={14} /></span><div><b>{money(p.amount)}</b><small>{fmtDate(p.payment_date)} · {humanize(p.mode || '')} {p.reference && `· ${p.reference}`}</small></div></li>
              ))}
              {!payments.length && <li className="muted small">No payments yet</li>}
            </ul>
          </div>
          <div className="card pad stack-sm">
            <button className="btn btn-ghost btn-block" onClick={openMail}><Send size={16} />Email to customer</button>
            {inv.status !== 'cancelled' && <button className="btn btn-ghost btn-block text-danger" onClick={cancel}><Ban size={16} />Cancel invoice</button>}
          </div>
        </aside>
      </div>

      <Modal open={payOpen} onClose={() => setPayOpen(false)} title="Record payment" subtitle={`Balance due ${money(inv.balance_due)}`} size="sm"
        footer={<><button className="btn btn-ghost" onClick={() => setPayOpen(false)}>Cancel</button><button className="btn btn-primary" onClick={submitPay} disabled={busy}>{busy && <Spinner />}Save payment</button></>}>
        <div className="form-grid">
          <label className="field"><span className="field-label">Amount (₹)</span><input type="number" className="input" value={pay.amount ?? ''} onChange={(e) => setPay({ ...pay, amount: e.target.value })} /></label>
          <label className="field"><span className="field-label">Date</span><input type="date" className="input" value={pay.payment_date || ''} onChange={(e) => setPay({ ...pay, payment_date: e.target.value })} /></label>
          <label className="field"><span className="field-label">Mode</span>
            <select className="input" value={pay.mode || ''} onChange={(e) => setPay({ ...pay, mode: e.target.value })}>{['cash', 'upi', 'bank_transfer', 'cheque', 'card'].map((m) => <option key={m} value={m}>{humanize(m)}</option>)}</select></label>
          <label className="field"><span className="field-label">Reference / UTR</span><input className="input" value={pay.reference || ''} onChange={(e) => setPay({ ...pay, reference: e.target.value })} /></label>
          <label className="field col-full"><span className="field-label">Notes</span><textarea className="input" rows={2} value={pay.notes || ''} onChange={(e) => setPay({ ...pay, notes: e.target.value })} /></label>
        </div>
      </Modal>

      <Modal open={mailOpen} onClose={() => setMailOpen(false)} title="Email invoice"
        footer={<><button className="btn btn-ghost" onClick={() => setMailOpen(false)}>Cancel</button><button className="btn btn-primary" onClick={submitMail} disabled={busy}>{busy ? <Spinner /> : <Send size={16} />}Send</button></>}>
        <div className="form-grid">
          <label className="field col-full"><span className="field-label">To</span><input className="input" type="email" value={mail.to || ''} onChange={(e) => setMail({ ...mail, to: e.target.value })} /></label>
          <label className="field col-full"><span className="field-label">Subject</span><input className="input" value={mail.subject || ''} onChange={(e) => setMail({ ...mail, subject: e.target.value })} /></label>
          <label className="field col-full"><span className="field-label">Message</span><textarea className="input" rows={5} value={mail.message || ''} onChange={(e) => setMail({ ...mail, message: e.target.value })} /></label>
        </div>
      </Modal>
    </>
  );
}
