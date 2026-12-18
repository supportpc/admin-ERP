/**
 * BI endpoints
 * GET /api/dashboard           KPIs + charts for the home dashboard
 * GET /api/reports?from&to     Business-intelligence reports for a date range
 */
import { Router } from 'express';
import { query } from '../db.js';
import { ah } from '../utils/http.js';

export const dashboardRouter = Router();
export const reportsRouter = Router();

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthLabel = (key) => { const [y, m] = key.split('-'); return `${MONTHS[+m - 1]} ${y.slice(2)}`; };
const lastMonths = (n) => {
  const out = []; const d = new Date(); d.setDate(1);
  for (let i = n - 1; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`); }
  return out;
};
const toMap = (rows, key = 'k', val = 'v') => Object.fromEntries(rows.map((r) => [r[key], Number(r[val]) || 0]));

dashboardRouter.get('/', ah(async (_req, res) => {
  // Auto-mark overdue invoices
  await query("UPDATE invoices SET status = 'overdue' WHERE due_date < CURDATE() AND balance_due > 0 AND status IN ('sent','partial')");

  const [[inv], [cust], [emp], [prod], [tick], [lead], [exp], [pipe]] = await Promise.all([
    query("SELECT COALESCE(SUM(grand_total),0) invoiced, COALESCE(SUM(amount_paid),0) revenue, COALESCE(SUM(balance_due),0) outstanding, COUNT(*) invoices FROM invoices WHERE status <> 'cancelled'"),
    query('SELECT COUNT(*) c FROM customers'),
    query("SELECT COUNT(*) c FROM employees WHERE status = 'active'"),
    query('SELECT COUNT(*) products, COALESCE(SUM(stock_qty <= reorder_level),0) lowStock FROM products'),
    query("SELECT COUNT(*) c FROM tickets WHERE status IN ('open','in_progress')"),
    query("SELECT COUNT(*) c FROM leads WHERE status = 'new'"),
    query('SELECT COALESCE(SUM(amount),0) s FROM expenses'),
    query("SELECT COALESCE(SUM(value),0) s FROM deals WHERE stage NOT IN ('won','lost')"),
  ]);

  const months = lastMonths(12);
  const since = `${months[0]}-01`;
  const [revRows, expRows, statusRows, pipeline, topProducts, recentInvoices, lowStock, activity] = await Promise.all([
    query("SELECT DATE_FORMAT(invoice_date,'%Y-%m') k, SUM(grand_total) v FROM invoices WHERE status <> 'cancelled' AND invoice_date >= ? GROUP BY k", [since]),
    query("SELECT DATE_FORMAT(expense_date,'%Y-%m') k, SUM(amount) v FROM expenses WHERE expense_date >= ? GROUP BY k", [since]),
    query('SELECT status AS name, COUNT(*) AS value FROM invoices GROUP BY status'),
    query("SELECT stage, COALESCE(SUM(value),0) value, COUNT(*) count FROM deals GROUP BY stage"),
    query(`SELECT COALESCE(p.name, ii.description) AS name, SUM(ii.amount) AS amount, SUM(ii.qty) AS qty
           FROM invoice_items ii JOIN invoices i ON i.id = ii.invoice_id AND i.status <> 'cancelled'
           LEFT JOIN products p ON p.id = ii.product_id GROUP BY COALESCE(p.name, ii.description) ORDER BY amount DESC LIMIT 5`),
    query(`SELECT i.id, i.invoice_no, c.name AS customer_name, i.grand_total, i.balance_due, i.status, i.invoice_date
           FROM invoices i LEFT JOIN customers c ON c.id = i.customer_id ORDER BY i.id DESC LIMIT 6`),
    query('SELECT id, name, sku, stock_qty, reorder_level FROM products WHERE stock_qty <= reorder_level ORDER BY stock_qty ASC LIMIT 6'),
    query(`SELECT a.id, a.action, a.module, a.description, a.created_at, u.name AS user_name
           FROM activity_logs a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT 8`),
  ]);
  const rev = toMap(revRows); const ex = toMap(expRows);

  res.json({
    kpis: {
      revenue: inv.revenue, invoiced: inv.invoiced, outstanding: inv.outstanding, invoices: inv.invoices,
      customers: cust.c, employees: emp.c, products: prod.products, lowStock: Number(prod.lowStock),
      openTickets: tick.c, newLeads: lead.c, expenses: exp.s, pipelineValue: pipe.s,
    },
    monthly: months.map((k) => ({ key: k, month: monthLabel(k), revenue: rev[k] || 0, expenses: ex[k] || 0 })),
    invoiceStatus: statusRows,
    pipeline,
    topProducts,
    recentInvoices,
    lowStock,
    activity,
  });
}));

reportsRouter.get('/', ah(async (req, res) => {
  const year = new Date().getFullYear();
  const from = /^\d{4}-\d{2}-\d{2}$/.test(req.query.from) ? req.query.from : `${year}-01-01`;
  const to = /^\d{4}-\d{2}-\d{2}$/.test(req.query.to) ? req.query.to : new Date().toISOString().slice(0, 10);
  const R = [from, to];

  const [sales, collected, expenses, byCat, byCust, headcount, stock, leads, [sum], [exSum], [colSum]] = await Promise.all([
    query("SELECT DATE_FORMAT(invoice_date,'%Y-%m') k, SUM(grand_total) v FROM invoices WHERE status <> 'cancelled' AND invoice_date BETWEEN ? AND ? GROUP BY k", R),
    query("SELECT DATE_FORMAT(payment_date,'%Y-%m') k, SUM(amount) v FROM payments WHERE status = 'received' AND payment_date BETWEEN ? AND ? GROUP BY k", R),
    query("SELECT DATE_FORMAT(expense_date,'%Y-%m') k, SUM(amount) v FROM expenses WHERE expense_date BETWEEN ? AND ? GROUP BY k", R),
    query('SELECT category AS name, SUM(amount) AS value FROM expenses WHERE expense_date BETWEEN ? AND ? GROUP BY category ORDER BY value DESC', R),
    query(`SELECT c.name, SUM(i.grand_total) AS value FROM invoices i JOIN customers c ON c.id = i.customer_id
           WHERE i.status <> 'cancelled' AND i.invoice_date BETWEEN ? AND ? GROUP BY c.id, c.name ORDER BY value DESC LIMIT 10`, R),
    query(`SELECT COALESCE(d.name,'Unassigned') AS name, COUNT(*) AS value FROM employees e
           LEFT JOIN departments d ON d.id = e.department_id WHERE e.status = 'active' GROUP BY COALESCE(d.name,'Unassigned') ORDER BY value DESC`),
    query(`SELECT COALESCE(c.name,'Uncategorised') AS name, SUM(p.stock_qty * p.purchase_price) AS value, SUM(p.stock_qty) AS qty
           FROM products p LEFT JOIN categories c ON c.id = p.category_id GROUP BY COALESCE(c.name,'Uncategorised') ORDER BY value DESC`),
    query("SELECT COALESCE(source,'other') AS name, COUNT(*) AS value FROM leads WHERE DATE(created_at) BETWEEN ? AND ? GROUP BY COALESCE(source,'other') ORDER BY value DESC", R),
    query("SELECT COALESCE(SUM(grand_total),0) sales, COUNT(*) invoices FROM invoices WHERE status <> 'cancelled' AND invoice_date BETWEEN ? AND ?", R),
    query('SELECT COALESCE(SUM(amount),0) s FROM expenses WHERE expense_date BETWEEN ? AND ?', R),
    query("SELECT COALESCE(SUM(amount),0) s FROM payments WHERE status = 'received' AND payment_date BETWEEN ? AND ?", R),
  ]);

  const s = toMap(sales), c = toMap(collected), e = toMap(expenses);
  const keys = [...new Set([...Object.keys(s), ...Object.keys(c), ...Object.keys(e)])].sort();
  res.json({
    from, to,
    summary: {
      sales: sum.sales, invoices: sum.invoices, collected: colSum.s, expenses: exSum.s,
      profit: Number(colSum.s) - Number(exSum.s), avgInvoice: sum.invoices ? Number(sum.sales) / sum.invoices : 0,
    },
    salesByMonth: keys.map((k) => ({ key: k, month: monthLabel(k), sales: s[k] || 0, collected: c[k] || 0, expenses: e[k] || 0 })),
    expensesByCategory: byCat,
    salesByCustomer: byCust,
    headcountByDept: headcount,
    stockByCategory: stock,
    leadsBySource: leads,
  });
}));
