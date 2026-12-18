// POST /api/m/:module/bulk-status { ids: [], status }
import { api, json, getAuth, readJson, routeParams } from '@/server/api.js';
import { bulkStatus } from '@/server/crud.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = api(async (req, ctx) => {
  const { module } = await routeParams(ctx);
  return json(await bulkStatus(module, getAuth(req), await readJson(req)));
});
