// GET /api/m/:module/options → [{ id, label }] for dropdowns
import { api, json, getAuth, routeParams } from '@/server/api.js';
import { listOptions } from '@/server/crud.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = api(async (req, ctx) => {
  const { module } = await routeParams(ctx);
  return json(await listOptions(module, getAuth(req)));
});
