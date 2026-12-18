// POST /api/invoices  – create invoice with items (totals calculated on the server)
import { api, json, getAuth, readJson } from '@/server/api.js';
import { saveInvoice } from '@/server/invoices.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = api(async (req) => json(await saveInvoice(getAuth(req), await readJson(req)), 201));
