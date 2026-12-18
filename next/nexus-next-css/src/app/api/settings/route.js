// GET /api/settings → { key: value }     PUT (admin) → save
import { api, json, getAuth, readJson, requireAdmin } from '@/server/api.js';
import { getSettings, saveSettings } from '@/server/settings.js';
import { logActivity } from '@/server/activity.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = api(async (req) => { getAuth(req); return json(await getSettings()); });
export const PUT = api(async (req) => {
  const ctx = getAuth(req);
  requireAdmin(ctx);
  const saved = await saveSettings(await readJson(req));
  await logActivity(ctx, 'update', 'settings', null, 'Updated company settings');
  return json(saved);
});
