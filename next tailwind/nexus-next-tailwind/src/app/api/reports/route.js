// GET /api/reports?from=YYYY-MM-DD&to=YYYY-MM-DD
import { api, json, getAuth } from '@/server/api.js';
import { getReports } from '@/server/bi.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = api(async (req) => {
  getAuth(req);
  const sp = req.nextUrl.searchParams;
  return json(await getReports(sp.get('from'), sp.get('to')));
});
