// POST /api/mail/draft { id?, to, cc, bcc, subject, html }
import { api, json, getAuth, readJson } from '@/server/api.js';
import { saveDraft } from '@/server/mail.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = api(async (req) => json(await saveDraft(getAuth(req), await readJson(req))));
