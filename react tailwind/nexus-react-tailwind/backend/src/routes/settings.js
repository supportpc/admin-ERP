// GET /api/settings  → { key: value }      PUT /api/settings { ... } (admin only)
import { Router } from 'express';
import { adminOnly } from '../middleware/auth.js';
import { ah } from '../utils/http.js';
import { getSettings, saveSettings } from '../utils/settings.js';
import { logActivity } from '../utils/activity.js';

const router = Router();
router.get('/', ah(async (_req, res) => res.json(await getSettings())));
router.put('/', adminOnly, ah(async (req, res) => {
  const saved = await saveSettings(req.body || {});
  await logActivity(req, 'update', 'settings', null, 'Updated company settings');
  res.json(saved);
}));
export default router;
