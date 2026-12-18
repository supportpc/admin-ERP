# Nexus Admin – React (Vite) + Tailwind CSS

React 18 + Vite + **Tailwind CSS v4** + React Router + Recharts + Lucide icons.

```
├── frontend/   admin panel (runs alone with demo data)
└── backend/    Node.js + Express REST API, MySQL schema + seed data (same in all 3 versions)
```

## Setup (run these in the project root)
```bash
npm run install:all       # installs root + backend + frontend
npm run env               # creates backend/.env + frontend/.env (random JWT_SECRET)
#  → open backend/.env and set DB_USER, DB_PASSWORD, DB_NAME
npm run db:setup          # creates database + all tables + demo data (first time only)
npm run dev               # starts backend (5000) + frontend (5173) together
```
Open http://localhost:5173 → login **admin@example.com / Admin@123**.
The terminal shows `✔ MySQL connected` when the database is OK.

All data is saved in MySQL. (Demo mode without a database: set `VITE_USE_MOCK=true` in `frontend/.env`. Nothing is saved to MySQL then.)

**Production:** `npm run build` then `npm start`. The backend also serves the built frontend on port 5000, so it's one Node app (use PM2: `pm2 start npm --name nexus -- start`).

## 3. Gmail (send + receive)
1. Google Account → Security → turn on **2-Step Verification**
2. Create an **App Password**: https://myaccount.google.com/apppasswords
3. In `backend/.env` set `SMTP_USER=you@gmail.com` and `SMTP_PASS=<16-char app password>`
4. Gmail → Settings → Forwarding and POP/IMAP → **Enable IMAP**
5. Restart the backend. In Mailbox, click ⟳ to sync the inbox.

## Styling
**Tailwind CSS v4** — all styles are in `frontend/src/styles/tailwind.css`.
- Theme colours are CSS variables mapped into Tailwind with `@theme inline`, so dark mode and the accent colour picker work at runtime.
  In any component you can use utilities like `bg-surface`, `text-muted`, `border-border`, `bg-primary`, `text-primary`, `bg-primary/10`, `rounded-app`, `shadow-app`, `dark:...`.
- Repeated UI parts (`btn`, `card`, `input`, `badge`, `dt-table`, …) are Tailwind component classes made with `@apply` in `@layer components`. Change one place → every page updates.
- New pages can use plain Tailwind utilities directly in `className`.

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
1. `backend/database/schema.sql`: add `CREATE TABLE brands (...)`
2. `backend/src/modules.js`: add a `brands` entry
3. `frontend/src/config/modules.jsx`: add a `brands` entry (fields)
4. `frontend/src/config/menu.js`: add `{ label: 'Brands', to: '/m/brands', icon: Tag }`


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
