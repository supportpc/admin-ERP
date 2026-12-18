// POST /api/m/:module/bulk-delete { ids: [] }
import { api, json, getAuth, readJson, routeParams } from '@/server/api.js';
import { bulkDelete } from '@/server/crud.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = api(async (req, ctx) => {
  const { module } = await routeParams(ctx);
  return json(await bulkDelete(module, getAuth(req), await readJson(req)));
});
