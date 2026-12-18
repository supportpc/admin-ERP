// GET (read + mark read) / PATCH { is_read, is_starred, folder, labels } / DELETE (trash or delete forever)
import { api, json, getAuth, readJson, routeParams } from '@/server/api.js';
import { getMail, patchMail, trashOrDelete } from '@/server/mail.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = api(async (req, ctx) => { getAuth(req); const { id } = await routeParams(ctx); return json(await getMail(id)); });
export const PATCH = api(async (req, ctx) => { getAuth(req); const { id } = await routeParams(ctx); return json(await patchMail(id, await readJson(req))); });
export const DELETE = api(async (req, ctx) => { getAuth(req); const { id } = await routeParams(ctx); return json(await trashOrDelete([Number(id)])); });
