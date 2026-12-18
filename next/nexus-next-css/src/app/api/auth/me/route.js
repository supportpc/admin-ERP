// GET /api/auth/me
import { query } from '@/server/db.js';
import { api, json, getAuth } from '@/server/api.js';
import { httpError } from '@/server/http.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = api(async (req) => {
  const { user: u } = getAuth(req);
  const [user] = await query(`SELECT u.id, u.name, u.email, u.phone, u.avatar_url, u.status, r.name AS role
    FROM users u LEFT JOIN roles r ON r.id = u.role_id WHERE u.id = ?`, [u.id]);
  if (!user) throw httpError(404, 'User not found');
  return json(user);
});
