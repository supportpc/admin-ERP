// GET /api/mail?folder=inbox|starred|sent|drafts|archive|spam|trash&search&page&limit
import { api, json, getAuth } from '@/server/api.js';
import { listMail } from '@/server/mail.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = api(async (req) => { getAuth(req); return json(await listMail(req.nextUrl.searchParams)); });
