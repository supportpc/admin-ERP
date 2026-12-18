/**
 * Nexus ERP API – Express entry point
 *   npm run dev     → http://localhost:5000
 */
import './env.js';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import fs from 'node:fs';
import path from 'node:path';

import { pool } from './db.js';
import { auth } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import crudRoutes from './routes/crud.js';
import invoiceRoutes from './routes/invoices.js';
import mailRoutes from './routes/mail.js';
import settingsRoutes from './routes/settings.js';
import mediaRoutes from './routes/media.js';
import { dashboardRouter, reportsRouter } from './routes/dashboard.js';

if (!process.env.JWT_SECRET) {
  console.error('✖ JWT_SECRET is missing. Run "npm run env" in the project root (or copy backend/.env.example to backend/.env).');
  process.exit(1);
}

const app = express();
app.set('trust proxy', 1);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({
  origin: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
  credentials: true,
}));
app.use(compression());
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));
if (process.env.NODE_ENV !== 'production') app.use(morgan('dev'));

// Uploaded files (images, attachments)
app.use('/uploads', express.static(path.resolve('uploads'), { maxAge: '7d' }));

// ---------- Public ----------
app.get('/api/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ ok: true, db: 'connected' }); }
  catch (e) { res.status(500).json({ ok: false, db: e.message }); }
});
app.use('/api/auth', authRoutes);

// ---------- Protected (JWT) ----------
app.use('/api', auth);
app.use('/api/m', crudRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/mail', mailRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/reports', reportsRouter);

app.use('/api', (_req, res) => res.status(404).json({ message: 'API route not found' }));

// Optional: serve the built React app (frontend/dist) from the same server
const dist = path.resolve('..', 'frontend', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { maxAge: '1d', index: false }));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

// ---------- Error handler ----------
const BAD_VALUE = new Set([1264, 1265, 1292, 1366, 1406, 3140]);
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  let status = err.status || 500;
  let message = err.message || 'Something went wrong';
  if (err.code === 'ER_DUP_ENTRY') { status = 409; message = 'A record with the same unique value already exists'; }
  else if (err.code === 'ER_ROW_IS_REFERENCED_2') { status = 409; message = 'This record is used by other records and cannot be deleted'; }
  else if (err.code === 'ER_NO_REFERENCED_ROW_2') { status = 400; message = 'Selected related record does not exist'; }
  else if (err.code === 'LIMIT_FILE_SIZE') { status = 413; message = 'File is too large'; }
  else if (BAD_VALUE.has(err.errno)) { status = 400; message = `Invalid value: ${err.sqlMessage || err.message}`; }
  if (status >= 500) console.error(err);
  res.status(status).json({ message: status >= 500 && process.env.NODE_ENV === 'production' ? 'Internal server error' : message });
});

const PORT = Number(process.env.PORT || 5000);
app.listen(PORT, async () => {
  console.log(`✔ Nexus ERP API running on http://localhost:${PORT}`);
  try {
    await pool.query('SELECT 1 FROM users LIMIT 1');
    console.log(`✔ MySQL connected (database "${process.env.DB_NAME || 'nexus_erp'}")`);
  } catch (e) {
    console.error(`✖ MySQL problem: ${e.message}`);
    console.error('  → Check DB_HOST / DB_USER / DB_PASSWORD / DB_NAME in backend/.env, then run:  npm run db:setup');
  }
});
