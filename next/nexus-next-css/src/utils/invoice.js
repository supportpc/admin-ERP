// GST invoice calculator – identical to src/server/invoiceCalc.js (server)
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

export const blankItem = () => ({ product_id: '', description: '', hsn: '', qty: 1, unit: 'Nos', rate: 0, discount_pct: 0, tax_rate: 18 });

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
      return { ...i, product_id: i.product_id || null, description: String(i.description || '').trim() || 'Item', qty, rate, discount_pct, tax_rate,
        taxable_amount: r2(lineTaxable), tax_amount: r2(lineTax), amount: r2(lineTaxable + lineTax), sort_order: idx };
    });
  const ship = r2(shipping);
  const raw = taxable + tax + ship;
  const grand = Math.round(raw);
  return {
    lines,
    subtotal: r2(subtotal), discount_total: r2(discount), taxable_total: r2(taxable), tax_total: r2(tax),
    cgst: sameState ? r2(tax / 2) : 0, sgst: sameState ? r2(tax / 2) : 0, igst: sameState ? 0 : r2(tax),
    shipping_charge: ship, round_off: r2(grand - raw), grand_total: grand,
  };
}

/** HSN / rate-wise tax summary for the printed invoice. */
export function taxSummary(items = [], sameState = true) {
  const map = new Map();
  items.forEach((i) => {
    const key = `${i.hsn || '-'}|${Number(i.tax_rate)}`;
    const row = map.get(key) || { hsn: i.hsn || '-', rate: Number(i.tax_rate), taxable: 0, tax: 0 };
    row.taxable += Number(i.taxable_amount) || 0;
    row.tax += Number(i.tax_amount) || 0;
    map.set(key, row);
  });
  return [...map.values()].map((r) => ({
    ...r, taxable: r2(r.taxable), tax: r2(r.tax),
    cgst: sameState ? r2(r.tax / 2) : 0, sgst: sameState ? r2(r.tax / 2) : 0, igst: sameState ? 0 : r2(r.tax),
  }));
}
