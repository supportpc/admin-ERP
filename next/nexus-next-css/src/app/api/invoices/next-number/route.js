// GET /api/invoices/next-number
import { api, json, getAuth } from '@/server/api.js';
import { nextInvoiceNumber } from '@/server/invoices.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = api(async (req) => { getAuth(req); return json({ invoice_no: await nextInvoiceNumber() }); });
