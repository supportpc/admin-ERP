// GET /api/health – checks the database connection
import { query } from '@/server/db.js';
import { api, json } from '@/server/api.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = api(async () => { await query('SELECT 1'); return json({ ok: true, db: 'connected' }); });
