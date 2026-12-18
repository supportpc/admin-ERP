# Nexus Admin – Next.js Full Stack (Tailwind CSS)

**One full-stack Next.js app.** The frontend pages and the backend API are in the same project:
no separate backend server, one `npm run dev`, one deploy.

Next.js 15 (App Router + Route Handlers) · React 19 · MySQL (mysql2) · **Tailwind CSS v4** · JWT · Nodemailer/IMAP · Recharts · Lucide icons

## Project structure
```
src/
├── app/
│   ├── (panel)/          pages that need login (dashboard, invoices, mail, m/[module] …)
│   ├── login/            login page
│   └── api/              ← BACKEND: Next.js Route Handlers (REST API)
│       ├── auth/         login, me, profile, password
│       ├── m/[module]/   generic CRUD for all masters (list, get, create, update, delete, bulk)
│       ├── invoices/     GST invoices, payments, email
│       ├── mail/         Gmail-style mailbox (send, draft, bulk, sync)
│       ├── dashboard/  reports/  settings/  media/upload/  files/[...path]/  health/
├── server/               ← server-only code used by the API (MySQL pool, CRUD, GST calc, mailer, JWT)
├── views/                screens (React client components)
├── components/           DataTable, FormBuilder, Modal, Sidebar, Topbar …
├── config/               modules.jsx (fields of every master) · menu.js (sidebar)
├── context/  utils/  lib/  api/ (browser API client)  styles/
database/schema.sql       full MySQL schema (37 tables)
scripts/                  init-db.mjs + seed.mjs
uploads/                  uploaded images & mail attachments (served by /api/files/...)
```

## Setup
```bash
npm install
npm run env                    # creates .env.local with a random JWT_SECRET
#  → open .env.local and set DB_USER, DB_PASSWORD, DB_NAME
npm run db:setup               # creates database + all tables + demo data (first time only)
npm run dev                    # http://localhost:3000
```
Login: **admin@example.com / Admin@123** (change it after the first login).
Check the database connection: http://localhost:3000/api/health
After changing `.env.local`, stop (Ctrl+C) and run `npm run dev` again.

All data is saved in MySQL. (Demo mode without a database: `NEXT_PUBLIC_USE_MOCK=true` in `.env.local`.)

## Production
```bash
npm run build
npm start                      # port 3000  (use PM2:  pm2 start npm --name nexus -- start)
```
Works on any Node.js host (VPS, Hostinger VPS, cPanel "Setup Node.js App", Railway, Render).
Keep the `uploads/` folder on a persistent disk. On Vercel, files are not saved permanently, so use S3/Cloudinary for uploads there.

## Gmail (send + receive)
1. Google Account → Security → turn on **2-Step Verification**
2. Create an **App Password**: https://myaccount.google.com/apppasswords
3. In `.env.local` set `SMTP_USER=you@gmail.com` and `SMTP_PASS=<16-char app password>`
4. Gmail → Settings → Forwarding and POP/IMAP → **Enable IMAP**
5. Restart `npm run dev`. In Mailbox, click ⟳ to sync the inbox.

## Styling
**Tailwind CSS v4.** All styles are in `src/styles/tailwind.css`.
- Theme colours are CSS variables mapped with `@theme inline`, so dark mode and the accent colour picker work at runtime.
  Use utilities like `bg-surface`, `text-muted`, `border-border`, `bg-primary`, `bg-primary/10`, `rounded-app`, `shadow-app`, `dark:...` anywhere.
- Repeated UI parts (`btn`, `card`, `input`, `badge`, `dt-table` …) are Tailwind component classes built with `@apply`.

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
1. `database/schema.sql`: add `CREATE TABLE brands (...)` and run it in MySQL
2. `src/server/modules.js`: add `brands: { table: 'brands', fields: [...], search: [...], filters: [...] }`
3. `src/config/modules.jsx`: add the `brands` form/table fields
4. `src/config/menu.js`: add `{ label: 'Brands', to: '/m/brands', icon: Tag }`

The list page, filters, form, view and API (`/api/m/brands`) all work with no other code.

## API summary (JSON, header `Authorization: Bearer <token>` except login / health / files)
```
POST /api/auth/login                GET /api/auth/me      PUT /api/auth/profile   PUT /api/auth/password
GET  /api/m/:module                 ?page&limit&search&sort&order&from&to&<field>=a,b
POST /api/m/:module                 GET|PUT|DELETE /api/m/:module/:id
GET  /api/m/:module/options         POST /api/m/:module/bulk-delete    POST /api/m/:module/bulk-status
POST /api/invoices                  GET|PUT /api/invoices/:id          GET /api/invoices/next-number
POST /api/invoices/:id/payments     POST /api/invoices/:id/email
GET  /api/dashboard                 GET /api/reports?from&to           GET|PUT /api/settings
POST /api/media/upload              GET /api/files/...                 GET /api/health
GET  /api/mail  /api/mail/counts  /api/mail/:id     POST /api/mail/send  /draft  /bulk  /sync
PATCH|DELETE /api/mail/:id
```

## Security
- SQL: only table/column names listed in `src/server/modules.js` are used (whitelist); all values are parameterised.
- JWT auth on every API route, bcrypt password hashes, login rate limit, security headers.
- Users / Roles / Settings changes need the `admin` role.
- Secrets (DB, JWT, Gmail) live only in `.env.local` on the server. They are never sent to the browser. Only `NEXT_PUBLIC_*` variables are public.
- Email HTML is shown in a sandboxed iframe. `/api/files` blocks `../` path tricks.
