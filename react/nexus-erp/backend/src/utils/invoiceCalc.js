import { query } from '../db.js';

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

/**
 * GST invoice calculator (same logic as frontend/src/utils/invoice.js).
 * - Each line: qty × rate − discount% = taxable; taxable × GST% = tax.
 * - Same state (company state === place of supply) → CGST + SGST (half each).
 * - Different state → IGST.
 * - Grand total is rounded to the nearest rupee; difference stored as round_off.
 */
export function calcInvoice(items = [], { sameState = true, shipping = 0 } = {}) {
  let subtotal = 0, discount = 0, taxable = 0, tax = 0;
  const lines = items
    .filter((i) => i && (String(i.description || '').trim() || i.product_id))
    .map((i, idx) => {
      const qty = Number(i.qty) || 0;
      const rate = Number(i.rate) || 0;
      const discount_pct = Math.min(100, Math.max(0, Number(i.discount_pct) || 0));
      const tax_rate = Math.max(0, Number(i.tax_rate) || 0);
      const gross = qty * rate;
      const disc = (gross * discount_pct) / 100;
      const lineTaxable = gross - disc;
      const lineTax = (lineTaxable * tax_rate) / 100;
      subtotal += gross; discount += disc; taxable += lineTaxable; tax += lineTax;
      return {
        product_id: i.product_id || null,
        description: String(i.description || '').trim() || 'Item',
        hsn: i.hsn || null,
        unit: i.unit || null,
        qty, rate, discount_pct, tax_rate,
        taxable_amount: r2(lineTaxable),
        tax_amount: r2(lineTax),
        amount: r2(lineTaxable + lineTax),
        sort_order: idx,
      };
    });
  const ship = r2(shipping);
  const raw = taxable + tax + ship;
  const grand = Math.round(raw);
  return {
    lines,
    subtotal: r2(subtotal),
    discount_total: r2(discount),
    taxable_total: r2(taxable),
    tax_total: r2(tax),
    cgst: sameState ? r2(tax / 2) : 0,
    sgst: sameState ? r2(tax / 2) : 0,
    igst: sameState ? 0 : r2(tax),
    shipping_charge: ship,
    round_off: r2(grand - raw),
    grand_total: grand,
  };
}

/**
 * Add (or subtract, with a negative delta) a payment to an invoice and
 * recalculate balance + status in one UPDATE (MySQL evaluates SET left→right).
 */
export async function applyInvoicePayment(invoiceId, delta, q = query) {
  if (!invoiceId || !Number(delta)) return;
  await q(
    `UPDATE invoices SET
       amount_paid = GREATEST(0, amount_paid + ?),
       balance_due = GREATEST(0, grand_total - amount_paid),
       status = CASE
         WHEN status = 'cancelled' THEN status
         WHEN amount_paid >= grand_total THEN 'paid'
         WHEN amount_paid > 0 THEN 'partial'
         WHEN status IN ('paid','partial') THEN 'sent'
         ELSE status END
     WHERE id = ?`,
    [Number(delta), invoiceId]
  );
}
