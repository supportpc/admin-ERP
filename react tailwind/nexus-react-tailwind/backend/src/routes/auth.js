import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { query } from '../db.js';
import { auth, signToken } from '../middleware/auth.js';
import { ah, httpError } from '../utils/http.js';
import { logActivity } from '../utils/activity.js';

const router = Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false,
  message: { message: 'Too many login attempts. Please try again in 15 minutes.' } });

const USER_SQL = `SELECT u.id, u.name, u.email, u.phone, u.avatar_url, u.status, u.password_hash, r.name AS role
                  FROM users u LEFT JOIN roles r ON r.id = u.role_id`;

const publicUser = ({ password_hash, ...u }) => u;

// POST /api/auth/login  { email, password }
router.post('/login', loginLimiter, ah(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!email || !password) throw httpError(400, 'Email and password are required');

  const [user] = await query(`${USER_SQL} WHERE u.email = ?`, [email]);
  if (!user || !(await bcrypt.compare(password, user.password_hash))) throw httpError(401, 'Invalid email or password');
  if (user.status !== 'active') throw httpError(403, 'Your account is inactive');

  await query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);
  req.user = user;
  await logActivity(req, 'login', 'auth', user.id, `${user.name} logged in`);
  res.json({ token: signToken(user), user: publicUser(user) });
}));

// GET /api/auth/me
router.get('/me', auth, ah(async (req, res) => {
  const [user] = await query(`${USER_SQL} WHERE u.id = ?`, [req.user.id]);
  if (!user) throw httpError(404, 'User not found');
  res.json(publicUser(user));
}));

// PUT /api/auth/profile  { name, phone, avatar_url }
router.put('/profile', auth, ah(async (req, res) => {
  const { name, phone, avatar_url } = req.body;
  if (!name) throw httpError(400, 'Name is required');
  await query('UPDATE users SET name = ?, phone = ?, avatar_url = ? WHERE id = ?', [name, phone || null, avatar_url || null, req.user.id]);
  const [user] = await query(`${USER_SQL} WHERE u.id = ?`, [req.user.id]);
  res.json(publicUser(user));
}));

// PUT /api/auth/password  { current_password, new_password }
router.put('/password', auth, ah(async (req, res) => {
  const { current_password, new_password } = req.body;
  if (!new_password || String(new_password).length < 6) throw httpError(400, 'New password must be at least 6 characters');
  const [user] = await query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
  if (!user || !(await bcrypt.compare(String(current_password || ''), user.password_hash))) throw httpError(400, 'Current password is wrong');
  await query('UPDATE users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(String(new_password), 10), req.user.id]);
  res.json({ success: true });
}));

export default router;
