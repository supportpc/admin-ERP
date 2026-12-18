// GET  /api/m/:module  (list: ?page&limit&search&sort&order&from&to&<filter>=a,b)
// POST /api/m/:module  (create)
import { api, json, getAuth, readJson, routeParams } from '@/server/api.js';
import { listRows, createRow } from '@/server/crud.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = api(async (req, ctx) => {
  const { module } = await routeParams(ctx);
  return json(await listRows(module, getAuth(req), req.nextUrl.searchParams));
});
export const POST = api(async (req, ctx) => {
  const { module } = await routeParams(ctx);
  return json(await createRow(module, getAuth(req), await readJson(req)), 201);
});
