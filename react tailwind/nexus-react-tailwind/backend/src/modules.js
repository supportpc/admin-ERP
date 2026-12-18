/**
 * ======================================================================
 *  MODULE REGISTRY  (ERP · CRM · HRM · SCM · CMS · Masters · Admin)
 * ======================================================================
 * Every generic CRUD screen is described here ONCE. routes/crud.js reads
 * this file, so adding a new master = add a table in schema.sql + one
 * entry here + one entry in frontend/src/config/modules.js.
 *
 * Only tables / columns listed here are ever placed into SQL, so user
 * input can never inject table or column names (SQL-injection safe).
 *
 *  table        MySQL table
 *  fields       writable columns (also allowed for sorting)
 *  required     columns that must have a value
 *  search       columns used by ?search=
 *  searchRel    relation columns whose LABEL is also searched (e.g. customer name)
 *  filters      columns allowed as filters  (?status=active  or  ?status=a,b)
 *  dateField    column used by ?from=YYYY-MM-DD&to=YYYY-MM-DD
 *  relations    { column: 'table' } → each row gets "<column>_label"
 *  labelSql     SQL shown when another module lists this record in a dropdown
 *  autoNo       { field, prefix } → auto document number e.g. PAY-00012
 *  compute      (row) => values calculated by the server (never trusted from client)
 *  beforeSave   async (data, body, mode) => void   mode = 'create' | 'update'
 *  afterCreate  async (id, data) => void
 *  beforeDelete async (row) => void
 *  hidden       columns never sent to the browser
 *  adminOnly    only role "admin"
 *  readOnly     list / view only
 *  noWrite      create/update handled by a dedicated router (list + delete still here)
 */
import bcrypt from 'bcryptjs';
import { query } from './db.js';
import { httpError, slugify } from './utils/http.js';
import { applyInvoicePayment } from './utils/invoiceCalc.js';

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const hoursBetween = (a, b) => {
  if (!a || !b) return null;
  const [h1, m1] = String(a).split(':').map(Number);
  const [h2, m2] = String(b).split(':').map(Number);
  const h = (h2 * 60 + m2 - (h1 * 60 + m1)) / 60;
  return h > 0 ? r2(h) : 0;
};
const daysBetween = (a, b) => {
  if (!a || !b) return null;
  const d = (new Date(b) - new Date(a)) / 86400000 + 1;
  return d > 0 ? d : 0;
};
const empLabel = "CONCAT({a}.first_name,' ',{a}.last_name)";

export const MODULES = {
  /* =============================== CRM =============================== */
  customers: {
    table: 'customers',
    fields: ['name', 'company', 'email', 'phone', 'gstin', 'type', 'billing_address', 'shipping_address',
      'city', 'state', 'pincode', 'country', 'credit_limit', 'status'],
    required: ['name'],
    search: ['name', 'company', 'email', 'phone', 'gstin', 'city'],
    filters: ['status', 'type', 'state', 'city'],
  },
  leads: {
    table: 'leads',
    fields: ['name', 'company', 'email', 'phone', 'source', 'status', 'assigned_to', 'value', 'follow_up_date', 'notes'],
    required: ['name'],
    search: ['name', 'company', 'email', 'phone'],
    filters: ['status', 'source', 'assigned_to'],
    dateField: 'follow_up_date',
    relations: { assigned_to: 'users' },
  },
  deals: {
    table: 'deals',
    labelSql: '{a}.title',
    fields: ['title', 'customer_id', 'value', 'stage', 'probability', 'close_date', 'owner_id', 'notes'],
    required: ['title'],
    search: ['title'],
    searchRel: ['customer_id'],
    filters: ['stage', 'owner_id', 'customer_id'],
    dateField: 'close_date',
    relations: { customer_id: 'customers', owner_id: 'users' },
  },
  tickets: {
    table: 'tickets',
    labelSql: "CONCAT({a}.ticket_no,' · ',{a}.subject)",
    autoNo: { field: 'ticket_no', prefix: 'TCK-' },
    fields: ['ticket_no', 'customer_id', 'subject', 'priority', 'status', 'assigned_to', 'description'],
    required: ['subject'],
    search: ['ticket_no', 'subject'],
    searchRel: ['customer_id'],
    filters: ['status', 'priority', 'assigned_to', 'customer_id'],
    dateField: 'created_at',
    relations: { customer_id: 'customers', assigned_to: 'users' },
  },

  /* ========================== FINANCE / ERP ========================== */
  invoices: {
    table: 'invoices',
    labelSql: '{a}.invoice_no',
    noWrite: true, // create/update via routes/invoices.js (line items + tax calc)
    fields: ['invoice_no', 'customer_id', 'invoice_date', 'due_date', 'grand_total', 'amount_paid', 'balance_due', 'status'],
    search: ['invoice_no', 'reference_no'],
    searchRel: ['customer_id'],
    filters: ['status', 'customer_id'],
    dateField: 'invoice_date',
    relations: { customer_id: 'customers' },
  },
  payments: {
    table: 'payments',
    labelSql: '{a}.payment_no',
    autoNo: { field: 'payment_no', prefix: 'PAY-' },
    fields: ['payment_no', 'invoice_id', 'customer_id', 'payment_date', 'amount', 'mode', 'reference', 'notes', 'status'],
    required: ['payment_date', 'amount'],
    search: ['payment_no', 'reference'],
    searchRel: ['customer_id'],
    filters: ['status', 'mode', 'customer_id', 'invoice_id'],
    dateField: 'payment_date',
    relations: { invoice_id: 'invoices', customer_id: 'customers' },
    async beforeSave(data) {
      if (data.invoice_id && !data.customer_id) {
        const [inv] = await query('SELECT customer_id FROM invoices WHERE id=?', [data.invoice_id]);
        if (inv) data.customer_id = inv.customer_id;
      }
    },
    // Keeps invoice.amount_paid / balance_due / status in sync.
    async afterCreate(_id, data) {
      if ((data.status || 'received') === 'received') await applyInvoicePayment(data.invoice_id, data.amount);
    },
    async beforeDelete(row) {
      if (row.status === 'received') await applyInvoicePayment(row.invoice_id, -row.amount);
    },
  },
  expenses: {
    table: 'expenses',
    labelSql: '{a}.expense_no',
    autoNo: { field: 'expense_no', prefix: 'EXP-' },
    fields: ['expense_no', 'expense_date', 'category', 'vendor', 'amount', 'tax_amount', 'payment_mode', 'reference', 'notes', 'status'],
    required: ['expense_date', 'category', 'amount'],
    search: ['expense_no', 'vendor', 'reference'],
    filters: ['category', 'status', 'payment_mode'],
    dateField: 'expense_date',
  },
  purchase_orders: {
    table: 'purchase_orders',
    labelSql: '{a}.po_no',
    autoNo: { field: 'po_no', prefix: 'PO-' },
    fields: ['po_no', 'supplier_id', 'warehouse_id', 'order_date', 'expected_date', 'total', 'status', 'notes'],
    required: ['supplier_id', 'order_date'],
    search: ['po_no'],
    searchRel: ['supplier_id'],
    filters: ['status', 'supplier_id', 'warehouse_id'],
    dateField: 'order_date',
    relations: { supplier_id: 'suppliers', warehouse_id: 'warehouses' },
  },
  accounts: {
    table: 'accounts',
    labelSql: "CONCAT({a}.code,' - ',{a}.name)",
    fields: ['code', 'name', 'type', 'opening_balance', 'description', 'status'],
    required: ['code', 'name', 'type'],
    search: ['code', 'name'],
    filters: ['type', 'status'],
  },

  /* =============================== HRM =============================== */
  departments: {
    table: 'departments',
    fields: ['name', 'code', 'head_id', 'description', 'status'],
    required: ['name'],
    search: ['name', 'code'],
    filters: ['status'],
    relations: { head_id: 'employees' },
  },
  designations: {
    table: 'designations',
    fields: ['name', 'department_id', 'level', 'status'],
    required: ['name'],
    search: ['name'],
    filters: ['department_id', 'level', 'status'],
    relations: { department_id: 'departments' },
  },
  employees: {
    table: 'employees',
    labelSql: empLabel,
    autoNo: { field: 'emp_code', prefix: 'EMP-' },
    fields: ['emp_code', 'first_name', 'last_name', 'email', 'phone', 'gender', 'dob', 'department_id', 'designation_id',
      'join_date', 'employment_type', 'salary', 'city', 'address', 'photo_url', 'status'],
    required: ['first_name', 'last_name', 'email', 'join_date'],
    search: ['emp_code', 'first_name', 'last_name', 'email', 'phone'],
    filters: ['department_id', 'designation_id', 'employment_type', 'status', 'gender'],
    dateField: 'join_date',
    relations: { department_id: 'departments', designation_id: 'designations' },
  },
  attendance: {
    table: 'attendance',
    labelSql: "CONCAT({a}.att_date,' · ',{a}.status)",
    fields: ['employee_id', 'att_date', 'check_in', 'check_out', 'work_hours', 'status', 'notes'],
    required: ['employee_id', 'att_date'],
    searchRel: ['employee_id'],
    filters: ['status', 'employee_id'],
    dateField: 'att_date',
    relations: { employee_id: 'employees' },
    compute: (r) => ({ work_hours: hoursBetween(r.check_in, r.check_out) }),
  },
  leaves: {
    table: 'leaves',
    labelSql: "CONCAT({a}.leave_type,' · ',{a}.from_date,' to ',{a}.to_date)",
    fields: ['employee_id', 'leave_type', 'from_date', 'to_date', 'days', 'reason', 'status', 'approved_by'],
    required: ['employee_id', 'leave_type', 'from_date', 'to_date'],
    searchRel: ['employee_id'],
    filters: ['status', 'leave_type', 'employee_id'],
    dateField: 'from_date',
    relations: { employee_id: 'employees', approved_by: 'users' },
    compute: (r) => ({ days: daysBetween(r.from_date, r.to_date) }),
  },
  payroll: {
    table: 'payroll',
    labelSql: "CONCAT({a}.pay_month,' · #',{a}.id)",
    fields: ['employee_id', 'pay_month', 'basic', 'hra', 'allowances', 'deductions', 'tax', 'net_pay', 'status', 'paid_on'],
    required: ['employee_id', 'pay_month', 'basic'],
    search: ['pay_month'],
    searchRel: ['employee_id'],
    filters: ['status', 'pay_month', 'employee_id'],
    relations: { employee_id: 'employees' },
    compute: (r) => ({ net_pay: r2(+r.basic + +(r.hra || 0) + +(r.allowances || 0) - +(r.deductions || 0) - +(r.tax || 0)) }),
  },

  /* ======================= SUPPLY CHAIN / INVENTORY ======================= */
  categories: {
    table: 'categories',
    fields: ['name', 'slug', 'description', 'status'],
    required: ['name'],
    search: ['name', 'slug'],
    filters: ['status'],
    compute: (r) => ({ slug: r.slug ? slugify(r.slug) : slugify(r.name) }),
  },
  units: {
    table: 'units',
    labelSql: "CONCAT({a}.name,' (',{a}.short_name,')')",
    fields: ['name', 'short_name', 'status'],
    required: ['name', 'short_name'],
    search: ['name', 'short_name'],
    filters: ['status'],
  },
  products: {
    table: 'products',
    labelSql: "CONCAT({a}.name,' (',{a}.sku,')')",
    fields: ['sku', 'name', 'category_id', 'unit_id', 'hsn', 'description', 'purchase_price', 'sale_price', 'tax_rate',
      'stock_qty', 'reorder_level', 'image_url', 'status'],
    required: ['sku', 'name', 'sale_price'],
    search: ['sku', 'name', 'hsn'],
    filters: ['category_id', 'unit_id', 'status', 'tax_rate'],
    relations: { category_id: 'categories', unit_id: 'units' },
  },
  warehouses: {
    table: 'warehouses',
    fields: ['code', 'name', 'location', 'manager', 'phone', 'status'],
    required: ['code', 'name'],
    search: ['code', 'name', 'location', 'manager'],
    filters: ['status'],
  },
  suppliers: {
    table: 'suppliers',
    fields: ['name', 'contact_person', 'email', 'phone', 'gstin', 'city', 'state', 'payment_terms', 'address', 'status'],
    required: ['name'],
    search: ['name', 'contact_person', 'email', 'phone', 'gstin', 'city'],
    filters: ['status', 'state', 'payment_terms'],
  },
  stock_movements: {
    table: 'stock_movements',
    labelSql: "CONCAT(UPPER({a}.type),' ',{a}.qty,' · ',{a}.movement_date)",
    fields: ['product_id', 'warehouse_id', 'type', 'qty', 'movement_date', 'reference', 'notes'],
    required: ['product_id', 'type', 'qty', 'movement_date'],
    search: ['reference'],
    searchRel: ['product_id'],
    filters: ['type', 'product_id', 'warehouse_id'],
    dateField: 'movement_date',
    relations: { product_id: 'products', warehouse_id: 'warehouses' },
    // Stock in → +qty, out → −qty, adjust → +qty (use a negative qty to reduce)
    async afterCreate(_id, d) {
      const delta = d.type === 'out' ? -Math.abs(d.qty) : d.type === 'in' ? Math.abs(d.qty) : Number(d.qty);
      await query('UPDATE products SET stock_qty = stock_qty + ? WHERE id = ?', [delta, d.product_id]);
    },
    async beforeDelete(row) {
      const delta = row.type === 'out' ? Math.abs(row.qty) : row.type === 'in' ? -Math.abs(row.qty) : -Number(row.qty);
      await query('UPDATE products SET stock_qty = stock_qty + ? WHERE id = ?', [delta, row.product_id]);
    },
  },

  /* =============================== CMS =============================== */
  pages: {
    table: 'pages',
    labelSql: '{a}.title',
    fields: ['title', 'slug', 'content', 'meta_title', 'meta_description', 'status'],
    required: ['title'],
    search: ['title', 'slug'],
    filters: ['status'],
    compute: (r) => ({ slug: r.slug ? slugify(r.slug) : slugify(r.title) }),
  },
  posts: {
    table: 'posts',
    labelSql: '{a}.title',
    fields: ['title', 'slug', 'excerpt', 'content', 'category', 'tags', 'featured_image', 'author_id', 'status', 'published_at'],
    required: ['title'],
    search: ['title', 'slug', 'tags'],
    filters: ['status', 'category', 'author_id'],
    dateField: 'published_at',
    relations: { author_id: 'users' },
    compute: (r) => ({ slug: r.slug ? slugify(r.slug) : slugify(r.title) }),
  },
  banners: {
    table: 'banners',
    labelSql: '{a}.title',
    fields: ['title', 'subtitle', 'image_url', 'button_text', 'link', 'position', 'sort_order', 'status'],
    required: ['title'],
    search: ['title', 'subtitle'],
    filters: ['position', 'status'],
  },
  faqs: {
    table: 'faqs',
    labelSql: '{a}.question',
    fields: ['question', 'answer', 'category', 'sort_order', 'status'],
    required: ['question', 'answer'],
    search: ['question', 'answer', 'category'],
    filters: ['status', 'category'],
  },
  testimonials: {
    table: 'testimonials',
    fields: ['name', 'designation', 'company', 'rating', 'photo_url', 'message', 'status'],
    required: ['name', 'message'],
    search: ['name', 'company', 'message'],
    filters: ['status', 'rating'],
  },
  media: {
    table: 'media',
    labelSql: '{a}.file_name',
    fields: ['url', 'file_name', 'alt', 'mime', 'size'],
    required: ['url'],
    search: ['file_name', 'alt'],
    filters: ['mime'],
  },

  /* ============================== MASTERS ============================== */
  taxes: {
    table: 'taxes',
    fields: ['name', 'rate', 'type', 'status'],
    required: ['name', 'rate'],
    search: ['name'],
    filters: ['type', 'status'],
  },
  currencies: {
    table: 'currencies',
    labelSql: "CONCAT({a}.code,' - ',{a}.name)",
    fields: ['code', 'name', 'symbol', 'exchange_rate', 'is_default', 'status'],
    required: ['code', 'name', 'symbol'],
    search: ['code', 'name'],
    filters: ['status'],
    async afterCreate(id, d) {
      if (Number(d.is_default)) await query('UPDATE currencies SET is_default = 0 WHERE id <> ?', [id]);
    },
  },
  payment_modes: {
    table: 'payment_modes',
    fields: ['name', 'description', 'status'],
    required: ['name'],
    search: ['name'],
    filters: ['status'],
  },

  /* =========================== ADMINISTRATION =========================== */
  users: {
    table: 'users',
    adminOnly: true,
    hidden: ['password_hash'],
    fields: ['name', 'email', 'phone', 'role_id', 'avatar_url', 'status'],
    required: ['name', 'email'],
    search: ['name', 'email', 'phone'],
    filters: ['role_id', 'status'],
    relations: { role_id: 'roles' },
    async beforeSave(data, body, mode) {
      if (body.password) {
        if (String(body.password).length < 6) throw httpError(400, 'Password must be at least 6 characters');
        data.password_hash = await bcrypt.hash(String(body.password), 10);
      } else if (mode === 'create') {
        throw httpError(400, 'Password is required');
      }
    },
  },
  roles: {
    table: 'roles',
    adminOnly: true,
    fields: ['name', 'description', 'permissions', 'status'],
    required: ['name'],
    search: ['name', 'description'],
    filters: ['status'],
  },
  activity_logs: {
    table: 'activity_logs',
    labelSql: '{a}.description',
    readOnly: true,
    fields: ['user_id', 'action', 'module', 'record_id', 'description', 'ip'],
    search: ['description', 'module', 'action'],
    filters: ['action', 'module', 'user_id'],
    dateField: 'created_at',
    relations: { user_id: 'users' },
  },
};

/** SQL expression used as the "label" of a record of `table` (alias placeholder {a}). */
export function labelSqlFor(table) {
  const m = Object.values(MODULES).find((x) => x.table === table);
  return m?.labelSql || '{a}.name';
}
