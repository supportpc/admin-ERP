/**
 * Seeds an admin user, company settings, masters and realistic demo data.
 *   npm run db:seed
 * Login: admin@example.com / Admin@123   (change it after first login!)
 * Safe to re-run: it stops if users already exist (use --force to add demo data again).
 */
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';

dotenv.config({ path: '.env.local' });
dotenv.config();
const { pool, query } = await import('../src/server/db.js');
const { calcInvoice } = await import('../src/server/invoiceCalc.js');

const force = process.argv.includes('--force');
const [{ c: userCount }] = await query('SELECT COUNT(*) c FROM users');
if (userCount > 0 && !force) {
  console.log('ℹ Users already exist – skipping seed. Run "node scripts/seed.js --force" to add demo data anyway.');
  await pool.end();
  process.exit(0);
}

/* ---------- tiny helpers ---------- */
let s = 42;
const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const int = (a, b) => Math.floor(rnd() * (b - a + 1)) + a;
const day = (offset) => { const d = new Date(); d.setDate(d.getDate() + offset); return d.toISOString().slice(0, 10); };
const insert = async (table, rows) => {
  const ids = [];
  for (const r of rows) ids.push((await query(`INSERT INTO \`${table}\` SET ?`, [r])).insertId);
  return ids;
};
const pad = (n) => String(n).padStart(5, '0');

const FIRST = ['Aarav', 'Vivaan', 'Aditya', 'Ananya', 'Diya', 'Ishaan', 'Kavya', 'Rohan', 'Sneha', 'Priya', 'Rahul', 'Neha', 'Amit', 'Pooja', 'Sanket', 'Tanvi', 'Omkar', 'Shruti', 'Nikhil', 'Meera'];
const LAST = ['Sharma', 'Patil', 'Deshmukh', 'Kulkarni', 'Joshi', 'Mehta', 'Gupta', 'Iyer', 'Reddy', 'Nair', 'Kale', 'Pawar', 'Shinde', 'Verma', 'Singh'];
const COMPANIES = ['Infotech Solutions', 'Sai Traders', 'Shree Enterprises', 'Global Exports', 'Vertex Systems', 'Bluewave Pvt Ltd', 'Sunrise Industries', 'Apex Logistics', 'Metro Builders', 'Nova Retail', 'Prime Agro', 'Zenith Pharma', 'Orbit Media', 'Pinnacle Foods', 'Silverline Textiles'];
const CITIES = [['Pune', 'Maharashtra'], ['Mumbai', 'Maharashtra'], ['Nagpur', 'Maharashtra'], ['Bengaluru', 'Karnataka'], ['Ahmedabad', 'Gujarat'], ['Hyderabad', 'Telangana'], ['Chennai', 'Tamil Nadu'], ['Delhi', 'Delhi'], ['Indore', 'Madhya Pradesh'], ['Jaipur', 'Rajasthan']];
const person = () => `${pick(FIRST)} ${pick(LAST)}`;
const phone = () => `9${int(100000000, 999999999)}`;
const mailOf = (n, d = 'example.com') => `${n.toLowerCase().replace(/[^a-z]+/g, '.')}@${d}`;

console.log('Seeding…');

/* ---------- admin ---------- */
const roleIds = await insert('roles', [
  { name: 'admin', description: 'Full access to everything', permissions: '{"all":true}' },
  { name: 'manager', description: 'Manage sales, inventory and HR', permissions: '{"crm":true,"scm":true,"hrm":true}' },
  { name: 'accountant', description: 'Invoices, payments, expenses', permissions: '{"finance":true}' },
  { name: 'editor', description: 'Website CMS content', permissions: '{"cms":true}' },
]);
const hash = await bcrypt.hash('Admin@123', 10);
const userIds = await insert('users', [
  { name: 'Admin User', email: 'admin@example.com', phone: '9876543210', password_hash: hash, role_id: roleIds[0] },
  { name: 'Sneha Kulkarni', email: 'sneha@example.com', phone: phone(), password_hash: hash, role_id: roleIds[1] },
  { name: 'Rahul Mehta', email: 'rahul@example.com', phone: phone(), password_hash: hash, role_id: roleIds[2] },
  { name: 'Priya Nair', email: 'priya@example.com', phone: phone(), password_hash: hash, role_id: roleIds[3] },
]);

const settings = {
  company_name: 'Nexus Technologies Pvt. Ltd.', company_email: 'accounts@nexus.example', company_phone: '+91 20 4000 1234',
  company_website: 'www.nexus.example', company_gstin: '27AABCN1234F1Z5', company_pan: 'AABCN1234F',
  company_address: 'Office 501, Tech Park, Baner Road', company_city: 'Pune', company_state: 'Maharashtra', company_pincode: '411045',
  company_logo: '', invoice_prefix: 'INV-', payment_due_days: '15', currency: 'INR',
  invoice_notes: 'Thank you for your business!',
  invoice_terms: '1. Payment due within 15 days.\n2. Interest @18% p.a. on overdue amounts.\n3. Subject to Pune jurisdiction.',
  bank_details: 'Bank: HDFC Bank\nA/c Name: Nexus Technologies Pvt. Ltd.\nA/c No: 50200012345678\nIFSC: HDFC0001234\nBranch: Baner, Pune',
  signature_label: 'Authorised Signatory',
};
for (const [k, v] of Object.entries(settings)) await query('REPLACE INTO settings (`key`,`value`) VALUES (?,?)', [k, v]);

/* ---------- masters ---------- */
await insert('taxes', [0, 5, 12, 18, 28].map((r) => ({ name: `GST ${r}%`, rate: r, type: 'GST' })));
await insert('currencies', [
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', exchange_rate: 1, is_default: 1 },
  { code: 'USD', name: 'US Dollar', symbol: '$', exchange_rate: 83.2 },
  { code: 'EUR', name: 'Euro', symbol: '€', exchange_rate: 90.1 },
]);
const unitIds = await insert('units', [['Numbers', 'Nos'], ['Kilogram', 'Kg'], ['Box', 'Box'], ['Hours', 'Hrs'], ['Meter', 'Mtr']].map(([name, short_name]) => ({ name, short_name })));
await insert('payment_modes', ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Card'].map((name) => ({ name })));
await insert('accounts', [
  ['1000', 'Cash in Hand', 'asset'], ['1010', 'Bank - HDFC Current', 'asset'], ['1200', 'Accounts Receivable', 'asset'],
  ['1500', 'Inventory', 'asset'], ['2000', 'Accounts Payable', 'liability'], ['2100', 'GST Payable', 'liability'],
  ['3000', 'Owner Capital', 'equity'], ['4000', 'Sales Revenue', 'income'], ['4100', 'Service Income', 'income'],
  ['5000', 'Cost of Goods Sold', 'expense'], ['5100', 'Salaries', 'expense'], ['5200', 'Rent', 'expense'],
].map(([code, name, type]) => ({ code, name, type, opening_balance: int(0, 500) * 1000 })));

/* ---------- SCM ---------- */
const catNames = ['Electronics', 'Furniture', 'Stationery', 'Hardware', 'Software Licenses', 'Packaging'];
const catIds = await insert('categories', catNames.map((n) => ({ name: n, slug: n.toLowerCase().replace(/\s+/g, '-') })));
const whIds = await insert('warehouses', [['WH-PUN', 'Pune Main Warehouse', 'Bhosari MIDC, Pune'], ['WH-MUM', 'Mumbai Depot', 'Bhiwandi, Thane'], ['WH-NGP', 'Nagpur Hub', 'Butibori, Nagpur']]
  .map(([code, name, location]) => ({ code, name, location, manager: person(), phone: phone() })));
const PRODUCTS = [
  ['Laptop 14" i5 16GB', 0, 52000, 18, '8471'], ['27" 4K Monitor', 0, 24500, 18, '8528'], ['Wireless Keyboard & Mouse', 0, 1899, 18, '8471'],
  ['Ergonomic Office Chair', 1, 8999, 18, '9401'], ['Standing Desk', 1, 21500, 18, '9403'], ['Conference Table 8-Seater', 1, 38000, 18, '9403'],
  ['A4 Paper Ream (500)', 2, 320, 12, '4802'], ['Gel Pen Box (10)', 2, 150, 12, '9608'], ['Spiral Notebook', 2, 85, 12, '4820'],
  ['Cordless Drill 18V', 3, 6499, 18, '8467'], ['Tool Kit 52pcs', 3, 2499, 18, '8205'], ['LED Panel 40W', 3, 1150, 12, '9405'],
  ['MS Office 365 Business (1yr)', 4, 7200, 18, '9973'], ['Antivirus Total Security', 4, 1499, 18, '9973'], ['ERP Implementation (hrs)', 4, 2500, 18, '9983'],
  ['Corrugated Box Large', 5, 45, 12, '4819'], ['Bubble Wrap Roll', 5, 650, 18, '3920'], ['Packing Tape (6 pcs)', 5, 240, 18, '3919'],
];
const prodRows = PRODUCTS.map(([name, c, price, tax, hsn], i) => ({
  sku: `SKU-${1001 + i}`, name, category_id: catIds[c], unit_id: unitIds[name.includes('hrs') ? 3 : 0], hsn,
  purchase_price: Math.round(price * 0.72), sale_price: price, tax_rate: tax,
  stock_qty: int(0, 120), reorder_level: int(5, 20), description: `${name} – quality assured.`,
}));
const prodIds = await insert('products', prodRows);
const supIds = await insert('suppliers', Array.from({ length: 10 }, (_, i) => {
  const [city, state] = pick(CITIES); const name = `${pick(COMPANIES)} Supplies`;
  return { name: `${name} ${i + 1}`, contact_person: person(), email: mailOf(name, 'supplier.in'), phone: phone(), gstin: `27ABCDE${int(1000, 9999)}F1Z${i}`, city, state, payment_terms: pick(['net_15', 'net_30', 'net_45']), address: `${int(1, 200)}, Industrial Area, ${city}` };
}));
for (let i = 0; i < 25; i++) {
  const type = pick(['in', 'in', 'out', 'adjust']);
  await query('INSERT INTO stock_movements SET ?', [{ product_id: pick(prodIds), warehouse_id: pick(whIds), type, qty: type === 'adjust' ? int(-3, 5) : int(1, 30), movement_date: day(-int(0, 120)), reference: `REF-${int(1000, 9999)}` }]);
}
for (let i = 0; i < 12; i++) {
  const id = (await query('INSERT INTO purchase_orders SET ?', [{ supplier_id: pick(supIds), warehouse_id: pick(whIds), order_date: day(-int(0, 150)), expected_date: day(int(1, 30)), total: int(10, 400) * 1000, status: pick(['draft', 'ordered', 'received', 'received']) }])).insertId;
  await query('UPDATE purchase_orders SET po_no=? WHERE id=?', [`PO-${pad(id)}`, id]);
}

/* ---------- CRM ---------- */
const custIds = [];
for (let i = 0; i < 30; i++) {
  const [city, state] = pick(CITIES); const name = person(); const company = `${pick(COMPANIES)}`;
  custIds.push((await query('INSERT INTO customers SET ?', [{
    name, company, email: mailOf(name), phone: phone(), gstin: rnd() > 0.3 ? `${state === 'Maharashtra' ? 27 : 29}AAACX${int(1000, 9999)}K1Z${i % 9}` : null,
    type: rnd() > 0.2 ? 'business' : 'individual', billing_address: `${int(1, 300)}, ${pick(['MG Road', 'FC Road', 'Station Road', 'Ring Road'])}`, shipping_address: null,
    city, state, pincode: String(int(400001, 560099)), country: 'India', credit_limit: int(1, 20) * 50000, status: rnd() > 0.1 ? 'active' : 'inactive',
  }])).insertId);
}
for (let i = 0; i < 35; i++) {
  const name = person();
  await query('INSERT INTO leads SET ?', [{ name, company: pick(COMPANIES), email: mailOf(name, 'lead.in'), phone: phone(), source: pick(['website', 'referral', 'social', 'cold_call', 'email', 'event']), status: pick(['new', 'new', 'contacted', 'qualified', 'proposal', 'converted', 'lost']), assigned_to: pick(userIds), value: int(5, 300) * 1000, follow_up_date: day(int(-10, 30)), notes: 'Interested in ERP + website package.' }]);
}
for (let i = 0; i < 24; i++) {
  const stage = pick(['prospect', 'qualification', 'proposal', 'negotiation', 'won', 'lost']);
  await query('INSERT INTO deals SET ?', [{ title: `${pick(['ERP Rollout', 'Website Revamp', 'Annual AMC', 'Hardware Supply', 'Cloud Migration', 'Mobile App'])} – ${pick(COMPANIES)}`, customer_id: pick(custIds), value: int(50, 1500) * 1000, stage, probability: { prospect: 10, qualification: 25, proposal: 50, negotiation: 75, won: 100, lost: 0 }[stage], close_date: day(int(-30, 90)), owner_id: pick(userIds) }]);
}
for (let i = 0; i < 18; i++) {
  const id = (await query('INSERT INTO tickets SET ?', [{ customer_id: pick(custIds), subject: pick(['Invoice not received', 'Login issue on portal', 'Wrong item delivered', 'Need GST correction', 'Request for demo', 'Payment reflected late']), priority: pick(['low', 'medium', 'high', 'urgent']), status: pick(['open', 'in_progress', 'resolved', 'closed']), assigned_to: pick(userIds), description: 'Customer reported this issue over phone.' }])).insertId;
  await query('UPDATE tickets SET ticket_no=? WHERE id=?', [`TCK-${pad(id)}`, id]);
}

/* ---------- HRM ---------- */
const deptIds = await insert('departments', ['Sales', 'Accounts', 'Human Resources', 'Engineering', 'Operations', 'Marketing', 'Support'].map((n) => ({ name: n, code: n.slice(0, 3).toUpperCase(), description: `${n} department` })));
const desigIds = await insert('designations', [['Sales Executive', 0, 'junior'], ['Sales Manager', 0, 'manager'], ['Accountant', 1, 'mid'], ['HR Executive', 2, 'mid'], ['Software Engineer', 3, 'mid'], ['Senior Engineer', 3, 'senior'], ['Operations Head', 4, 'manager'], ['Marketing Executive', 5, 'junior'], ['Support Engineer', 6, 'junior']].map(([name, d, level]) => ({ name, department_id: deptIds[d], level })));
const empIds = [];
for (let i = 0; i < 24; i++) {
  const first = pick(FIRST); const last = pick(LAST); const dIdx = int(0, desigIds.length - 1);
  const id = (await query('INSERT INTO employees SET ?', [{ first_name: first, last_name: last, email: `${first}.${last}${i}@nexus.example`.toLowerCase(), phone: phone(), gender: pick(['male', 'female']), dob: day(-int(8000, 15000)), department_id: deptIds[Math.min(dIdx, deptIds.length - 1)], designation_id: desigIds[dIdx], join_date: day(-int(30, 2000)), employment_type: pick(['full_time', 'full_time', 'full_time', 'contract', 'intern']), salary: int(25, 150) * 1000, city: pick(CITIES)[0], status: rnd() > 0.1 ? 'active' : 'on_leave' }])).insertId;
  await query('UPDATE employees SET emp_code=? WHERE id=?', [`EMP-${pad(id)}`, id]);
  empIds.push(id);
}
for (const id of empIds.slice(0, 12)) {
  for (let dd = 1; dd <= 7; dd++) {
    const st = pick(['present', 'present', 'present', 'present', 'half_day', 'absent']);
    const ci = st === 'absent' ? null : `0${int(8, 9)}:${String(int(0, 59)).padStart(2, '0')}:00`;
    const co = st === 'absent' ? null : st === 'half_day' ? '13:30:00' : `${int(17, 19)}:${String(int(0, 59)).padStart(2, '0')}:00`;
    const wh = ci && co ? Math.round(((+co.slice(0, 2) * 60 + +co.slice(3, 5)) - (+ci.slice(0, 2) * 60 + +ci.slice(3, 5))) / 60 * 100) / 100 : null;
    await query('INSERT IGNORE INTO attendance SET ?', [{ employee_id: id, att_date: day(-dd), check_in: ci, check_out: co, work_hours: wh, status: st }]);
  }
}
for (let i = 0; i < 14; i++) {
  const from = int(-40, 30); const len = int(0, 4);
  await query('INSERT INTO leaves SET ?', [{ employee_id: pick(empIds), leave_type: pick(['casual', 'sick', 'earned']), from_date: day(from), to_date: day(from + len), days: len + 1, reason: 'Personal work', status: pick(['pending', 'approved', 'approved', 'rejected']), approved_by: userIds[0] }]);
}
const now = new Date();
for (let m = 1; m <= 3; m++) {
  const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
  const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  for (const id of empIds.slice(0, 15)) {
    const basic = int(20, 90) * 1000; const hra = Math.round(basic * 0.4); const allowances = int(1, 8) * 1000; const deductions = Math.round(basic * 0.12); const tax = Math.round(basic * 0.05);
    await query('INSERT IGNORE INTO payroll SET ?', [{ employee_id: id, pay_month: month, basic, hra, allowances, deductions, tax, net_pay: basic + hra + allowances - deductions - tax, status: 'paid', paid_on: `${month}-28` }]);
  }
}

/* ---------- Finance ---------- */
for (let i = 0; i < 40; i++) {
  const date = day(-int(0, 360)); const items = [];
  for (let k = 0; k < int(1, 4); k++) {
    const p = int(0, prodRows.length - 1);
    items.push({ product_id: prodIds[p], description: prodRows[p].name, hsn: prodRows[p].hsn, unit: 'Nos', qty: int(1, 10), rate: prodRows[p].sale_price, discount_pct: pick([0, 0, 5, 10]), tax_rate: prodRows[p].tax_rate });
  }
  const custId = pick(custIds);
  const [cust] = await query('SELECT * FROM customers WHERE id=?', [custId]);
  const c = calcInvoice(items, { sameState: cust.state === 'Maharashtra', shipping: pick([0, 0, 250, 500]) });
  let status = pick(['paid', 'paid', 'paid', 'partial', 'sent', 'draft', 'overdue']);
  const paid = status === 'paid' ? c.grand_total : status === 'partial' ? Math.round(c.grand_total * 0.4) : 0;
  const invId = (await query('INSERT INTO invoices SET ?', [{
    customer_id: custId, invoice_date: date, due_date: day(Math.min(0, -int(0, 360)) + 15), place_of_supply: cust.state, currency: 'INR',
    billing_address: [cust.company, cust.billing_address, `${cust.city}, ${cust.state} ${cust.pincode}`].join('\n'),
    subtotal: c.subtotal, discount_total: c.discount_total, taxable_total: c.taxable_total, tax_total: c.tax_total, cgst: c.cgst, sgst: c.sgst, igst: c.igst,
    shipping_charge: c.shipping_charge, round_off: c.round_off, grand_total: c.grand_total, amount_paid: paid, balance_due: c.grand_total - paid,
    status, notes: settings.invoice_notes, terms: settings.invoice_terms, created_by: userIds[0],
  }])).insertId;
  await query('UPDATE invoices SET invoice_no=?, due_date=DATE_ADD(invoice_date, INTERVAL 15 DAY) WHERE id=?', [`INV-${pad(invId)}`, invId]);
  for (const line of c.lines) await query('INSERT INTO invoice_items SET ?', [{ ...line, invoice_id: invId }]);
  if (paid > 0) {
    const pid = (await query('INSERT INTO payments SET ?', [{ invoice_id: invId, customer_id: custId, payment_date: date, amount: paid, mode: pick(['upi', 'bank_transfer', 'cheque', 'cash']), reference: `UTR${int(100000, 999999)}`, status: 'received' }])).insertId;
    await query('UPDATE payments SET payment_no=? WHERE id=?', [`PAY-${pad(pid)}`, pid]);
  }
}
for (let i = 0; i < 45; i++) {
  const id = (await query('INSERT INTO expenses SET ?', [{ expense_date: day(-int(0, 360)), category: pick(['rent', 'salary', 'utilities', 'travel', 'office_supplies', 'marketing', 'software', 'maintenance']), vendor: pick(COMPANIES), amount: int(2, 120) * 500, tax_amount: 0, payment_mode: pick(['upi', 'bank_transfer', 'card', 'cash']), status: pick(['paid', 'paid', 'pending']) }])).insertId;
  await query('UPDATE expenses SET expense_no=? WHERE id=?', [`EXP-${pad(id)}`, id]);
}

/* ---------- CMS ---------- */
await insert('pages', [
  { title: 'Home', slug: 'home', status: 'published', meta_title: 'Nexus – Business software', content: '<h2>Welcome to Nexus</h2><p>All-in-one ERP for growing businesses.</p>' },
  { title: 'About Us', slug: 'about-us', status: 'published', content: '<p>We build business software in Pune since 2015.</p>' },
  { title: 'Services', slug: 'services', status: 'published', content: '<ul><li>ERP</li><li>CRM</li><li>Web development</li></ul>' },
  { title: 'Privacy Policy', slug: 'privacy-policy', status: 'published', content: '<p>Your data is safe with us.</p>' },
  { title: 'Careers', slug: 'careers', status: 'draft', content: '<p>We are hiring!</p>' },
]);
await insert('posts', ['5 signs your business needs an ERP', 'GST invoicing made simple', 'How CRM improves sales follow-ups', 'Inventory tips for festive season', 'Choosing the right payroll setup', 'Our new mobile app is live'].map((t, i) => ({
  title: t, slug: t.toLowerCase().replace(/[^a-z0-9]+/g, '-'), excerpt: `${t} – a quick guide for business owners.`, content: `<p>${t}. Full article content goes here.</p>`,
  category: pick(['blog', 'news', 'tutorial']), tags: 'erp,business', author_id: userIds[3], status: i < 4 ? 'published' : 'draft', published_at: day(-int(0, 90)),
})));
await insert('banners', [
  { title: 'Run your business on one platform', subtitle: 'ERP · CRM · HRM · Inventory', button_text: 'Book a demo', link: '/contact', position: 'home_hero', sort_order: 1 },
  { title: 'Festive offer – 20% off', subtitle: 'On annual plans', button_text: 'View plans', link: '/pricing', position: 'home_middle', sort_order: 2 },
]);
await insert('faqs', [
  ['Can I use it on mobile?', 'Yes, the panel is fully responsive.'], ['Is GST invoicing supported?', 'Yes – CGST/SGST/IGST are calculated automatically.'],
  ['Can I send invoices by email?', 'Yes, connect your Gmail with an App Password.'], ['Is my data backed up?', 'Daily MySQL backups are recommended.'],
].map(([question, answer], i) => ({ question, answer, category: 'general', sort_order: i + 1 })));
await insert('testimonials', [
  { name: 'Rohan Patil', designation: 'Director', company: 'Sai Traders', rating: 5, message: 'Invoicing and stock are finally in one place.' },
  { name: 'Meera Joshi', designation: 'HR Head', company: 'Vertex Systems', rating: 5, message: 'Payroll takes us 10 minutes now.' },
  { name: 'Amit Gupta', designation: 'Owner', company: 'Nova Retail', rating: 4, message: 'Clean UI and fast. Works great on phone.' },
]);

/* ---------- Mail ---------- */
const subjects = ['Quotation request for 20 laptops', 'Payment done for INV-00012', 'Meeting tomorrow at 11 AM', 'GST certificate attached', 'Re: Website changes', 'Your order has shipped', 'Leave application', 'Monthly sales report'];
for (let i = 0; i < 20; i++) {
  const n = person(); const folder = pick(['inbox', 'inbox', 'inbox', 'inbox', 'sent', 'archive', 'spam']);
  const body = `<p>Hello,</p><p>${pick(['Please share the details at the earliest.', 'Kindly confirm receipt.', 'Let me know if you need anything else.', 'Looking forward to your reply.'])}</p><p>Regards,<br>${n}</p>`;
  await query('INSERT INTO emails SET ?', [{ folder, from_name: folder === 'sent' ? 'Admin User' : n, from_email: folder === 'sent' ? 'admin@example.com' : mailOf(n, 'gmail.com'), to_emails: folder === 'sent' ? mailOf(n, 'gmail.com') : 'admin@example.com', subject: pick(subjects), body_html: body, body_text: body.replace(/<[^>]+>/g, ' ').trim(), is_read: rnd() > 0.5 ? 1 : 0, is_starred: rnd() > 0.8 ? 1 : 0, sent_at: `${day(-int(0, 30))} ${String(int(9, 19)).padStart(2, '0')}:${String(int(10, 59))}:00` }]);
}

await pool.end();
console.log('✔ Seed complete. Login → admin@example.com / Admin@123');
