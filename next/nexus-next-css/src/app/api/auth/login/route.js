// POST /api/auth/login { email, password } → { token, user }
import bcrypt from 'bcryptjs';
import { query } from '@/server/db.js';
import { api, json, readJson, signToken, loginRateLimit } from '@/server/api.js';
import { httpError } from '@/server/http.js';
import { logActivity } from '@/server/activity.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = api(async (req) => {
  loginRateLimit(req);
  const body = await readJson(req);
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  if (!email || !password) throw httpError(400, 'Email and password are required');
  const [user] = await query(`SELECT u.id, u.name, u.email, u.phone, u.avatar_url, u.status, u.password_hash, r.name AS role
    FROM users u LEFT JOIN roles r ON r.id = u.role_id WHERE u.email = ?`, [email]);
  if (!user || !(await bcrypt.compare(password, user.password_hash))) throw httpError(401, 'Invalid email or password');
  if (user.status !== 'active') throw httpError(403, 'Your account is inactive');
  await query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);
  await logActivity({ user, ip: null }, 'login', 'auth', user.id, `${user.name} logged in`);
  const { password_hash, ...safe } = user;
  return json({ token: signToken(user), user: safe });
});
