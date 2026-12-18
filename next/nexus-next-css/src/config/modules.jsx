'use client';

/**
 * FRONTEND MODULE CONFIG
 * ----------------------------------------------------------------------
 * One entry per screen. ModulePage.jsx builds the table, filters,
 * add/edit form and view drawer from these field definitions.
 *
 * Field options
 *   name, label, type   text|email|tel|url|number|currency|percent|date|time|month|
 *                       select|ref|textarea|richtext|image|checkbox|password
 *   options             for select (array of strings or {value,label})
 *   ref                 for ref → module key to load dropdown options from
 *   required            show * and validate
 *   table               show as a table column
 *   filter              show in the Filters panel
 *   col: 'full'         form field takes full width
 *   readOnly            calculated on server (shown disabled)
 *   hideInForm          only shown in table / view
 *   render(row)         custom table cell
 *   default             default value for new records
 * Module options
 *   title, singular, fields, search (mock search keys), dateField,
 *   label(row) (dropdown label in demo mode), adminOnly, readOnly
 */
import { INDIAN_STATES } from '../utils/format.js';

const ACTIVE = ['active', 'inactive'];
const status = (options = ACTIVE, def = options[0]) => ({ name: 'status', label: 'Status', type: 'select', options, table: true, filter: true, default: def });
const PAY_MODES = ['cash', 'upi', 'bank_transfer', 'cheque', 'card'];

export const MODULES = {
  /* =============================== CRM =============================== */
  customers: {
    title: 'Customers', singular: 'Customer', subtitle: 'All your clients with GST & address details',
    search: ['name', 'company', 'email', 'phone', 'gstin', 'city'],
    label: (r) => r.name,
    fields: [
      { name: 'name', label: 'Contact Name', required: true, table: true },
      { name: 'company', label: 'Company', table: true },
      { name: 'email', label: 'Email', type: 'email', table: true },
      { name: 'phone', label: 'Phone', type: 'tel', table: true },
      { name: 'type', label: 'Type', type: 'select', options: ['business', 'individual'], filter: true, default: 'business' },
      { name: 'gstin', label: 'GSTIN', placeholder: '27ABCDE1234F1Z5' },
      { name: 'city', label: 'City', table: true },
      { name: 'state', label: 'State', type: 'select', options: INDIAN_STATES, filter: true },
      { name: 'pincode', label: 'Pincode' },
      { name: 'country', label: 'Country', default: 'India' },
      { name: 'credit_limit', label: 'Credit Limit', type: 'currency' },
      { name: 'billing_address', label: 'Billing Address', type: 'textarea' },
      { name: 'shipping_address', label: 'Shipping Address', type: 'textarea' },
      status(),
    ],
  },
  leads: {
    title: 'Leads', singular: 'Lead', subtitle: 'Track enquiries from first contact to conversion', dateField: 'follow_up_date',
    search: ['name', 'company', 'email', 'phone'],
    fields: [
      { name: 'name', label: 'Name', required: true, table: true },
      { name: 'company', label: 'Company', table: true },
      { name: 'email', label: 'Email', type: 'email' },
      { name: 'phone', label: 'Phone', type: 'tel', table: true },
      { name: 'source', label: 'Source', type: 'select', options: ['website', 'referral', 'social', 'cold_call', 'email', 'event', 'other'], table: true, filter: true },
      { name: 'value', label: 'Expected Value', type: 'currency', table: true },
      { name: 'assigned_to', label: 'Assigned To', type: 'ref', ref: 'users', table: true, filter: true },
      { name: 'follow_up_date', label: 'Follow-up Date', type: 'date', table: true },
      { name: 'notes', label: 'Notes', type: 'textarea' },
      status(['new', 'contacted', 'qualified', 'proposal', 'converted', 'lost'], 'new'),
    ],
  },
  deals: {
    title: 'Deals Pipeline', singular: 'Deal', subtitle: 'Sales opportunities by stage', dateField: 'close_date',
    search: ['title', 'customer_id_label'], label: (r) => r.title,
    fields: [
      { name: 'title', label: 'Deal Title', required: true, table: true },
      { name: 'customer_id', label: 'Customer', type: 'ref', ref: 'customers', table: true, filter: true },
      { name: 'value', label: 'Value', type: 'currency', required: true, table: true },
      { name: 'stage', label: 'Stage', type: 'select', options: ['prospect', 'qualification', 'proposal', 'negotiation', 'won', 'lost'], table: true, filter: true, default: 'prospect', badge: true },
      { name: 'probability', label: 'Probability', type: 'percent', table: true },
      { name: 'close_date', label: 'Expected Close', type: 'date', table: true },
      { name: 'owner_id', label: 'Owner', type: 'ref', ref: 'users', filter: true },
      { name: 'notes', label: 'Notes', type: 'textarea' },
    ],
  },
  tickets: {
    title: 'Support Tickets', singular: 'Ticket', subtitle: 'Customer issues and their resolution', dateField: 'created_at', autoNo: 'TCK-',
    search: ['ticket_no', 'subject', 'customer_id_label'], label: (r) => `${r.ticket_no} · ${r.subject}`,
    fields: [
      { name: 'ticket_no', label: 'Ticket #', table: true, readOnly: true, placeholder: 'Auto-generated' },
      { name: 'subject', label: 'Subject', required: true, table: true },
      { name: 'customer_id', label: 'Customer', type: 'ref', ref: 'customers', table: true, filter: true },
      { name: 'priority', label: 'Priority', type: 'select', options: ['low', 'medium', 'high', 'urgent'], table: true, filter: true, default: 'medium', badge: true },
      { name: 'assigned_to', label: 'Assigned To', type: 'ref', ref: 'users', table: true, filter: true },
      { name: 'description', label: 'Description', type: 'textarea' },
      status(['open', 'in_progress', 'resolved', 'closed'], 'open'),
    ],
  },

  /* ========================== FINANCE / ERP ========================== */
  invoices: { // list & form are custom pages; this entry gives labels / search in demo mode
    title: 'Invoices', singular: 'Invoice', custom: true, dateField: 'invoice_date',
    search: ['invoice_no', 'customer_id_label'], label: (r) => r.invoice_no,
    fields: [
      { name: 'invoice_no', label: 'Invoice #' }, { name: 'customer_id', label: 'Customer', type: 'ref', ref: 'customers' },
      { name: 'invoice_date', label: 'Date', type: 'date' }, { name: 'grand_total', label: 'Total', type: 'currency' }, { name: 'status', label: 'Status' },
    ],
  },
  payments: {
    title: 'Payments Received', singular: 'Payment', subtitle: 'Money received against invoices', dateField: 'payment_date', autoNo: 'PAY-',
    search: ['payment_no', 'reference', 'customer_id_label'], label: (r) => r.payment_no,
    fields: [
      { name: 'payment_no', label: 'Payment #', table: true, readOnly: true, placeholder: 'Auto-generated' },
      { name: 'invoice_id', label: 'Invoice', type: 'ref', ref: 'invoices', table: true },
      { name: 'customer_id', label: 'Customer', type: 'ref', ref: 'customers', table: true, filter: true, hint: 'Auto-filled from invoice if empty' },
      { name: 'payment_date', label: 'Date', type: 'date', required: true, table: true },
      { name: 'amount', label: 'Amount', type: 'currency', required: true, table: true },
      { name: 'mode', label: 'Mode', type: 'select', options: PAY_MODES, table: true, filter: true },
      { name: 'reference', label: 'Reference / UTR' },
      { name: 'notes', label: 'Notes', type: 'textarea' },
      status(['received', 'pending', 'failed', 'refunded'], 'received'),
    ],
  },
  expenses: {
    title: 'Expenses', singular: 'Expense', subtitle: 'Business spending by category', dateField: 'expense_date', autoNo: 'EXP-',
    search: ['expense_no', 'vendor', 'reference'],
    fields: [
      { name: 'expense_no', label: 'Expense #', table: true, readOnly: true, placeholder: 'Auto-generated' },
      { name: 'expense_date', label: 'Date', type: 'date', required: true, table: true },
      { name: 'category', label: 'Category', type: 'select', required: true, table: true, filter: true,
        options: ['rent', 'salary', 'utilities', 'travel', 'office_supplies', 'marketing', 'software', 'maintenance', 'other'] },
      { name: 'vendor', label: 'Vendor', table: true },
      { name: 'amount', label: 'Amount', type: 'currency', required: true, table: true },
      { name: 'tax_amount', label: 'Tax Amount', type: 'currency' },
      { name: 'payment_mode', label: 'Payment Mode', type: 'select', options: PAY_MODES, filter: true },
      { name: 'reference', label: 'Reference' },
      { name: 'notes', label: 'Notes', type: 'textarea' },
      status(['paid', 'pending', 'reimbursed'], 'paid'),
    ],
  },
  purchase_orders: {
    title: 'Purchase Orders', singular: 'Purchase Order', subtitle: 'Orders placed with suppliers', dateField: 'order_date', autoNo: 'PO-',
    search: ['po_no', 'supplier_id_label'], label: (r) => r.po_no,
    fields: [
      { name: 'po_no', label: 'PO #', table: true, readOnly: true, placeholder: 'Auto-generated' },
      { name: 'supplier_id', label: 'Supplier', type: 'ref', ref: 'suppliers', required: true, table: true, filter: true },
      { name: 'warehouse_id', label: 'Deliver To', type: 'ref', ref: 'warehouses', table: true, filter: true },
      { name: 'order_date', label: 'Order Date', type: 'date', required: true, table: true },
      { name: 'expected_date', label: 'Expected Date', type: 'date', table: true },
      { name: 'total', label: 'Total', type: 'currency', table: true },
      { name: 'notes', label: 'Notes', type: 'textarea' },
      status(['draft', 'ordered', 'received', 'cancelled'], 'draft'),
    ],
  },
  accounts: {
    title: 'Chart of Accounts', singular: 'Account', subtitle: 'Ledger heads for accounting',
    search: ['code', 'name'], label: (r) => `${r.code} - ${r.name}`,
    fields: [
      { name: 'code', label: 'Code', required: true, table: true },
      { name: 'name', label: 'Account Name', required: true, table: true },
      { name: 'type', label: 'Type', type: 'select', options: ['asset', 'liability', 'equity', 'income', 'expense'], required: true, table: true, filter: true, badge: true },
      { name: 'opening_balance', label: 'Opening Balance', type: 'currency', table: true },
      { name: 'description', label: 'Description', type: 'textarea' },
      status(),
    ],
  },

  /* =============================== HRM =============================== */
  employees: {
    title: 'Employees', singular: 'Employee', subtitle: 'Staff directory and employment details', dateField: 'join_date', autoNo: 'EMP-',
    search: ['emp_code', 'first_name', 'last_name', 'email', 'phone'], label: (r) => `${r.first_name} ${r.last_name}`,
    fields: [
      { name: 'emp_code', label: 'Emp Code', table: true, readOnly: true, placeholder: 'Auto-generated' },
      { name: 'photo_url', label: 'Photo', type: 'image' },
      { name: 'first_name', label: 'First Name', required: true, table: true,
        render: (r) => <span className="cell-user"><span className="avatar sm">{r.photo_url ? <img src={r.photo_url} alt="" /> : `${r.first_name?.[0] || ''}${r.last_name?.[0] || ''}`}</span>{r.first_name} {r.last_name}</span> },
      { name: 'last_name', label: 'Last Name', required: true },
      { name: 'email', label: 'Email', type: 'email', required: true, table: true },
      { name: 'phone', label: 'Phone', type: 'tel' },
      { name: 'gender', label: 'Gender', type: 'select', options: ['male', 'female', 'other'], filter: true },
      { name: 'dob', label: 'Date of Birth', type: 'date' },
      { name: 'department_id', label: 'Department', type: 'ref', ref: 'departments', table: true, filter: true },
      { name: 'designation_id', label: 'Designation', type: 'ref', ref: 'designations', table: true, filter: true },
      { name: 'join_date', label: 'Joining Date', type: 'date', required: true, table: true },
      { name: 'employment_type', label: 'Employment Type', type: 'select', options: ['full_time', 'part_time', 'contract', 'intern'], filter: true, default: 'full_time' },
      { name: 'salary', label: 'Monthly Salary', type: 'currency' },
      { name: 'city', label: 'City' },
      { name: 'address', label: 'Address', type: 'textarea' },
      status(['active', 'on_leave', 'resigned', 'terminated'], 'active'),
    ],
  },
  departments: {
    title: 'Departments', singular: 'Department', search: ['name', 'code'],
    fields: [
      { name: 'name', label: 'Name', required: true, table: true },
      { name: 'code', label: 'Code', table: true },
      { name: 'head_id', label: 'Department Head', type: 'ref', ref: 'employees', table: true },
      { name: 'description', label: 'Description', type: 'textarea' },
      status(),
    ],
  },
  designations: {
    title: 'Designations', singular: 'Designation', search: ['name'],
    fields: [
      { name: 'name', label: 'Name', required: true, table: true },
      { name: 'department_id', label: 'Department', type: 'ref', ref: 'departments', table: true, filter: true },
      { name: 'level', label: 'Level', type: 'select', options: ['junior', 'mid', 'senior', 'lead', 'manager', 'director'], table: true, filter: true },
      status(),
    ],
  },
  attendance: {
    title: 'Attendance', singular: 'Attendance', subtitle: 'Daily check-in / check-out', dateField: 'att_date',
    search: ['employee_id_label'], label: (r) => `${r.att_date}`,
    fields: [
      { name: 'employee_id', label: 'Employee', type: 'ref', ref: 'employees', required: true, table: true, filter: true },
      { name: 'att_date', label: 'Date', type: 'date', required: true, table: true },
      { name: 'check_in', label: 'Check In', type: 'time', table: true },
      { name: 'check_out', label: 'Check Out', type: 'time', table: true },
      { name: 'work_hours', label: 'Hours', type: 'number', table: true, readOnly: true, placeholder: 'Calculated' },
      { name: 'notes', label: 'Notes' },
      status(['present', 'absent', 'half_day', 'leave', 'holiday'], 'present'),
    ],
  },
  leaves: {
    title: 'Leave Requests', singular: 'Leave', subtitle: 'Approve or reject employee leaves', dateField: 'from_date',
    search: ['employee_id_label'], label: (r) => `${r.leave_type} ${r.from_date}`,
    fields: [
      { name: 'employee_id', label: 'Employee', type: 'ref', ref: 'employees', required: true, table: true, filter: true },
      { name: 'leave_type', label: 'Leave Type', type: 'select', options: ['casual', 'sick', 'earned', 'maternity', 'paternity', 'unpaid'], required: true, table: true, filter: true },
      { name: 'from_date', label: 'From', type: 'date', required: true, table: true },
      { name: 'to_date', label: 'To', type: 'date', required: true, table: true },
      { name: 'days', label: 'Days', type: 'number', table: true, readOnly: true, placeholder: 'Calculated' },
      { name: 'approved_by', label: 'Approved By', type: 'ref', ref: 'users' },
      { name: 'reason', label: 'Reason', type: 'textarea' },
      status(['pending', 'approved', 'rejected'], 'pending'),
    ],
  },
  payroll: {
    title: 'Payroll', singular: 'Payslip', subtitle: 'Monthly salary processing',
    search: ['pay_month', 'employee_id_label'], label: (r) => `${r.pay_month}`,
    fields: [
      { name: 'employee_id', label: 'Employee', type: 'ref', ref: 'employees', required: true, table: true, filter: true },
      { name: 'pay_month', label: 'Month', type: 'month', required: true, table: true },
      { name: 'basic', label: 'Basic', type: 'currency', required: true, table: true },
      { name: 'hra', label: 'HRA', type: 'currency' },
      { name: 'allowances', label: 'Allowances', type: 'currency' },
      { name: 'deductions', label: 'Deductions (PF etc.)', type: 'currency' },
      { name: 'tax', label: 'TDS / Tax', type: 'currency' },
      { name: 'net_pay', label: 'Net Pay', type: 'currency', table: true, readOnly: true, placeholder: 'Calculated' },
      { name: 'paid_on', label: 'Paid On', type: 'date', table: true },
      status(['draft', 'processed', 'paid'], 'draft'),
    ],
  },

  /* ======================= SUPPLY CHAIN / INVENTORY ======================= */
  products: {
    title: 'Products', singular: 'Product', subtitle: 'Items, pricing, GST and stock levels',
    search: ['sku', 'name', 'hsn'], label: (r) => `${r.name} (${r.sku})`,
    fields: [
      { name: 'image_url', label: 'Image', type: 'image' },
      { name: 'name', label: 'Product Name', required: true, table: true,
        render: (r) => <span className="cell-user"><span className="thumb-sm">{r.image_url ? <img src={r.image_url} alt="" loading="lazy" /> : r.name?.[0]}</span>{r.name}</span> },
      { name: 'sku', label: 'SKU', required: true, table: true },
      { name: 'category_id', label: 'Category', type: 'ref', ref: 'categories', table: true, filter: true },
      { name: 'unit_id', label: 'Unit', type: 'ref', ref: 'units', filter: true },
      { name: 'hsn', label: 'HSN / SAC' },
      { name: 'purchase_price', label: 'Purchase Price', type: 'currency' },
      { name: 'sale_price', label: 'Sale Price', type: 'currency', required: true, table: true },
      { name: 'tax_rate', label: 'GST %', type: 'select', options: ['0', '5', '12', '18', '28'], default: '18', table: true, filter: true, render: (r) => `${Number(r.tax_rate)}%` },
      { name: 'stock_qty', label: 'Stock', type: 'number', table: true,
        render: (r) => <span className={Number(r.stock_qty) <= Number(r.reorder_level) ? 'text-danger fw-600' : ''}>{Number(r.stock_qty)}{Number(r.stock_qty) <= Number(r.reorder_level) && ' · Low'}</span> },
      { name: 'reorder_level', label: 'Reorder Level', type: 'number' },
      { name: 'description', label: 'Description', type: 'textarea' },
      status(),
    ],
  },
  categories: {
    title: 'Categories', singular: 'Category', search: ['name', 'slug'],
    fields: [
      { name: 'name', label: 'Name', required: true, table: true },
      { name: 'slug', label: 'Slug', table: true, hint: 'Leave empty to auto-generate' },
      { name: 'description', label: 'Description', type: 'textarea' },
      status(),
    ],
  },
  warehouses: {
    title: 'Warehouses', singular: 'Warehouse', search: ['code', 'name', 'location', 'manager'],
    fields: [
      { name: 'code', label: 'Code', required: true, table: true },
      { name: 'name', label: 'Name', required: true, table: true },
      { name: 'location', label: 'Location', table: true },
      { name: 'manager', label: 'Manager', table: true },
      { name: 'phone', label: 'Phone', type: 'tel' },
      status(),
    ],
  },
  suppliers: {
    title: 'Suppliers', singular: 'Supplier', subtitle: 'Vendors you purchase from',
    search: ['name', 'contact_person', 'email', 'phone', 'gstin', 'city'],
    fields: [
      { name: 'name', label: 'Supplier Name', required: true, table: true },
      { name: 'contact_person', label: 'Contact Person', table: true },
      { name: 'email', label: 'Email', type: 'email', table: true },
      { name: 'phone', label: 'Phone', type: 'tel', table: true },
      { name: 'gstin', label: 'GSTIN' },
      { name: 'city', label: 'City', table: true },
      { name: 'state', label: 'State', type: 'select', options: INDIAN_STATES, filter: true },
      { name: 'payment_terms', label: 'Payment Terms', type: 'select', options: ['advance', 'net_15', 'net_30', 'net_45', 'net_60'], filter: true },
      { name: 'address', label: 'Address', type: 'textarea' },
      status(),
    ],
  },
  stock_movements: {
    title: 'Stock Movements', singular: 'Stock Entry', subtitle: 'Stock in / out / adjustments (updates product stock)', dateField: 'movement_date',
    search: ['reference', 'product_id_label'],
    fields: [
      { name: 'product_id', label: 'Product', type: 'ref', ref: 'products', required: true, table: true, filter: true },
      { name: 'warehouse_id', label: 'Warehouse', type: 'ref', ref: 'warehouses', table: true, filter: true },
      { name: 'type', label: 'Type', type: 'select', options: [{ value: 'in', label: 'Stock In' }, { value: 'out', label: 'Stock Out' }, { value: 'adjust', label: 'Adjustment' }], required: true, table: true, filter: true, default: 'in', badge: true },
      { name: 'qty', label: 'Quantity', type: 'number', required: true, table: true },
      { name: 'movement_date', label: 'Date', type: 'date', required: true, table: true },
      { name: 'reference', label: 'Reference', table: true },
      { name: 'notes', label: 'Notes' },
    ],
  },

  /* =============================== CMS =============================== */
  pages: {
    title: 'Pages', singular: 'Page', subtitle: 'Website pages with SEO fields', search: ['title', 'slug'], label: (r) => r.title,
    fields: [
      { name: 'title', label: 'Title', required: true, table: true },
      { name: 'slug', label: 'Slug', table: true, hint: 'Leave empty to auto-generate from title' },
      { name: 'meta_title', label: 'Meta Title' },
      { name: 'meta_description', label: 'Meta Description', type: 'textarea', rows: 2 },
      { name: 'content', label: 'Content', type: 'richtext' },
      status(['draft', 'published'], 'draft'),
    ],
  },
  posts: {
    title: 'Blog Posts', singular: 'Post', subtitle: 'Articles and news', dateField: 'published_at', search: ['title', 'slug', 'tags'], label: (r) => r.title,
    fields: [
      { name: 'featured_image', label: 'Featured Image', type: 'image' },
      { name: 'title', label: 'Title', required: true, table: true },
      { name: 'slug', label: 'Slug', hint: 'Leave empty to auto-generate' },
      { name: 'category', label: 'Category', type: 'select', options: ['blog', 'news', 'updates', 'tutorial', 'case_study'], table: true, filter: true },
      { name: 'tags', label: 'Tags', placeholder: 'comma, separated' },
      { name: 'author_id', label: 'Author', type: 'ref', ref: 'users', table: true, filter: true },
      { name: 'published_at', label: 'Publish Date', type: 'date', table: true },
      { name: 'excerpt', label: 'Excerpt', type: 'textarea', rows: 2 },
      { name: 'content', label: 'Content', type: 'richtext' },
      status(['draft', 'published', 'archived'], 'draft'),
    ],
  },
  banners: {
    title: 'Banners & Sliders', singular: 'Banner', search: ['title', 'subtitle'], label: (r) => r.title,
    fields: [
      { name: 'image_url', label: 'Banner Image', type: 'image', table: true },
      { name: 'title', label: 'Title', required: true, table: true },
      { name: 'subtitle', label: 'Subtitle' },
      { name: 'button_text', label: 'Button Text' },
      { name: 'link', label: 'Button Link', type: 'url' },
      { name: 'position', label: 'Position', type: 'select', options: ['home_hero', 'home_middle', 'sidebar', 'footer'], table: true, filter: true, default: 'home_hero' },
      { name: 'sort_order', label: 'Sort Order', type: 'number', table: true, default: 0 },
      status(),
    ],
  },
  faqs: {
    title: 'FAQs', singular: 'FAQ', search: ['question', 'answer', 'category'], label: (r) => r.question,
    fields: [
      { name: 'question', label: 'Question', required: true, table: true, col: 'full' },
      { name: 'answer', label: 'Answer', type: 'textarea', required: true },
      { name: 'category', label: 'Category', table: true },
      { name: 'sort_order', label: 'Sort Order', type: 'number', table: true, default: 0 },
      status(),
    ],
  },
  testimonials: {
    title: 'Testimonials', singular: 'Testimonial', search: ['name', 'company', 'message'],
    fields: [
      { name: 'photo_url', label: 'Photo', type: 'image' },
      { name: 'name', label: 'Name', required: true, table: true },
      { name: 'designation', label: 'Designation' },
      { name: 'company', label: 'Company', table: true },
      { name: 'rating', label: 'Rating', type: 'select', options: ['5', '4', '3', '2', '1'], default: '5', table: true, filter: true, render: (r) => <span className="stars">{'★'.repeat(Number(r.rating) || 0)}<span>{'★'.repeat(5 - (Number(r.rating) || 0))}</span></span> },
      { name: 'message', label: 'Message', type: 'textarea', required: true },
      status(),
    ],
  },
  media: {
    title: 'Media Library', singular: 'Media', subtitle: 'Images and files used on the website', search: ['file_name', 'alt'], label: (r) => r.file_name,
    fields: [
      { name: 'url', label: 'File', type: 'image', required: true, table: true },
      { name: 'file_name', label: 'File Name', table: true },
      { name: 'alt', label: 'Alt Text (SEO)', table: true },
      { name: 'mime', label: 'Type', table: true, hideInForm: true },
      { name: 'size', label: 'Size (bytes)', type: 'number', hideInForm: true },
    ],
  },

  /* ============================== MASTERS ============================== */
  taxes: {
    title: 'Tax Rates', singular: 'Tax', search: ['name'],
    fields: [
      { name: 'name', label: 'Name', required: true, table: true },
      { name: 'rate', label: 'Rate', type: 'percent', required: true, table: true },
      { name: 'type', label: 'Type', type: 'select', options: ['GST', 'IGST', 'CESS', 'TDS', 'VAT'], table: true, filter: true, default: 'GST' },
      status(),
    ],
  },
  currencies: {
    title: 'Currencies', singular: 'Currency', search: ['code', 'name'], label: (r) => `${r.code} - ${r.name}`,
    fields: [
      { name: 'code', label: 'Code', required: true, table: true, placeholder: 'INR' },
      { name: 'name', label: 'Name', required: true, table: true },
      { name: 'symbol', label: 'Symbol', required: true, table: true },
      { name: 'exchange_rate', label: 'Exchange Rate (to INR)', type: 'number', table: true, default: 1 },
      { name: 'is_default', label: 'Default Currency', type: 'checkbox', table: true },
      status(),
    ],
  },
  units: {
    title: 'Units', singular: 'Unit', search: ['name', 'short_name'], label: (r) => `${r.name} (${r.short_name})`,
    fields: [
      { name: 'name', label: 'Name', required: true, table: true },
      { name: 'short_name', label: 'Short Name', required: true, table: true },
      status(),
    ],
  },
  payment_modes: {
    title: 'Payment Modes', singular: 'Payment Mode', search: ['name'],
    fields: [
      { name: 'name', label: 'Name', required: true, table: true },
      { name: 'description', label: 'Description', table: true },
      status(),
    ],
  },

  /* =========================== ADMINISTRATION =========================== */
  users: {
    title: 'Users', singular: 'User', subtitle: 'People who can log in to this panel', adminOnly: true,
    search: ['name', 'email', 'phone'],
    fields: [
      { name: 'name', label: 'Full Name', required: true, table: true },
      { name: 'email', label: 'Email', type: 'email', required: true, table: true },
      { name: 'phone', label: 'Phone', type: 'tel', table: true },
      { name: 'role_id', label: 'Role', type: 'ref', ref: 'roles', required: true, table: true, filter: true },
      { name: 'password', label: 'Password', type: 'password', required: true, hint: 'Minimum 6 characters', noView: true },
      status(),
    ],
  },
  roles: {
    title: 'Roles & Permissions', singular: 'Role', adminOnly: true, search: ['name', 'description'],
    fields: [
      { name: 'name', label: 'Role Name', required: true, table: true },
      { name: 'description', label: 'Description', table: true },
      { name: 'permissions', label: 'Permissions (JSON)', type: 'textarea', placeholder: '{"invoices":["view","create"]}' },
      status(),
    ],
  },
  activity_logs: {
    title: 'Activity Logs', singular: 'Log', subtitle: 'Audit trail of every change', readOnly: true, dateField: 'created_at',
    search: ['description', 'module', 'action'], label: (r) => r.description,
    fields: [
      { name: 'created_at', label: 'When', type: 'datetime', table: true },
      { name: 'user_id', label: 'User', type: 'ref', ref: 'users', table: true, filter: true },
      { name: 'action', label: 'Action', type: 'select', options: ['create', 'update', 'delete', 'login', 'payment', 'email'], table: true, filter: true, badge: true },
      { name: 'module', label: 'Module', table: true },
      { name: 'description', label: 'Description', table: true },
      { name: 'ip', label: 'IP Address' },
    ],
  },
};

