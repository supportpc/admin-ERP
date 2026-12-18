// PUT /api/auth/password { current_password, new_password }
import bcrypt from 'bcryptjs';
import { query } from '@/server/db.js';
import { api, json, getAuth, readJson } from '@/server/api.js';
import { httpError } from '@/server/http.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const PUT = api(async (req) => {
  const { user: u } = getAuth(req);
  const { current_password, new_password } = await readJson(req);
  if (!new_password || String(new_password).length < 6) throw httpError(400, 'New password must be at least 6 characters');
  const [row] = await query('SELECT password_hash FROM users WHERE id = ?', [u.id]);
  if (!row || !(await bcrypt.compare(String(current_password || ''), row.password_hash))) throw httpError(400, 'Current password is wrong');
  await query('UPDATE users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(String(new_password), 10), u.id]);
  return json({ success: true });
});
