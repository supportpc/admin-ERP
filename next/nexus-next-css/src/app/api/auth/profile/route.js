// PUT /api/auth/profile { name, phone, avatar_url }
import { query } from '@/server/db.js';
import { api, json, getAuth, readJson } from '@/server/api.js';
import { httpError } from '@/server/http.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const PUT = api(async (req) => {
  const { user: u } = getAuth(req);
  const { name, phone, avatar_url } = await readJson(req);
  if (!name) throw httpError(400, 'Name is required');
  await query('UPDATE users SET name = ?, phone = ?, avatar_url = ? WHERE id = ?', [name, phone || null, avatar_url || null, u.id]);
  const [user] = await query(`SELECT u.id, u.name, u.email, u.phone, u.avatar_url, u.status, r.name AS role
    FROM users u LEFT JOIN roles r ON r.id = u.role_id WHERE u.id = ?`, [u.id]);
  return json(user);
});
