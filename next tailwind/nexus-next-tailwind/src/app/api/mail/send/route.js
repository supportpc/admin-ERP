// POST /api/mail/send (multipart) – to, cc, bcc, subject, html, draft_id, in_reply_to, attachments[]
import { api, json, getAuth } from '@/server/api.js';
import { sendFromForm } from '@/server/mail.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = api(async (req) => json(await sendFromForm(getAuth(req), await req.formData()), 201));
