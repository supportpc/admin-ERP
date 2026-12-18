// POST /api/invoices/:id/payments { amount, payment_date, mode, reference, notes }
import { api, json, getAuth, readJson, routeParams } from '@/server/api.js';
import { recordPayment } from '@/server/invoices.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = api(async (req, ctx) => {
  const { id } = await routeParams(ctx);
  return json(await recordPayment(getAuth(req), Number(id), await readJson(req)), 201);
});
