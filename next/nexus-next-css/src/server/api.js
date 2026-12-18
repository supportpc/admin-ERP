/**
 * Helpers used by every API route (src/app/api/**\/route.js):
 *  - api(fn)        wraps a handler: JSON errors, MySQL error messages
 *  - getAuth(req)   verifies the JWT (Authorization: Bearer <token>)
 *  - requireAdmin   role check
 *  - readJson(req)  safe JSON body
 */
import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { httpError } from './http.js';

const BAD_VALUE = new Set([1264, 1265, 1292, 1366, 1406, 3140]);

export const json = (data, status = 200) => NextResponse.json(data, { status });

function secret() {
  if (!process.env.JWT_SECRET) throw httpError(500, 'JWT_SECRET is missing. Add it to .env.local');
  return process.env.JWT_SECRET;
}

export function signToken(user) {
  return jwt.sign({ id: user.id, name: user.name, email: user.email, role: user.role || 'user' }, secret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
}

const clientIp = (req) => (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('x-real-ip') || null;

/** Returns { user, ip } or throws 401. The object is also used for activity logs. */
export function getAuth(req) {
  const header = req.headers.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw httpError(401, 'Please login to continue');
  try {
    return { user: jwt.verify(token, secret()), ip: clientIp(req) };
  } catch {
    throw httpError(401, 'Session expired, please login again');
  }
}

export function requireAdmin(ctx) {
  if (ctx.user?.role !== 'admin') throw httpError(403, 'Admin access required');
}

export async function readJson(req) {
  try { return (await req.json()) || {}; } catch { return {}; }
}

/** Route params are a Promise in Next 15 */
export const routeParams = async (ctx) => (await ctx?.params) || {};

/** Wrap a route handler → consistent JSON errors. */
export function api(handler) {
  return async (req, ctx) => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      let status = err.status || 500;
      let message = err.message || 'Something went wrong';
      if (err.code === 'ER_DUP_ENTRY') { status = 409; message = 'A record with the same unique value already exists'; }
      else if (err.code === 'ER_ROW_IS_REFERENCED_2') { status = 409; message = 'This record is used by other records and cannot be deleted'; }
      else if (err.code === 'ER_NO_REFERENCED_ROW_2') { status = 400; message = 'Selected related record does not exist'; }
      else if (err.code === 'ECONNREFUSED' || err.code === 'ER_ACCESS_DENIED_ERROR' || err.code === 'ER_BAD_DB_ERROR') { status = 500; message = `Database error: ${err.message}. Check DB_* in .env.local and run "npm run db:setup".`; }
      else if (BAD_VALUE.has(err.errno)) { status = 400; message = `Invalid value: ${err.sqlMessage || err.message}`; }
      if (status >= 500) console.error(err);
      return json({ message: status >= 500 && process.env.NODE_ENV === 'production' && !message.startsWith('Database') ? 'Internal server error' : message }, status);
    }
  };
}

/* Simple in-memory login rate limit (per IP): 20 tries / 15 min */
const hits = globalThis.__nexusLoginHits || (globalThis.__nexusLoginHits = new Map());
export function loginRateLimit(req) {
  const ip = clientIp(req) || 'local';
  const now = Date.now();
  const rec = hits.get(ip) || { n: 0, t: now };
  if (now - rec.t > 15 * 60 * 1000) { rec.n = 0; rec.t = now; }
  rec.n += 1;
  hits.set(ip, rec);
  if (rec.n > 20) throw httpError(429, 'Too many login attempts. Please try again in 15 minutes.');
}
