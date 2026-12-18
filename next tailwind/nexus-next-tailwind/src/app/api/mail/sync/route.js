// POST /api/mail/sync – pull latest mails from Gmail IMAP
import { api, json, getAuth, readJson } from '@/server/api.js';
import { syncInbox } from '@/server/mail.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = api(async (req) => json(await syncInbox(getAuth(req), (await readJson(req)).limit)));
