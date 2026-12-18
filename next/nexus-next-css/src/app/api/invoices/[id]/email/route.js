// POST /api/invoices/:id/email { to, subject, message }
import { api, json, getAuth, readJson, routeParams } from '@/server/api.js';
import { emailInvoice } from '@/server/invoices.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = api(async (req, ctx) => {
  const { id } = await routeParams(ctx);
  return json(await emailInvoice(getAuth(req), Number(id), await readJson(req)));
});
