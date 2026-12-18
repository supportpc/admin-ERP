// GET /api/invoices/:id  (invoice + items + customer + company)   PUT = update
import { api, json, getAuth, readJson, routeParams } from '@/server/api.js';
import { loadInvoice, saveInvoice } from '@/server/invoices.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = api(async (req, ctx) => { getAuth(req); const { id } = await routeParams(ctx); return json(await loadInvoice(id)); });
export const PUT = api(async (req, ctx) => {
  const { id } = await routeParams(ctx);
  return json(await saveInvoice(getAuth(req), await readJson(req), Number(id)));
});
