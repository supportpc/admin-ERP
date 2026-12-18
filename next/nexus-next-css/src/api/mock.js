/**
 * DEMO API – works fully in the browser (data saved in localStorage).
 * Mirrors every method of http.js so you can try the whole panel without
 * a database. Set NEXT_PUBLIC_USE_MOCK=true in .env.local to use it.
 */
import { MODULES } from '../config/modules.jsx';
import { calcInvoice } from '../utils/invoice.js';

const KEY = 'nexus_demo_db_v1';
const wait = (ms = 160) => new Promise((r) => setTimeout(r, ms));
const clone = (o) => JSON.parse(JSON.stringify(o));
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const nowTs = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
const fail = (m) => { throw new Error(m); };

let DB = null;
function db() {
  if (!DB) {
    try { DB = JSON.parse(localStorage.getItem(KEY)); } catch { DB = null; }
    if (!DB?.tables) { DB = seed(); persist(); }
  }
  return DB;
}
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { console.warn('Demo storage full', e); }
}
const T = (m) => (db().tables[m] ||= []);
const nextId = (rows) => rows.reduce((m, r) => Math.max(m, r.id), 0) + 1;

/* ---------------- seeded random helpers ---------------- */
let seedN = 20261218;
const rnd = () => { seedN = (seedN * 16807) % 2147483647; return (seedN - 1) / 2147483646; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const int = (a, b) => Math.floor(rnd() * (b - a + 1)) + a;
const day = (o) => { const d = new Date(); d.setDate(d.getDate() + o); return d.toISOString().slice(0, 10); };
const ts = (d) => `${d} ${String(int(9, 19)).padStart(2, '0')}:${String(int(0, 59)).padStart(2, '0')}:00`;
const pad = (n) => String(n).padStart(5, '0');
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

const FIRST = ['Aarav', 'Vivaan', 'Aditya', 'Ananya', 'Diya', 'Ishaan', 'Kavya', 'Rohan', 'Sneha', 'Priya', 'Rahul', 'Neha', 'Amit', 'Pooja', 'Sanket', 'Tanvi', 'Omkar', 'Shruti', 'Nikhil', 'Meera'];
const LAST = ['Sharma', 'Patil', 'Deshmukh', 'Kulkarni', 'Joshi', 'Mehta', 'Gupta', 'Iyer', 'Reddy', 'Nair', 'Kale', 'Pawar', 'Shinde', 'Verma', 'Singh'];
const COMPANIES = ['Infotech Solutions', 'Sai Traders', 'Shree Enterprises', 'Global Exports', 'Vertex Systems', 'Bluewave Pvt Ltd', 'Sunrise Industries', 'Apex Logistics', 'Metro Builders', 'Nova Retail', 'Prime Agro', 'Zenith Pharma', 'Orbit Media', 'Pinnacle Foods', 'Silverline Textiles'];
const CITIES = [['Pune', 'Maharashtra'], ['Mumbai', 'Maharashtra'], ['Nagpur', 'Maharashtra'], ['Bengaluru', 'Karnataka'], ['Ahmedabad', 'Gujarat'], ['Hyderabad', 'Telangana'], ['Chennai', 'Tamil Nadu'], ['Delhi', 'Delhi'], ['Indore', 'Madhya Pradesh'], ['Jaipur', 'Rajasthan']];
const person = () => `${pick(FIRST)} ${pick(LAST)}`;
const phone = () => `9${int(100000000, 999999999)}`;
const mailOf = (n, d = 'example.com') => `${n.toLowerCase().replace(/[^a-z]+/g, '.')}@${d}`;

/* ---------------- seed ---------------- */
function seed() {
  const tables = {};
  const add = (m, rows) => { tables[m] = rows.map((r, i) => ({ id: i + 1, created_at: r.created_at || ts(day(-int(0, 300))), updated_at: nowTs(), ...r })); return tables[m]; };
  const ids = (m) => tables[m].map((r) => r.id);

  add('roles', [['admin', 'Full access'], ['manager', 'Sales, inventory and HR'], ['accountant', 'Finance only'], ['editor', 'Website CMS']].map(([name, description]) => ({ name, description, permissions: '{"all":true}', status: 'active' })));
  add('users', [['Admin User', 'admin@example.com', 1], ['Sneha Kulkarni', 'sneha@example.com', 2], ['Rahul Mehta', 'rahul@example.com', 3], ['Priya Nair', 'priya@example.com', 4]].map(([name, email, role_id]) => ({ name, email, phone: phone(), role_id, status: 'active' })));
  add('taxes', [0, 5, 12, 18, 28].map((r) => ({ name: `GST ${r}%`, rate: r, type: 'GST', status: 'active' })));
  add('currencies', [['INR', 'Indian Rupee', '₹', 1, 1], ['USD', 'US Dollar', '$', 83.2, 0], ['EUR', 'Euro', '€', 90.1, 0]].map(([code, name, symbol, exchange_rate, is_default]) => ({ code, name, symbol, exchange_rate, is_default, status: 'active' })));
  add('units', [['Numbers', 'Nos'], ['Kilogram', 'Kg'], ['Box', 'Box'], ['Hours', 'Hrs'], ['Meter', 'Mtr']].map(([name, short_name]) => ({ name, short_name, status: 'active' })));
  add('payment_modes', ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Card'].map((name) => ({ name, description: '', status: 'active' })));
  add('accounts', [['1000', 'Cash in Hand', 'asset'], ['1010', 'Bank - HDFC Current', 'asset'], ['1200', 'Accounts Receivable', 'asset'], ['1500', 'Inventory', 'asset'], ['2000', 'Accounts Payable', 'liability'], ['2100', 'GST Payable', 'liability'], ['3000', 'Owner Capital', 'equity'], ['4000', 'Sales Revenue', 'income'], ['4100', 'Service Income', 'income'], ['5000', 'Cost of Goods Sold', 'expense'], ['5100', 'Salaries', 'expense'], ['5200', 'Rent', 'expense']].map(([code, name, type]) => ({ code, name, type, opening_balance: int(0, 500) * 1000, description: '', status: 'active' })));

  add('categories', ['Electronics', 'Furniture', 'Stationery', 'Hardware', 'Software Licenses', 'Packaging'].map((n) => ({ name: n, slug: slug(n), description: '', status: 'active' })));
  add('warehouses', [['WH-PUN', 'Pune Main Warehouse', 'Bhosari MIDC, Pune'], ['WH-MUM', 'Mumbai Depot', 'Bhiwandi, Thane'], ['WH-NGP', 'Nagpur Hub', 'Butibori, Nagpur']].map(([code, name, location]) => ({ code, name, location, manager: person(), phone: phone(), status: 'active' })));
  const P = [['Laptop 14" i5 16GB', 1, 52000, 18, '8471'], ['27" 4K Monitor', 1, 24500, 18, '8528'], ['Wireless Keyboard & Mouse', 1, 1899, 18, '8471'], ['Ergonomic Office Chair', 2, 8999, 18, '9401'], ['Standing Desk', 2, 21500, 18, '9403'], ['Conference Table 8-Seater', 2, 38000, 18, '9403'], ['A4 Paper Ream (500)', 3, 320, 12, '4802'], ['Gel Pen Box (10)', 3, 150, 12, '9608'], ['Spiral Notebook', 3, 85, 12, '4820'], ['Cordless Drill 18V', 4, 6499, 18, '8467'], ['Tool Kit 52pcs', 4, 2499, 18, '8205'], ['LED Panel 40W', 4, 1150, 12, '9405'], ['MS Office 365 Business (1yr)', 5, 7200, 18, '9973'], ['Antivirus Total Security', 5, 1499, 18, '9973'], ['ERP Implementation (hrs)', 5, 2500, 18, '9983'], ['Corrugated Box Large', 6, 45, 12, '4819'], ['Bubble Wrap Roll', 6, 650, 18, '3920'], ['Packing Tape (6 pcs)', 6, 240, 18, '3919']];
  add('products', P.map(([name, category_id, sale_price, tax_rate, hsn], i) => ({ sku: `SKU-${1001 + i}`, name, category_id, unit_id: name.includes('hrs') ? 4 : 1, hsn, description: `${name} – quality assured.`, purchase_price: Math.round(sale_price * 0.72), sale_price, tax_rate: String(tax_rate), stock_qty: int(0, 120), reorder_level: int(5, 20), image_url: '', status: 'active' })));
  add('suppliers', Array.from({ length: 10 }, (_, i) => { const [city, state] = pick(CITIES); const name = `${pick(COMPANIES)} Supplies ${i + 1}`; return { name, contact_person: person(), email: mailOf(name, 'supplier.in'), phone: phone(), gstin: `27ABCDE${int(1000, 9999)}F1Z${i}`, city, state, payment_terms: pick(['net_15', 'net_30', 'net_45']), address: `${int(1, 200)}, Industrial Area, ${city}`, status: 'active' }; }));
  add('stock_movements', Array.from({ length: 25 }, () => { const type = pick(['in', 'in', 'out', 'adjust']); return { product_id: int(1, P.length), warehouse_id: int(1, 3), type, qty: type === 'adjust' ? int(-3, 5) : int(1, 30), movement_date: day(-int(0, 120)), reference: `REF-${int(1000, 9999)}`, notes: '' }; }));
  add('purchase_orders', Array.from({ length: 12 }, (_, i) => ({ po_no: `PO-${pad(i + 1)}`, supplier_id: int(1, 10), warehouse_id: int(1, 3), order_date: day(-int(0, 150)), expected_date: day(int(1, 30)), total: int(10, 400) * 1000, status: pick(['draft', 'ordered', 'received', 'received']), notes: '' })));

  add('customers', Array.from({ length: 30 }, (_, i) => { const [city, state] = pick(CITIES); const name = person(); return { name, company: pick(COMPANIES), email: mailOf(name), phone: phone(), gstin: rnd() > 0.3 ? `${state === 'Maharashtra' ? 27 : 29}AAACX${int(1000, 9999)}K1Z${i % 9}` : '', type: rnd() > 0.2 ? 'business' : 'individual', billing_address: `${int(1, 300)}, ${pick(['MG Road', 'FC Road', 'Station Road', 'Ring Road'])}`, shipping_address: '', city, state, pincode: String(int(400001, 560099)), country: 'India', credit_limit: int(1, 20) * 50000, status: rnd() > 0.1 ? 'active' : 'inactive' }; }));
  add('leads', Array.from({ length: 35 }, () => { const name = person(); return { name, company: pick(COMPANIES), email: mailOf(name, 'lead.in'), phone: phone(), source: pick(['website', 'referral', 'social', 'cold_call', 'email', 'event']), status: pick(['new', 'new', 'contacted', 'qualified', 'proposal', 'converted', 'lost']), assigned_to: int(1, 4), value: int(5, 300) * 1000, follow_up_date: day(int(-10, 30)), notes: 'Interested in ERP + website package.' }; }));
  add('deals', Array.from({ length: 24 }, () => { const stage = pick(['prospect', 'qualification', 'proposal', 'negotiation', 'won', 'lost']); return { title: `${pick(['ERP Rollout', 'Website Revamp', 'Annual AMC', 'Hardware Supply', 'Cloud Migration', 'Mobile App'])} – ${pick(COMPANIES)}`, customer_id: int(1, 30), value: int(50, 1500) * 1000, stage, probability: { prospect: 10, qualification: 25, proposal: 50, negotiation: 75, won: 100, lost: 0 }[stage], close_date: day(int(-30, 90)), owner_id: int(1, 4), notes: '' }; }));
  add('tickets', Array.from({ length: 18 }, (_, i) => ({ ticket_no: `TCK-${pad(i + 1)}`, customer_id: int(1, 30), subject: pick(['Invoice not received', 'Login issue on portal', 'Wrong item delivered', 'Need GST correction', 'Request for demo', 'Payment reflected late']), priority: pick(['low', 'medium', 'high', 'urgent']), status: pick(['open', 'in_progress', 'resolved', 'closed']), assigned_to: int(1, 4), description: 'Customer reported this issue over phone.' })));

  add('departments', ['Sales', 'Accounts', 'Human Resources', 'Engineering', 'Operations', 'Marketing', 'Support'].map((n) => ({ name: n, code: n.slice(0, 3).toUpperCase(), head_id: null, description: `${n} department`, status: 'active' })));
  add('designations', [['Sales Executive', 1, 'junior'], ['Sales Manager', 1, 'manager'], ['Accountant', 2, 'mid'], ['HR Executive', 3, 'mid'], ['Software Engineer', 4, 'mid'], ['Senior Engineer', 4, 'senior'], ['Operations Head', 5, 'manager'], ['Marketing Executive', 6, 'junior'], ['Support Engineer', 7, 'junior']].map(([name, department_id, level]) => ({ name, department_id, level, status: 'active' })));
  add('employees', Array.from({ length: 24 }, (_, i) => { const f = pick(FIRST); const l = pick(LAST); const d = int(1, 9); return { emp_code: `EMP-${pad(i + 1)}`, first_name: f, last_name: l, email: `${f}.${l}${i}@nexus.example`.toLowerCase(), phone: phone(), gender: pick(['male', 'female']), dob: day(-int(8000, 15000)), department_id: Math.min(d, 7), designation_id: d, join_date: day(-int(30, 2000)), employment_type: pick(['full_time', 'full_time', 'contract', 'intern']), salary: int(25, 150) * 1000, city: pick(CITIES)[0], address: '', photo_url: '', status: rnd() > 0.1 ? 'active' : 'on_leave' }; }));
  const att = [];
  for (let e = 1; e <= 12; e++) for (let d = 1; d <= 6; d++) { const st = pick(['present', 'present', 'present', 'half_day', 'absent']); att.push({ employee_id: e, att_date: day(-d), check_in: st === 'absent' ? '' : `09:${String(int(0, 45)).padStart(2, '0')}`, check_out: st === 'absent' ? '' : st === 'half_day' ? '13:30' : `18:${String(int(0, 59)).padStart(2, '0')}`, work_hours: st === 'absent' ? null : st === 'half_day' ? 4.2 : 8.9, status: st, notes: '' }); }
  add('attendance', att);
  add('leaves', Array.from({ length: 14 }, () => { const f = int(-40, 30); const len = int(0, 4); return { employee_id: int(1, 24), leave_type: pick(['casual', 'sick', 'earned']), from_date: day(f), to_date: day(f + len), days: len + 1, reason: 'Personal work', status: pick(['pending', 'approved', 'approved', 'rejected']), approved_by: 1 }; }));
  const pay = [];
  for (let m = 1; m <= 3; m++) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - m); const month = d.toISOString().slice(0, 7); for (let e = 1; e <= 15; e++) { const basic = int(20, 90) * 1000; const hra = Math.round(basic * 0.4); const allowances = int(1, 8) * 1000; const deductions = Math.round(basic * 0.12); const tax = Math.round(basic * 0.05); pay.push({ employee_id: e, pay_month: month, basic, hra, allowances, deductions, tax, net_pay: basic + hra + allowances - deductions - tax, status: 'paid', paid_on: `${month}-28` }); } }
  add('payroll', pay);

  add('pages', [['Home', 'published'], ['About Us', 'published'], ['Services', 'published'], ['Privacy Policy', 'published'], ['Careers', 'draft']].map(([title, status]) => ({ title, slug: slug(title), content: `<h2>${title}</h2><p>Page content goes here.</p>`, meta_title: `${title} | Nexus`, meta_description: '', status })));
  add('posts', ['5 signs your business needs an ERP', 'GST invoicing made simple', 'How CRM improves sales follow-ups', 'Inventory tips for festive season', 'Choosing the right payroll setup', 'Our new mobile app is live'].map((t, i) => ({ title: t, slug: slug(t), excerpt: `${t} – a quick guide for business owners.`, content: `<p>${t}. Full article goes here.</p>`, category: pick(['blog', 'news', 'tutorial']), tags: 'erp,business', featured_image: '', author_id: 4, status: i < 4 ? 'published' : 'draft', published_at: day(-int(0, 90)) })));
  add('banners', [{ title: 'Run your business on one platform', subtitle: 'ERP · CRM · HRM · Inventory', image_url: '', button_text: 'Book a demo', link: '/contact', position: 'home_hero', sort_order: 1, status: 'active' }, { title: 'Festive offer – 20% off', subtitle: 'On annual plans', image_url: '', button_text: 'View plans', link: '/pricing', position: 'home_middle', sort_order: 2, status: 'active' }]);
  add('faqs', [['Can I use it on mobile?', 'Yes, the panel is fully responsive.'], ['Is GST invoicing supported?', 'Yes – CGST/SGST/IGST are calculated automatically.'], ['Can I send invoices by email?', 'Yes, connect Gmail with an App Password.']].map(([question, answer], i) => ({ question, answer, category: 'general', sort_order: i + 1, status: 'active' })));
  add('testimonials', [['Rohan Patil', 'Director', 'Sai Traders', 'Invoicing and stock are finally in one place.'], ['Meera Joshi', 'HR Head', 'Vertex Systems', 'Payroll takes us 10 minutes now.'], ['Amit Gupta', 'Owner', 'Nova Retail', 'Clean UI and fast. Works great on phone.']].map(([name, designation, company, message]) => ({ name, designation, company, message, rating: '5', photo_url: '', status: 'active' })));
  add('media', []);

  /* invoices + items + payments */
  const items = []; const payments = [];
  const invoices = Array.from({ length: 40 }, (_, i) => {
    const id = i + 1; const date = day(-int(0, 360)); const cust = tables.customers[int(0, 29)];
    const lines = Array.from({ length: int(1, 4) }, () => { const p = tables.products[int(0, P.length - 1)]; return { product_id: p.id, description: p.name, hsn: p.hsn, unit: 'Nos', qty: int(1, 10), rate: p.sale_price, discount_pct: pick([0, 0, 5, 10]), tax_rate: Number(p.tax_rate) }; });
    const c = calcInvoice(lines, { sameState: cust.state === 'Maharashtra', shipping: pick([0, 0, 250, 500]) });
    c.lines.forEach((l, k) => items.push({ id: items.length + 1, invoice_id: id, ...l, sort_order: k }));
    const status = pick(['paid', 'paid', 'paid', 'partial', 'sent', 'draft', 'overdue']);
    const paid = status === 'paid' ? c.grand_total : status === 'partial' ? Math.round(c.grand_total * 0.4) : 0;
    if (paid) payments.push({ id: payments.length + 1, payment_no: `PAY-${pad(payments.length + 1)}`, invoice_id: id, customer_id: cust.id, payment_date: date, amount: paid, mode: pick(['upi', 'bank_transfer', 'cheque', 'cash']), reference: `UTR${int(100000, 999999)}`, notes: '', status: 'received', created_at: ts(date) });
    const { lines: _l, ...totals } = c;
    return { id, invoice_no: `INV-${pad(id)}`, customer_id: cust.id, invoice_date: date, due_date: addDaysStr(date, 15), reference_no: '', place_of_supply: cust.state, currency: 'INR', billing_address: `${cust.company}\n${cust.billing_address}\n${cust.city}, ${cust.state} ${cust.pincode}`, shipping_address: '', ...totals, amount_paid: paid, balance_due: c.grand_total - paid, status, notes: 'Thank you for your business!', terms: '1. Payment due within 15 days.', created_at: ts(date), updated_at: nowTs() };
  });
  tables.invoices = invoices;
  tables.payments = payments;
  add('expenses', Array.from({ length: 45 }, (_, i) => ({ expense_no: `EXP-${pad(i + 1)}`, expense_date: day(-int(0, 360)), category: pick(['rent', 'salary', 'utilities', 'travel', 'office_supplies', 'marketing', 'software', 'maintenance']), vendor: pick(COMPANIES), amount: int(2, 120) * 500, tax_amount: 0, payment_mode: pick(['upi', 'bank_transfer', 'card', 'cash']), reference: '', notes: '', status: pick(['paid', 'paid', 'pending']) })));
  add('activity_logs', Array.from({ length: 20 }, () => { const m = pick(['invoices', 'customers', 'products', 'employees', 'leads', 'posts']); const a = pick(['create', 'update', 'delete']); const rid = int(1, 30); return { user_id: int(1, 4), action: a, module: m, record_id: rid, description: `${a === 'create' ? 'Created' : a === 'update' ? 'Updated' : 'Deleted'} ${m} #${rid}`, ip: '127.0.0.1', created_at: ts(day(-int(0, 10))) }; }).sort((a, b) => a.created_at.localeCompare(b.created_at)));

  const subjects = ['Quotation request for 20 laptops', 'Payment done for INV-00012', 'Meeting tomorrow at 11 AM', 'GST certificate attached', 'Re: Website changes', 'Your order has shipped', 'Leave application', 'Monthly sales report', 'Invitation: Product demo', 'Updated price list'];
  const emails = Array.from({ length: 36 }, (_, i) => {
    const n = person(); const folder = i < 20 ? 'inbox' : pick(['sent', 'sent', 'archive', 'spam', 'drafts']);
    const html = `<p>Hello,</p><p>${pick(['Please share the details at the earliest.', 'Kindly confirm receipt of this mail.', 'Let me know if you need anything else from our side.', 'Looking forward to your reply.'])}</p><p>Regards,<br>${n}</p>`;
    const d = ts(day(-Math.floor(i / 2)));
    return { id: i + 1, folder, from_name: folder === 'sent' || folder === 'drafts' ? 'Admin User' : n, from_email: folder === 'sent' || folder === 'drafts' ? 'admin@example.com' : mailOf(n, 'gmail.com'), to_emails: folder === 'sent' || folder === 'drafts' ? mailOf(n, 'gmail.com') : 'admin@example.com', cc: '', bcc: '', subject: pick(subjects), body_html: html, body_text: html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), is_read: i < 6 ? 0 : 1, is_starred: rnd() > 0.8 ? 1 : 0, has_attachments: rnd() > 0.8 ? 1 : 0, labels: '', sent_at: d, created_at: d, attachments: [] };
  });

  const settings = {
    company_name: 'Nexus Technologies Pvt. Ltd.', company_email: 'accounts@nexus.example', company_phone: '+91 20 4000 1234', company_website: 'www.nexus.example',
    company_gstin: '27AABCN1234F1Z5', company_pan: 'AABCN1234F', company_address: 'Office 501, Tech Park, Baner Road', company_city: 'Pune', company_state: 'Maharashtra', company_pincode: '411045',
    company_logo: '', invoice_prefix: 'INV-', payment_due_days: '15', currency: 'INR', invoice_notes: 'Thank you for your business!',
    invoice_terms: '1. Payment due within 15 days.\n2. Interest @18% p.a. on overdue amounts.\n3. Subject to Pune jurisdiction.',
    bank_details: 'Bank: HDFC Bank\nA/c Name: Nexus Technologies Pvt. Ltd.\nA/c No: 50200012345678\nIFSC: HDFC0001234\nBranch: Baner, Pune', signature_label: 'Authorised Signatory',
  };
  void ids;
  return { tables, invoice_items: items, emails, settings };
}
function addDaysStr(d, n) { const x = new Date(`${d}T00:00:00`); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); }

/* ---------------- labels / relations ---------------- */
function labelOf(mod, id) {
  if (id == null || id === '') return null;
  const r = T(mod).find((x) => String(x.id) === String(id));
  if (!r) return null;
  const cfg = MODULES[mod];
  return cfg?.label ? cfg.label(r) : r.name ?? r.title ?? `#${r.id}`;
}
function withLabels(mod, row) {
  const out = { ...row };
  (MODULES[mod]?.fields || []).forEach((f) => { if (f.type === 'ref') out[`${f.name}_label`] = labelOf(f.ref, row[f.name]); });
  return out;
}

/* ---------------- server-like computed fields & hooks ---------------- */
const hours = (a, b) => { if (!a || !b) return null; const [h1, m1] = a.split(':').map(Number); const [h2, m2] = b.split(':').map(Number); const h = (h2 * 60 + m2 - h1 * 60 - m1) / 60; return h > 0 ? r2(h) : 0; };
const COMPUTE = {
  payroll: (r) => ({ net_pay: r2(+r.basic + +(r.hra || 0) + +(r.allowances || 0) - +(r.deductions || 0) - +(r.tax || 0)) }),
  attendance: (r) => ({ work_hours: hours(r.check_in, r.check_out) }),
  leaves: (r) => ({ days: r.from_date && r.to_date ? Math.max(0, (new Date(r.to_date) - new Date(r.from_date)) / 86400000 + 1) : null }),
  pages: (r) => ({ slug: slug(r.slug || r.title) }),
  posts: (r) => ({ slug: slug(r.slug || r.title) }),
  categories: (r) => ({ slug: slug(r.slug || r.name) }),
};
function applyPayment(invoiceId, delta) {
  const inv = T('invoices').find((i) => String(i.id) === String(invoiceId));
  if (!inv || !Number(delta)) return;
  inv.amount_paid = Math.max(0, r2(+inv.amount_paid + +delta));
  inv.balance_due = Math.max(0, r2(inv.grand_total - inv.amount_paid));
  if (inv.status !== 'cancelled') inv.status = inv.amount_paid >= inv.grand_total ? 'paid' : inv.amount_paid > 0 ? 'partial' : ['paid', 'partial'].includes(inv.status) ? 'sent' : inv.status;
}
function stockDelta(row, sign = 1) {
  const p = T('products').find((x) => String(x.id) === String(row.product_id));
  if (!p) return;
  const q = Number(row.qty) || 0;
  const delta = row.type === 'out' ? -Math.abs(q) : row.type === 'in' ? Math.abs(q) : q;
  p.stock_qty = Number(p.stock_qty) + delta * sign;
}
const AFTER_CREATE = {
  payments: (r) => { if ((r.status || 'received') === 'received') applyPayment(r.invoice_id, r.amount); },
  stock_movements: (r) => stockDelta(r, 1),
};
const BEFORE_DELETE = {
  payments: (r) => { if (r.status === 'received') applyPayment(r.invoice_id, -r.amount); },
  stock_movements: (r) => stockDelta(r, -1),
  invoices: (r) => { db().invoice_items = db().invoice_items.filter((i) => i.invoice_id !== r.id); },
};
function log(action, module, record_id, description) {
  const rows = T('activity_logs');
  rows.push({ id: nextId(rows), user_id: 1, action, module, record_id, description, ip: '127.0.0.1', created_at: nowTs(), updated_at: nowTs() });
}
function checkRequired(mod, data) {
  (MODULES[mod]?.fields || []).forEach((f) => {
    if (f.required && f.type !== 'password' && (data[f.name] === '' || data[f.name] == null)) fail(`${f.label} is required`);
  });
}

/* ---------------- mock API ---------------- */
const mock = {
  isMock: true,

  async login(email, password) {
    await wait(400);
    const u = T('users').find((x) => x.email.toLowerCase() === String(email).toLowerCase());
    if (!u || String(password).length < 4) fail('Invalid email or password (demo: admin@example.com / Admin@123)');
    if (u.status !== 'active') fail('Your account is inactive');
    log('login', 'auth', u.id, `${u.name} logged in`); persist();
    return { token: 'demo-token', user: { id: u.id, name: u.name, email: u.email, phone: u.phone, role: labelOf('roles', u.role_id) || 'admin' } };
  },
  async me() { const u = T('users')[0]; return { ...u, role: 'admin' }; },
  async updateProfile(data) { const u = T('users')[0]; Object.assign(u, { name: data.name, phone: data.phone }); persist(); return { ...u, role: 'admin' }; },
  async changePassword() { await wait(); return { success: true }; },

  async list(mod, p = {}) {
    await wait();
    const cfg = MODULES[mod] || {};
    let rows = T(mod).map((r) => withLabels(mod, r));
    const s = String(p.search || '').trim().toLowerCase();
    if (s) {
      const keys = cfg.search || (cfg.fields || []).filter((f) => !f.type || ['text', 'email', 'tel'].includes(f.type)).map((f) => f.name);
      rows = rows.filter((r) => keys.some((k) => String(r[k] ?? '').toLowerCase().includes(s)));
    }
    const reserved = new Set(['page', 'limit', 'search', 'sort', 'order', 'from', 'to']);
    Object.entries(p).forEach(([k, v]) => {
      if (reserved.has(k) || v === '' || v == null) return;
      const vals = String(v).split(',');
      rows = rows.filter((r) => vals.includes(String(r[k])));
    });
    if (cfg.dateField && (p.from || p.to)) rows = rows.filter((r) => { const x = String(r[cfg.dateField] || '').slice(0, 10); return (!p.from || x >= p.from) && (!p.to || x <= p.to); });
    const key = p.sort || 'id'; const dir = p.order === 'asc' ? 1 : -1;
    rows.sort((a, b) => {
      const x = a[key]; const y = b[key];
      if (x === y) return b.id - a.id;
      if (x == null || x === '') return 1;
      if (y == null || y === '') return -1;
      const nx = Number(x); const ny = Number(y);
      if (!Number.isNaN(nx) && !Number.isNaN(ny)) return (nx - ny) * dir;
      return String(x).localeCompare(String(y)) * dir;
    });
    const limit = Number(p.limit) || 10; const page = Number(p.page) || 1;
    return clone({ rows: rows.slice((page - 1) * limit, page * limit), total: rows.length, page, limit });
  },
  async get(mod, id) { await wait(80); const r = T(mod).find((x) => String(x.id) === String(id)); if (!r) fail('Record not found'); return clone(withLabels(mod, r)); },
  async create(mod, data) {
    await wait();
    if (MODULES[mod]?.readOnly) fail('Read-only module');
    checkRequired(mod, data);
    if (mod === 'users' && (!data.password || data.password.length < 6)) fail('Password must be at least 6 characters');
    const rows = T(mod);
    const { password, ...clean } = data; void password;
    const row = { ...clean, id: nextId(rows), created_at: nowTs(), updated_at: nowTs() };
    Object.assign(row, COMPUTE[mod]?.(row) || {});
    const auto = MODULES[mod]?.autoNo;
    if (auto) { const f = MODULES[mod].fields[0].name; if (!row[f]) row[f] = `${auto}${pad(row.id)}`; }
    if (mod === 'payments' && row.invoice_id && !row.customer_id) row.customer_id = T('invoices').find((i) => String(i.id) === String(row.invoice_id))?.customer_id;
    rows.push(row);
    AFTER_CREATE[mod]?.(row);
    log('create', mod, row.id, `Created ${mod} #${row.id}`);
    persist();
    return clone(withLabels(mod, row));
  },
  async update(mod, id, data) {
    await wait();
    const r = T(mod).find((x) => String(x.id) === String(id));
    if (!r) fail('Record not found');
    checkRequired(mod, { ...r, ...data });
    const { password, ...clean } = data; void password;
    Object.assign(r, clean, { updated_at: nowTs() });
    Object.assign(r, COMPUTE[mod]?.(r) || {});
    log('update', mod, r.id, `Updated ${mod} #${r.id}`);
    persist();
    return clone(withLabels(mod, r));
  },
  async remove(mod, id) {
    await wait();
    const rows = T(mod); const i = rows.findIndex((x) => String(x.id) === String(id));
    if (i < 0) fail('Record not found');
    BEFORE_DELETE[mod]?.(rows[i]);
    rows.splice(i, 1);
    log('delete', mod, Number(id), `Deleted ${mod} #${id}`);
    persist();
    return { success: true };
  },
  async bulkDelete(mod, ids) { for (const id of ids) await mock.remove(mod, id); return { success: true, deleted: ids.length }; },
  async bulkStatus(mod, ids, status) {
    await wait();
    T(mod).forEach((r) => { if (ids.map(String).includes(String(r.id))) r.status = status; });
    log('update', mod, null, `Bulk status "${status}" on ${ids.length} records`);
    persist();
    return { success: true, updated: ids.length };
  },
  async options(mod) { await wait(60); return T(mod).map((r) => ({ id: r.id, label: labelOf(mod, r.id) })).sort((a, b) => String(a.label).localeCompare(String(b.label))); },

  /* ---------- invoices ---------- */
  async nextInvoiceNo() { return `${db().settings.invoice_prefix || 'INV-'}${pad(nextId(T('invoices')))}`; },
  async getInvoice(id) {
    await wait();
    const invoice = T('invoices').find((i) => String(i.id) === String(id));
    if (!invoice) fail('Invoice not found');
    return clone({ invoice, items: db().invoice_items.filter((i) => i.invoice_id === invoice.id).sort((a, b) => a.sort_order - b.sort_order), customer: T('customers').find((c) => c.id === Number(invoice.customer_id)) || null, company: db().settings });
  },
  async saveInvoice(b, id) {
    await wait(300);
    if (!b.customer_id) fail('Please select a customer');
    const st = db().settings;
    const sameState = !b.place_of_supply || !st.company_state || b.place_of_supply === st.company_state;
    const c = calcInvoice(b.items || [], { sameState, shipping: b.shipping_charge });
    if (!c.lines.length) fail('Add at least one item');
    const rows = T('invoices');
    let inv = id ? rows.find((i) => String(i.id) === String(id)) : null;
    const paid = inv ? Number(inv.amount_paid) : 0;
    const { lines, ...totals } = c;
    let status = ['draft', 'sent', 'cancelled'].includes(b.status) ? b.status : 'draft';
    if (status !== 'cancelled' && paid > 0) status = c.grand_total - paid <= 0 ? 'paid' : 'partial';
    const head = { invoice_no: b.invoice_no, customer_id: Number(b.customer_id), invoice_date: b.invoice_date, due_date: b.due_date, reference_no: b.reference_no || '', place_of_supply: b.place_of_supply, currency: b.currency || 'INR', billing_address: b.billing_address, shipping_address: b.shipping_address, ...totals, balance_due: Math.max(0, c.grand_total - paid), status, notes: b.notes, terms: b.terms, updated_at: nowTs() };
    if (inv) Object.assign(inv, head);
    else { inv = { id: nextId(rows), amount_paid: 0, created_at: nowTs(), ...head }; if (!inv.invoice_no) inv.invoice_no = `${st.invoice_prefix || 'INV-'}${pad(inv.id)}`; rows.push(inv); }
    db().invoice_items = db().invoice_items.filter((i) => i.invoice_id !== inv.id);
    lines.forEach((l, k) => db().invoice_items.push({ ...l, id: db().invoice_items.length + 1 + k, invoice_id: inv.id }));
    log(id ? 'update' : 'create', 'invoices', inv.id, `${id ? 'Updated' : 'Created'} invoice ${inv.invoice_no}`);
    persist();
    return { id: inv.id, ...(await mock.getInvoice(inv.id)) };
  },
  async recordPayment(id, data) {
    const inv = T('invoices').find((i) => String(i.id) === String(id));
    if (!inv) fail('Invoice not found');
    if (!(Number(data.amount) > 0)) fail('Enter a valid amount');
    await mock.create('payments', { invoice_id: inv.id, customer_id: inv.customer_id, payment_date: data.payment_date, amount: Number(data.amount), mode: data.mode, reference: data.reference, notes: data.notes, status: 'received' });
    return mock.getInvoice(id);
  },
  async emailInvoice(id, data) {
    const { invoice, customer, company } = await mock.getInvoice(id);
    const to = data.to || customer?.email;
    if (!to) fail('Customer has no email address');
    const em = db().emails;
    em.push({ id: em.reduce((m, e) => Math.max(m, e.id), 0) + 1, folder: 'sent', from_name: company.company_name, from_email: 'admin@example.com', to_emails: to, cc: '', bcc: '', subject: data.subject || `Invoice ${invoice.invoice_no}`, body_html: `<p>${(data.message || '').replace(/\n/g, '<br>')}</p><p><b>Invoice:</b> ${invoice.invoice_no}<br><b>Total:</b> ₹${invoice.grand_total}</p>`, body_text: data.message || '', is_read: 1, is_starred: 0, has_attachments: 0, sent_at: nowTs(), created_at: nowTs(), attachments: [] });
    const inv = T('invoices').find((i) => i.id === invoice.id);
    if (inv.status === 'draft') inv.status = 'sent';
    persist();
    return { success: true, smtp: false };
  },

  /* ---------- dashboard / BI ---------- */
  async dashboard() {
    await wait(250);
    const inv = T('invoices').filter((i) => i.status !== 'cancelled');
    const today = new Date().toISOString().slice(0, 10);
    T('invoices').forEach((i) => { if (i.due_date < today && i.balance_due > 0 && ['sent', 'partial'].includes(i.status)) i.status = 'overdue'; });
    const sum = (a, f) => a.reduce((s, x) => s + (Number(f(x)) || 0), 0);
    const months = [];
    for (let k = 11; k >= 0; k--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - k); months.push(d.toISOString().slice(0, 7)); }
    const ML = (key) => new Date(`${key}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
    const statusCount = {}; T('invoices').forEach((i) => { statusCount[i.status] = (statusCount[i.status] || 0) + 1; });
    const pipe = {}; T('deals').forEach((d) => { pipe[d.stage] ||= { stage: d.stage, value: 0, count: 0 }; pipe[d.stage].value += Number(d.value); pipe[d.stage].count++; });
    const top = {}; db().invoice_items.forEach((it) => { const n = labelOf('products', it.product_id)?.replace(/ \(SKU-\d+\)$/, '') || it.description; top[n] ||= { name: n, amount: 0, qty: 0 }; top[n].amount += it.amount; top[n].qty += it.qty; });
    const products = T('products');
    return clone({
      kpis: {
        revenue: sum(inv, (i) => i.amount_paid), invoiced: sum(inv, (i) => i.grand_total), outstanding: sum(inv, (i) => i.balance_due), invoices: inv.length,
        customers: T('customers').length, employees: T('employees').filter((e) => e.status === 'active').length, products: products.length,
        lowStock: products.filter((p) => Number(p.stock_qty) <= Number(p.reorder_level)).length, openTickets: T('tickets').filter((t) => ['open', 'in_progress'].includes(t.status)).length,
        newLeads: T('leads').filter((l) => l.status === 'new').length, expenses: sum(T('expenses'), (e) => e.amount), pipelineValue: sum(T('deals').filter((d) => !['won', 'lost'].includes(d.stage)), (d) => d.value),
      },
      monthly: months.map((k) => ({ key: k, month: ML(k), revenue: sum(inv.filter((i) => i.invoice_date.startsWith(k)), (i) => i.grand_total), expenses: sum(T('expenses').filter((e) => e.expense_date.startsWith(k)), (e) => e.amount) })),
      invoiceStatus: Object.entries(statusCount).map(([name, value]) => ({ name, value })),
      pipeline: Object.values(pipe),
      topProducts: Object.values(top).sort((a, b) => b.amount - a.amount).slice(0, 5),
      recentInvoices: [...T('invoices')].sort((a, b) => b.id - a.id).slice(0, 6).map((i) => ({ ...i, customer_name: labelOf('customers', i.customer_id) })),
      lowStock: products.filter((p) => Number(p.stock_qty) <= Number(p.reorder_level)).sort((a, b) => a.stock_qty - b.stock_qty).slice(0, 6),
      activity: [...T('activity_logs')].sort((a, b) => b.id - a.id).slice(0, 8).map((a) => ({ ...a, user_name: labelOf('users', a.user_id) })),
    });
  },
  async reports({ from, to } = {}) {
    await wait(250);
    const y = new Date().getFullYear();
    from ||= `${y}-01-01`; to ||= new Date().toISOString().slice(0, 10);
    const inR = (d) => d && d.slice(0, 10) >= from && d.slice(0, 10) <= to;
    const sum = (a, f) => a.reduce((s, x) => s + (Number(f(x)) || 0), 0);
    const group = (rows, keyFn, valFn) => { const m = {}; rows.forEach((r) => { const k = keyFn(r); m[k] = (m[k] || 0) + (Number(valFn(r)) || 0); }); return m; };
    const inv = T('invoices').filter((i) => i.status !== 'cancelled' && inR(i.invoice_date));
    const pay = T('payments').filter((p) => p.status === 'received' && inR(p.payment_date));
    const exp = T('expenses').filter((e) => inR(e.expense_date));
    const s = group(inv, (i) => i.invoice_date.slice(0, 7), (i) => i.grand_total);
    const c = group(pay, (p) => p.payment_date.slice(0, 7), (p) => p.amount);
    const e = group(exp, (x) => x.expense_date.slice(0, 7), (x) => x.amount);
    const keys = [...new Set([...Object.keys(s), ...Object.keys(c), ...Object.keys(e)])].sort();
    const toArr = (m) => Object.entries(m).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
    const stock = {}; T('products').forEach((p) => { const n = labelOf('categories', p.category_id) || 'Uncategorised'; stock[n] ||= { name: n, value: 0, qty: 0 }; stock[n].value += p.stock_qty * p.purchase_price; stock[n].qty += Number(p.stock_qty); });
    const sales = sum(inv, (i) => i.grand_total); const collected = sum(pay, (p) => p.amount); const expenses = sum(exp, (x) => x.amount);
    return clone({
      from, to,
      summary: { sales, invoices: inv.length, collected, expenses, profit: collected - expenses, avgInvoice: inv.length ? sales / inv.length : 0 },
      salesByMonth: keys.map((k) => ({ key: k, month: new Date(`${k}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }), sales: s[k] || 0, collected: c[k] || 0, expenses: e[k] || 0 })),
      expensesByCategory: toArr(group(exp, (x) => x.category, (x) => x.amount)),
      salesByCustomer: toArr(group(inv, (i) => labelOf('customers', i.customer_id), (i) => i.grand_total)).slice(0, 10),
      headcountByDept: toArr(group(T('employees').filter((x) => x.status === 'active'), (x) => labelOf('departments', x.department_id) || 'Unassigned', () => 1)),
      stockByCategory: Object.values(stock).sort((a, b) => b.value - a.value),
      leadsBySource: toArr(group(T('leads').filter((l) => inR(l.created_at)), (l) => l.source || 'other', () => 1)),
    });
  },

  /* ---------- settings / upload ---------- */
  async getSettings() { await wait(80); return clone(db().settings); },
  async saveSettings(data) { await wait(); Object.assign(db().settings, data); log('update', 'settings', null, 'Updated settings'); persist(); return clone(db().settings); },
  upload(file) {
    return new Promise((resolve, reject) => {
      if (file.size > 1.5 * 1024 * 1024) return reject(new Error('Demo mode: please use an image under 1.5 MB'));
      const r = new FileReader();
      r.onload = () => resolve({ url: r.result, file_name: file.name, mime: file.type, size: file.size });
      r.onerror = () => reject(new Error('Could not read file'));
      r.readAsDataURL(file);
    });
  },

  /* ---------- mail ---------- */
  async mailList({ folder = 'inbox', search = '', page = 1, limit = 25, unread } = {}) {
    await wait();
    let rows = db().emails.filter((m) => (folder === 'starred' ? m.is_starred && m.folder !== 'trash' : m.folder === folder));
    if (unread === '1') rows = rows.filter((m) => !m.is_read);
    const s = search.toLowerCase();
    if (s) rows = rows.filter((m) => [m.subject, m.from_email, m.from_name, m.to_emails, m.body_text].some((v) => String(v || '').toLowerCase().includes(s)));
    rows = rows.map((m) => ({ ...m, date: m.sent_at || m.created_at, snippet: String(m.body_text || '').slice(0, 160) })).sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.id - a.id);
    return clone({ rows: rows.slice((page - 1) * limit, page * limit), total: rows.length, page, limit });
  },
  async mailCounts() {
    const e = db().emails;
    return { inbox: e.filter((m) => m.folder === 'inbox' && !m.is_read).length, spam: e.filter((m) => m.folder === 'spam' && !m.is_read).length, drafts: e.filter((m) => m.folder === 'drafts').length, starred: e.filter((m) => m.is_starred && m.folder !== 'trash').length, smtp: false, imap: false };
  },
  async mailGet(id) { await wait(80); const m = db().emails.find((x) => String(x.id) === String(id)); if (!m) fail('Email not found'); m.is_read = 1; persist(); return clone(m); },
  async mailSend({ files = [], draft_id, ...d }) {
    await wait(400);
    if (!String(d.to || '').trim()) fail('Please add at least one recipient');
    const e = db().emails;
    const row = { folder: 'sent', from_name: 'Admin User', from_email: 'admin@example.com', to_emails: d.to, cc: d.cc || '', bcc: d.bcc || '', subject: d.subject || '(no subject)', body_html: d.html || '', body_text: String(d.html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), is_read: 1, is_starred: 0, has_attachments: files.length ? 1 : 0, sent_at: nowTs(), created_at: nowTs(), attachments: files.map((f, i) => ({ id: i + 1, filename: f.name, size: f.size, url: '#' })) };
    const draft = draft_id && e.find((x) => String(x.id) === String(draft_id));
    if (draft) Object.assign(draft, row); else e.push({ id: e.reduce((m, x) => Math.max(m, x.id), 0) + 1, ...row });
    persist();
    return { success: true, smtp: false };
  },
  async mailSaveDraft({ id, to, cc, bcc, subject, html }) {
    const e = db().emails;
    const row = { folder: 'drafts', from_name: 'Admin User', from_email: 'admin@example.com', to_emails: to || '', cc: cc || '', bcc: bcc || '', subject: subject || '', body_html: html || '', body_text: String(html || '').replace(/<[^>]+>/g, ' ').trim(), is_read: 1, is_starred: 0, has_attachments: 0, created_at: nowTs(), sent_at: null, attachments: [] };
    let draft = id && e.find((x) => String(x.id) === String(id));
    if (draft) Object.assign(draft, row); else { draft = { id: e.reduce((m, x) => Math.max(m, x.id), 0) + 1, ...row }; e.push(draft); }
    persist();
    return { id: draft.id };
  },
  async mailUpdate(id, patch) { const m = db().emails.find((x) => String(x.id) === String(id)); if (m) Object.assign(m, patch); persist(); return { success: true }; },
  async mailBulk(ids, action) {
    await wait();
    const set = new Set(ids.map(String));
    const map = { read: ['is_read', 1], unread: ['is_read', 0], star: ['is_starred', 1], unstar: ['is_starred', 0], archive: ['folder', 'archive'], spam: ['folder', 'spam'], inbox: ['folder', 'inbox'] };
    if (action === 'trash' || action === 'delete') {
      db().emails = db().emails.filter((m) => !(set.has(String(m.id)) && m.folder === 'trash'));
      db().emails.forEach((m) => { if (set.has(String(m.id))) m.folder = 'trash'; });
    } else if (map[action]) db().emails.forEach((m) => { if (set.has(String(m.id))) m[map[action][0]] = map[action][1]; });
    persist();
    return { success: true };
  },
  async mailDelete(id) { return mock.mailBulk([id], 'trash'); },
  async mailSync() { await wait(600); fail('Demo mode: Gmail sync works when NEXT_PUBLIC_USE_MOCK=false and MySQL is set up.'); },

  resetDemo() { localStorage.removeItem(KEY); DB = null; },
};

export default mock;
