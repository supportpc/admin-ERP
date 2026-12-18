import { query } from '../db.js';

/** Write an audit trail row. Never throws – logging must not break the request. */
export async function logActivity(req, action, module, recordId = null, description = null) {
  try {
    await query(
      'INSERT INTO activity_logs (user_id, action, module, record_id, description, ip) VALUES (?,?,?,?,?,?)',
      [req.user?.id || null, action, module, recordId, description, req.ip || null]
    );
  } catch (err) {
    console.error('[activity] failed:', err.message);
  }
}
