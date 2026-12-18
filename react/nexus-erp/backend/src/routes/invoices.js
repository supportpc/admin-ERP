/**
 * INVOICES  →  /api/invoices   (list/delete/bulk use the generic /api/m/invoices)
 * GET  /next-number            preview of next invoice number
 * GET  /:id                    invoice + items + customer + company settings
 * POST /                       create (with items)  – totals calculated on server
 * PUT  /:id                    update (with items)
 * POST /:id/payments           record a payment  { amount, payment_date, mode, reference, notes }
 * POST /:id/email              email the invoice { to, subject, message }
 */
import { Router } from 'express';
import { query, tx } from '../db.js';
import { ah, httpError } from '../utils/http.js';
import { calcInvoice, applyInvoicePayment } from '../utils/invoiceCalc.js';
import { getSettings } from '../utils/settings.js';
import { logActivity } from '../utils/activity.js';
import { sendMail, fromAddress } from '../services/mailer.js';
import { invoiceEmailHtml } from '../services/templates.js';

const router = Router();
const EDITABLE_STATUS = ['draft', 'sent', 'cancelled'];

const nextNumber = async (prefix) => {
  const [{ next }] = await query('SELECT COALESCE(MAX(id),0) + 1 AS next FROM invoices');
  return `${prefix}${String(next).padStart(5, '0')}`;
};

async function loadInvoice(id) {
  const [invoice] = await query('SELECT * FROM invoices WHERE id = ?', [id]);
  if (!invoice) throw httpError(404, 'Invoice not found');
  const items = await query('SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY sort_order, id', [id]);
  const [customer] = await query('SELECT * FROM customers WHERE id = ?', [invoice.customer_id]);
  const company = await getSettings();
  return { invoice, items, customer, company };
}

router.get('/next-number', ah(async (_req, res) => {
  const s = await getSettings();
  res.json({ invoice_no: await nextNumber(s.invoice_prefix || 'INV-') });
}));

router.get('/:id', ah(async (req, res) => res.json(await loadInvoice(req.params.id))));

async function saveInvoice(req, res) {
  const id = req.params.id ? Number(req.params.id) : null;
  const b = req.body || {};
  if (!b.customer_id) throw httpError(400, 'Please select a customer');
  if (!b.invoice_date) throw httpError(400, 'Invoice date is required');

  const settings = await getSettings();
  const sameState = !b.place_of_supply || !settings.company_state || b.place_of_supply === settings.company_state;
  const c = calcInvoice(b.items || [], { sameState, shipping: b.shipping_charge });
  if (!c.lines.length) throw httpError(400, 'Add at least one item');

  let paid = 0;
  if (id) {
    const [old] = await query('SELECT amount_paid FROM invoices WHERE id = ?', [id]);
    if (!old) throw httpError(404, 'Invoice not found');
    paid = Number(old.amount_paid) || 0;
  }
  const balance = Math.max(0, c.grand_total - paid);
  let status = EDITABLE_STATUS.includes(b.status) ? b.status : 'draft';
  if (status !== 'cancelled' && paid > 0) status = balance <= 0 ? 'paid' : 'partial';

  const head = {
    invoice_no: b.invoice_no || null,
    customer_id: b.customer_id,
    invoice_date: b.invoice_date,
    due_date: b.due_date || null,
    reference_no: b.reference_no || null,
    place_of_supply: b.place_of_supply || null,
    currency: b.currency || 'INR',
    billing_address: b.billing_address || null,
    shipping_address: b.shipping_address || null,
    subtotal: c.subtotal, discount_total: c.discount_total, taxable_total: c.taxable_total,
    tax_total: c.tax_total, cgst: c.cgst, sgst: c.sgst, igst: c.igst,
    shipping_charge: c.shipping_charge, round_off: c.round_off, grand_total: c.grand_total,
    balance_due: balance, status,
    notes: b.notes || null, terms: b.terms || null,
  };

  const savedId = await tx(async (q) => {
    let invId = id;
    if (invId) {
      await q('UPDATE invoices SET ? WHERE id = ?', [head, invId]);
      await q('DELETE FROM invoice_items WHERE invoice_id = ?', [invId]);
    } else {
      const r = await q('INSERT INTO invoices SET ?', [{ ...head, created_by: req.user?.id || null }]);
      invId = r.insertId;
      if (!head.invoice_no) {
        await q('UPDATE invoices SET invoice_no = ? WHERE id = ?', [`${settings.invoice_prefix || 'INV-'}${String(invId).padStart(5, '0')}`, invId]);
      }
    }
    for (const line of c.lines) await q('INSERT INTO invoice_items SET ?', [{ ...line, invoice_id: invId }]);
    return invId;
  });

  await logActivity(req, id ? 'update' : 'create', 'invoices', savedId, `${id ? 'Updated' : 'Created'} invoice #${savedId}`);
  res.status(id ? 200 : 201).json({ id: savedId, ...(await loadInvoice(savedId)) });
}

router.post('/', ah(saveInvoice));
router.put('/:id', ah(saveInvoice));

router.post('/:id/payments', ah(async (req, res) => {
  const id = Number(req.params.id);
  const [inv] = await query('SELECT id, customer_id, balance_due, status FROM invoices WHERE id = ?', [id]);
  if (!inv) throw httpError(404, 'Invoice not found');
  if (inv.status === 'cancelled') throw httpError(400, 'Cannot add payment to a cancelled invoice');
  const amount = Number(req.body.amount);
  if (!(amount > 0)) throw httpError(400, 'Enter a valid amount');

  const r = await query('INSERT INTO payments SET ?', [{
    invoice_id: id, customer_id: inv.customer_id, amount,
    payment_date: req.body.payment_date || new Date().toISOString().slice(0, 10),
    mode: req.body.mode || null, reference: req.body.reference || null, notes: req.body.notes || null, status: 'received',
  }]);
  await query('UPDATE payments SET payment_no = ? WHERE id = ?', [`PAY-${String(r.insertId).padStart(5, '0')}`, r.insertId]);
  await applyInvoicePayment(id, amount);
  await logActivity(req, 'payment', 'invoices', id, `Payment of ${amount} recorded`);
  res.status(201).json(await loadInvoice(id));
}));

router.post('/:id/email', ah(async (req, res) => {
  const data = await loadInvoice(req.params.id);
  const to = req.body.to || data.customer?.email;
  if (!to) throw httpError(400, 'Customer has no email address');
  const subject = req.body.subject || `Invoice ${data.invoice.invoice_no} from ${data.company.company_name || 'us'}`;
  const html = invoiceEmailHtml({ ...data, message: req.body.message });

  let result;
  try { result = await sendMail({ to, subject, html }); }
  catch (e) { throw httpError(502, `Email could not be sent: ${e.message}`); }

  await query('INSERT INTO emails SET ?', [{
    owner_id: req.user?.id || null, folder: 'sent', message_id: result.messageId,
    from_name: data.company.company_name || null, from_email: fromAddress() || data.company.company_email || null,
    to_emails: to, subject, body_html: html, body_text: req.body.message || subject, is_read: 1,
    sent_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
  }]);
  if (data.invoice.status === 'draft') await query("UPDATE invoices SET status = 'sent' WHERE id = ?", [data.invoice.id]);
  await logActivity(req, 'email', 'invoices', data.invoice.id, `Invoice emailed to ${to}`);
  res.json({ success: true, smtp: !result.skipped });
}));

export default router;
