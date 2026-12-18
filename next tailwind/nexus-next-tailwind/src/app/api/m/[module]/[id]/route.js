// GET / PUT / DELETE  /api/m/:module/:id
import { api, json, getAuth, readJson, routeParams } from '@/server/api.js';
import { getRow, updateRow, deleteRow } from '@/server/crud.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = api(async (req, ctx) => {
  const { module, id } = await routeParams(ctx);
  return json(await getRow(module, getAuth(req), id));
});
export const PUT = api(async (req, ctx) => {
  const { module, id } = await routeParams(ctx);
  return json(await updateRow(module, getAuth(req), Number(id), await readJson(req)));
});
export const DELETE = api(async (req, ctx) => {
  const { module, id } = await routeParams(ctx);
  return json(await deleteRow(module, getAuth(req), id));
});
