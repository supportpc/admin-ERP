// GET /api/mail/counts
import { api, json, getAuth } from '@/server/api.js';
import { mailCounts } from '@/server/mail.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = api(async (req) => { getAuth(req); return json(await mailCounts()); });
