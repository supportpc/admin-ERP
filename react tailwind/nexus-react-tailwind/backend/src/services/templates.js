// HTML email template for sending an invoice to a customer.
const esc = (s = '') => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inr = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(Number(n) || 0);

export function invoiceEmailHtml({ invoice, items, company, customer, message }) {
  const rows = items.map((i, n) => `
    <tr>
      <td style="padding:8px;border-bottom:1px solid #eee">${n + 1}</td>
      <td style="padding:8px;border-bottom:1px solid #eee">${esc(i.description)}</td>
      <td style="padding:8px;border-bottom:1px solid #eee;text-align:right">${i.qty}</td>
      <td style="padding:8px;border-bottom:1px solid #eee;text-align:right">${inr(i.rate)}</td>
      <td style="padding:8px;border-bottom:1px solid #eee;text-align:right">${inr(i.amount)}</td>
    </tr>`).join('');
  return `<!doctype html><html><body style="margin:0;background:#f4f6fb;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
  <div style="max-width:640px;margin:24px auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb">
    <div style="background:#4f46e5;color:#fff;padding:24px">
      <div style="font-size:20px;font-weight:bold">${esc(company.company_name || 'Our Company')}</div>
      <div style="opacity:.85;margin-top:4px">Invoice ${esc(invoice.invoice_no)}</div>
    </div>
    <div style="padding:24px">
      <p>Dear ${esc(customer?.name || 'Customer')},</p>
      <p style="white-space:pre-line">${esc(message || 'Please find your invoice details below.')}</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;margin:16px 0">
        <thead><tr style="background:#f3f4f6">
          <th style="padding:8px;text-align:left">#</th><th style="padding:8px;text-align:left">Item</th>
          <th style="padding:8px;text-align:right">Qty</th><th style="padding:8px;text-align:right">Rate</th>
          <th style="padding:8px;text-align:right">Amount</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <table style="width:100%;font-size:14px">
        <tr><td>Invoice date</td><td style="text-align:right">${esc(invoice.invoice_date)}</td></tr>
        <tr><td>Due date</td><td style="text-align:right">${esc(invoice.due_date || '-')}</td></tr>
        <tr><td>Tax</td><td style="text-align:right">${inr(invoice.tax_total)}</td></tr>
        <tr><td style="font-weight:bold;font-size:16px">Grand total</td><td style="text-align:right;font-weight:bold;font-size:16px">${inr(invoice.grand_total)}</td></tr>
        <tr><td style="color:#dc2626">Balance due</td><td style="text-align:right;color:#dc2626">${inr(invoice.balance_due)}</td></tr>
      </table>
      ${company.bank_details ? `<p style="margin-top:20px;font-size:13px;white-space:pre-line"><b>Bank details</b><br>${esc(company.bank_details)}</p>` : ''}
      <p style="margin-top:24px">Thank you,<br><b>${esc(company.company_name || '')}</b><br>${esc(company.company_phone || '')} ${esc(company.company_email || '')}</p>
    </div>
  </div></body></html>`;
}
