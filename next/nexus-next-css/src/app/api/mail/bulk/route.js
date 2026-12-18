// POST /api/mail/bulk { ids, action: read|unread|star|unstar|archive|spam|inbox|trash|delete }
import { api, json, getAuth, readJson } from '@/server/api.js';
import { bulkMail } from '@/server/mail.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = api(async (req) => { getAuth(req); return json(await bulkMail(await readJson(req))); });
