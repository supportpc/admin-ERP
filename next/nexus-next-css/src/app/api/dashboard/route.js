// GET /api/dashboard – KPIs and charts
import { api, json, getAuth } from '@/server/api.js';
import { getDashboard } from '@/server/bi.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = api(async (req) => { getAuth(req); return json(await getDashboard()); });
