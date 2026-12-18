/**
 * Generic CRUD logic for every module in modules.js
 * (used by src/app/api/m/[module]/... routes).
 * Only table/column names from modules.js are placed in SQL (whitelist).
 */
import { query } from './db.js';
import { MODULES, labelSqlFor } from './modules.js';
import { logActivity } from './activity.js';
import { httpError, parseIds } from './http.js';

const q = (name) => '`' + name + '`';
const SYSTEM_SORT = ['id', 'created_at', 'updated_at'];

export function findModule(key, ctx, { checkAdmin = true } = {}) {
  const mod = MODULES[key];
  if (!mod) throw httpError(404, `Unknown module "${key}"`);
  if (checkAdmin && mod.adminOnly && ctx?.user?.role !== 'admin') throw httpError(403, 'Admin access required');
  return mod;
}

const assertWritable = (mod) => { if (mod.readOnly || mod.noWrite) throw httpError(405, 'This module cannot be edited from here'); };

function selectParts(mod) {
  const cols = ['t.*'];
  const joins = [];
  const labelExpr = {};
  Object.entries(mod.relations || {}).forEach(([field, table], i) => {
    const alias = `r${i}`;
    const label = labelSqlFor(table).replaceAll('{a}', alias);
    joins.push(`LEFT JOIN ${q(table)} ${alias} ON ${alias}.id = t.${q(field)}`);
    cols.push(`${label} AS ${q(`${field}_label`)}`);
    labelExpr[field] = label;
  });
  return { cols: cols.join(', '), joins: joins.join(' '), labelExpr };
}

function clean(mod, row) {
  if (row && mod.hidden) for (const h of mod.hidden) delete row[h];
  return row;
}

function pick(mod, body = {}) {
  const out = {};
  for (const f of mod.fields) {
    if (!Object.prototype.hasOwnProperty.call(body, f)) continue;
    let v = body[f];
    if (v === '' || v === undefined) v = null;
    if (v !== null && typeof v === 'object') v = JSON.stringify(v);
    out[f] = v;
  }
  return out;
}

function checkRequired(mod, data, mode) {
  for (const f of mod.required || []) {
    const present = Object.prototype.hasOwnProperty.call(data, f);
    if ((mode === 'create' || present) && (data[f] === null || data[f] === undefined || data[f] === '')) {
      throw httpError(400, `${f.replace(/_id$/, '').replace(/_/g, ' ')} is required`);
    }
  }
}

async function fetchOne(mod, id) {
  const { cols, joins } = selectParts(mod);
  const [row] = await query(`SELECT ${cols} FROM ${q(mod.table)} t ${joins} WHERE t.id = ?`, [id]);
  return clean(mod, row);
}

/** GET list with search / filters / date range / sort / pagination. `sp` = URLSearchParams */
export async function listRows(key, ctx, sp) {
  const mod = findModule(key, ctx);
  const page = Math.max(1, parseInt(sp.get('page'), 10) || 1);
  const limit = Math.min(5000, Math.max(1, parseInt(sp.get('limit'), 10) || 10));
  const { cols, joins, labelExpr } = selectParts(mod);
  const where = [];
  const params = [];

  const search = String(sp.get('search') || '').trim();
  if (search) {
    const parts = (mod.search || []).map((f) => `t.${q(f)} LIKE ?`);
    (mod.searchRel || []).forEach((f) => labelExpr[f] && parts.push(`${labelExpr[f]} LIKE ?`));
    if (parts.length) { where.push(`(${parts.join(' OR ')})`); parts.forEach(() => params.push(`%${search}%`)); }
  }
  for (const f of mod.filters || []) {
    const v = sp.get(f);
    if (v === null || v === '') continue;
    const values = String(v).split(',').slice(0, 50);
    where.push(`t.${q(f)} IN (${values.map(() => '?').join(',')})`);
    params.push(...values);
  }
  if (mod.dateField) {
    if (sp.get('from')) { where.push(`DATE(t.${q(mod.dateField)}) >= ?`); params.push(sp.get('from')); }
    if (sp.get('to')) { where.push(`DATE(t.${q(mod.dateField)}) <= ?`); params.push(sp.get('to')); }
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  let orderBy = 't.`id`';
  const sort = String(sp.get('sort') || 'id');
  if ([...SYSTEM_SORT, ...mod.fields].includes(sort)) orderBy = `t.${q(sort)}`;
  else if (sort.endsWith('_label') && mod.relations?.[sort.slice(0, -6)]) orderBy = q(sort);
  const order = String(sp.get('order')).toLowerCase() === 'asc' ? 'ASC' : 'DESC';

  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM ${q(mod.table)} t ${joins} ${whereSql}`, params);
  const rows = await query(
    `SELECT ${cols} FROM ${q(mod.table)} t ${joins} ${whereSql} ORDER BY ${orderBy} ${order}, t.id DESC LIMIT ? OFFSET ?`,
    [...params, limit, (page - 1) * limit]
  );
  return { rows: rows.map((r) => clean(mod, r)), total, page, limit };
}

export async function listOptions(key, ctx) {
  const mod = findModule(key, ctx, { checkAdmin: false });
  const label = labelSqlFor(mod.table).replaceAll('{a}', 't');
  return query(`SELECT t.id, ${label} AS label FROM ${q(mod.table)} t ORDER BY label ASC LIMIT 5000`);
}

export async function getRow(key, ctx, id) {
  const mod = findModule(key, ctx);
  const row = await fetchOne(mod, id);
  if (!row) throw httpError(404, 'Record not found');
  return row;
}

export async function createRow(key, ctx, body) {
  const mod = findModule(key, ctx);
  assertWritable(mod);
  const data = pick(mod, body);
  checkRequired(mod, data, 'create');
  if (mod.beforeSave) await mod.beforeSave(data, body, 'create');
  if (mod.compute) Object.assign(data, mod.compute(data));
  const r = await query(`INSERT INTO ${q(mod.table)} SET ?`, [data]);
  const id = r.insertId;
  if (mod.autoNo && !data[mod.autoNo.field]) {
    await query(`UPDATE ${q(mod.table)} SET ${q(mod.autoNo.field)} = ? WHERE id = ?`, [mod.autoNo.prefix + String(id).padStart(5, '0'), id]);
  }
  if (mod.afterCreate) await mod.afterCreate(id, data);
  await logActivity(ctx, 'create', key, id, `Created ${key} #${id}`);
  return fetchOne(mod, id);
}

export async function updateRow(key, ctx, id, body) {
  const mod = findModule(key, ctx);
  assertWritable(mod);
  const [existing] = await query(`SELECT * FROM ${q(mod.table)} WHERE id = ?`, [id]);
  if (!existing) throw httpError(404, 'Record not found');
  const data = pick(mod, body);
  checkRequired(mod, data, 'update');
  if (mod.beforeSave) await mod.beforeSave(data, body, 'update');
  if (mod.compute) Object.assign(data, mod.compute({ ...existing, ...data }));
  if (Object.keys(data).length) await query(`UPDATE ${q(mod.table)} SET ? WHERE id = ?`, [data, id]);
  await logActivity(ctx, 'update', key, id, `Updated ${key} #${id}`);
  return fetchOne(mod, id);
}

async function deleteOne(ctx, key, mod, id) {
  const [row] = await query(`SELECT * FROM ${q(mod.table)} WHERE id = ?`, [id]);
  if (!row) return false;
  if (mod.beforeDelete) await mod.beforeDelete(row);
  await query(`DELETE FROM ${q(mod.table)} WHERE id = ?`, [id]);
  await logActivity(ctx, 'delete', key, id, `Deleted ${key} #${id}`);
  return true;
}

export async function deleteRow(key, ctx, id) {
  const mod = findModule(key, ctx);
  if (mod.readOnly) throw httpError(405, 'Read-only module');
  if (!(await deleteOne(ctx, key, mod, Number(id)))) throw httpError(404, 'Record not found');
  return { success: true };
}

export async function bulkDelete(key, ctx, body) {
  const mod = findModule(key, ctx);
  if (mod.readOnly) throw httpError(405, 'Read-only module');
  let deleted = 0;
  for (const id of parseIds(body.ids)) if (await deleteOne(ctx, key, mod, id)) deleted++;
  return { success: true, deleted };
}

export async function bulkStatus(key, ctx, body) {
  const mod = findModule(key, ctx);
  if (mod.readOnly) throw httpError(405, 'Read-only module');
  if (!mod.fields.includes('status')) throw httpError(400, 'This module has no status');
  const ids = parseIds(body.ids);
  const status = String(body.status || '').slice(0, 20);
  if (!status) throw httpError(400, 'Status is required');
  const r = await query(`UPDATE ${q(mod.table)} SET status = ? WHERE id IN (?)`, [status, ids]);
  await logActivity(ctx, 'update', key, null, `Bulk status "${status}" on ${ids.length} records`);
  return { success: true, updated: r.affectedRows };
}
