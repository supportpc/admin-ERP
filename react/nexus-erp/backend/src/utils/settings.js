import { query } from '../db.js';

/** Load all key/value settings as one object: { company_name: '...', ... } */
export async function getSettings() {
  const rows = await query('SELECT `key`, `value` FROM settings');
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

/** Upsert many settings at once. Keys must be snake_case. */
export async function saveSettings(obj = {}) {
  const entries = Object.entries(obj).filter(([k]) => /^[a-z0-9_]{1,100}$/.test(k));
  for (const [k, v] of entries) {
    await query(
      'INSERT INTO settings (`key`, `value`) VALUES (?, ?) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)',
      [k, v == null ? null : String(v)]
    );
  }
  return getSettings();
}
