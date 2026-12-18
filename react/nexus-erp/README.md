# Nexus Admin – ERP · CRM · HRM · SCM · CMS · BI · Mail

Full admin panel in **React (Vite)** + **Node.js / Express** + **MySQL**.

```
nexus-erp/
├── frontend/   React admin panel (runs alone with demo data)
└── backend/    REST API + MySQL schema + seed data
```

---

## 1. Quick start – only frontend (demo data, no database)

```bash
cd frontend
npm install
cp .env.example .env        # VITE_USE_MOCK=true
npm run dev                 # http://localhost:5173
```
Login: **admin@example.com / Admin@123**. The demo data is saved in your browser (localStorage).
You can reset it from Settings → Appearance → "Reset demo data".

## 2. Full setup with backend + MySQL

```bash
# backend
cd backend
npm install
cp .env.example .env        # fill DB_USER, DB_PASSWORD, JWT_SECRET
npm run setup               # creates database + all tables + demo data
npm run dev                 # http://localhost:5000  (check /api/health)

# frontend
cd ../frontend
# in .env →  VITE_USE_MOCK=false   VITE_API_URL=http://localhost:5000
npm run dev
```
Tested on MySQL 8 and MariaDB 10.11. You can also import `backend/database/schema.sql` in phpMyAdmin.

**Production:** run `npm run build` in `frontend`. Then `npm start` in `backend` also serves `frontend/dist`, so one Node app runs everything (good for Hostinger VPS or cPanel Node app).

## 3. Gmail (send + receive)
1. Google Account → Security → turn on **2-Step Verification**
2. Create an **App Password**: https://myaccount.google.com/apppasswords
3. In `backend/.env` set `SMTP_USER=you@gmail.com` and `SMTP_PASS=<16-char app password>`
4. Gmail → Settings → Forwarding and POP/IMAP → **Enable IMAP**
5. Restart the backend. In Mailbox, click ⟳ to sync the inbox.

If SMTP is not set up, emails are still saved in "Sent", but they are not delivered.

---

## Features

| Area | What you get |
|---|---|
| **Dashboard** | 8 KPIs, revenue vs expense chart, invoice status, sales pipeline, top products, recent invoices, low stock, activity timeline |
| **Invoices (ERP)** | GST tax invoice with automatic CGST/SGST or IGST (by place of supply), HSN summary, discount, shipping, round off, amount in words (Indian format), bank details, signature, print / save as PDF, record payments, email to customer, overdue auto-status |
| **Finance** | Payments, Expenses, Purchase Orders, Chart of Accounts |
| **CRM** | Customers, Leads, Deals pipeline, Support tickets |
| **HRM** | Employees, Departments, Designations, Attendance (hours auto), Leaves (days auto), Payroll (net pay auto) |
| **SCM** | Products (low-stock alerts), Categories, Warehouses, Suppliers, Stock movements (product stock updates automatically) |
| **CMS** | Pages (SEO fields), Blog posts, Banners, FAQs, Testimonials, Media library – rich text editor + image upload |
| **Masters** | Taxes, Currencies, Units, Payment modes |
| **Admin** | Users (bcrypt passwords), Roles, Activity / audit log, Settings |
| **BI & Reports** | Date presets (month, 3 months, Indian FY, 12 months, custom), sales / collections / expenses, expense categories, top customers, headcount, leads by source, stock value – CSV export + print |
| **Mailbox** | Gmail-style: Inbox / Starred / Sent / Drafts / Archive / Spam / Trash, search, select all, bulk actions, read pane, reply / reply all / forward, compose window (minimise / maximise), attachments, drafts, IMAP sync |

**Every table:** search (debounced), filters + date range, filter chips, sorting, pagination, page size, select one / select all, bulk delete, bulk status change, show/hide columns, compact mode, CSV export (all or selected), view drawer, add/edit modal with validation. On phones, rows turn into cards.

**UI:** dark / light / system mode, 11 accent colours + custom colour picker, sidebar style (light / dark / brand colour), collapsible icon-only sidebar, mobile drawer menu, menu search, Ctrl+K command palette, quick-create menu, notifications, toasts, skeleton loaders, smooth animations, print styles.

---

## How to add a new master (example: "Brands")
1. **schema.sql** – add `CREATE TABLE brands (...)`.
2. **backend/src/modules.js** – add `brands: { table: 'brands', fields: [...], search: [...], filters: [...] }`.
3. **frontend/src/config/modules.jsx** – add `brands: { title, singular, fields: [...] }`.
4. **frontend/src/config/menu.js** – add `{ label: 'Brands', to: '/m/brands', icon: Tag }`.

You get the list, filters, form, view, bulk actions and API with no other code.

## API summary (all need `Authorization: Bearer <token>` except login)
```
POST /api/auth/login              GET  /api/auth/me
GET  /api/m/:module               ?page&limit&search&sort&order&from&to&<field>=a,b
GET  /api/m/:module/options       POST /api/m/:module      PUT/DELETE /api/m/:module/:id
POST /api/m/:module/bulk-delete   POST /api/m/:module/bulk-status
GET/POST/PUT /api/invoices[/:id]  POST /api/invoices/:id/payments   POST /api/invoices/:id/email
GET  /api/dashboard               GET  /api/reports?from&to
GET/PUT /api/settings             POST /api/media/upload
/api/mail  (list, counts, get, send, draft, patch, bulk, delete, sync)
```

## Security notes
- SQL: only table/column names listed in `modules.js` are used (whitelist). All values are parameterised.
- JWT auth, bcrypt password hashes, login rate limit, Helmet headers, CORS allow-list.
- Users / Roles / Settings changes need the `admin` role.
- Email HTML is shown in a sandboxed iframe (scripts are blocked).
- `/uploads` is public. Do not upload private documents there.
- Change the seeded admin password after your first login.
