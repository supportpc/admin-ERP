/**
 * GENERIC CRUD ROUTER  →  /api/m/:module
 * ----------------------------------------------------------------------
 * GET    /api/m/:module                ?page&limit&search&sort&order&from&to&<filter>=a,b
 * GET    /api/m/:module/options        [{id,label}] for dropdowns
 * GET    /api/m/:module/:id
 * POST   /api/m/:module
 * PUT    /api/m/:module/:id
 * DELETE /api/m/:module/:id
 * POST   /api/m/:module/bulk-delete    { ids:[] }
 * POST   /api/m/:module/bulk-status    { ids:[], status }
 * All table / column names come from modules.js (whitelist).
 */
import { Router } from 'express';
import { query } from '../db.js';
import { MODULES, labelSqlFor } from '../modules.js';
import { logActivity } from '../utils/activity.js';
import { ah, httpError, parseIds } from '../utils/http.js';

const router = Router();
const q = (name) => '`' + name + '`';
const SYSTEM_SORT = ['id', 'created_at', 'updated_at'];

/* ---------- helpers ---------- */
function findModule(req, { checkAdmin = true } = {}) {
  const mod = MODULES[req.params.module];
  if (!mod) throw httpError(404, `Unknown module "${req.params.module}"`);
  if (checkAdmin && mod.adminOnly && req.user?.role !== 'admin') throw httpError(403, 'Admin access required');
  return mod;
}

function assertWritable(mod) {
  if (mod.readOnly || mod.noWrite) throw httpError(405, 'This module cannot be edited from here');
}

/** Builds SELECT columns + LEFT JOINs for relations (adds <field>_label). */
function selectParts(mod) {
  const cols = ['t.*'];
  const joins = [];
  const labelExpr = {};
  Object.entries(mod.relations || {}).forEach(([field, table], i) => {
    const alias = `r${i}`;
    const label = labelSqlFor(table).replaceAll('{a}', alias);
    joins.push(`LEFT JOIN ${q(table)} ${alias} ON ${alias}.id = t.${q(field)}`);
    cols.push(`${label} AS ${q(field + '_label')}`);
    labelExpr[field] = label;
  });
  return { cols: cols.join(', '), joins: joins.join(' '), labelExpr };
}

function clean(mod, row) {
  if (row && mod.hidden) for (const h of mod.hidden) delete row[h];
  return row;
}

/** Keep only whitelisted fields; '' → NULL; objects → JSON text. */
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

async function deleteOne(req, mod, id) {
  const [row] = await query(`SELECT * FROM ${q(mod.table)} WHERE id = ?`, [id]);
  if (!row) return false;
  if (mod.beforeDelete) await mod.beforeDelete(row);
  await query(`DELETE FROM ${q(mod.table)} WHERE id = ?`, [id]);
  await logActivity(req, 'delete', req.params.module, id, `Deleted ${req.params.module} #${id}`);
  return true;
}

/* ---------- LIST ---------- */
router.get('/:module', ah(async (req, res) => {
  const mod = findModule(req);
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(5000, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const { cols, joins, labelExpr } = selectParts(mod);

  const where = [];
  const params = [];

  const search = String(req.query.search || '').trim();
  if (search) {
    const parts = (mod.search || []).map((f) => `t.${q(f)} LIKE ?`);
    (mod.searchRel || []).forEach((f) => labelExpr[f] && parts.push(`${labelExpr[f]} LIKE ?`));
    if (parts.length) {
      where.push(`(${parts.join(' OR ')})`);
      parts.forEach(() => params.push(`%${search}%`));
    }
  }

  for (const f of mod.filters || []) {
    const v = req.query[f];
    if (v === undefined || v === '') continue;
    const values = String(v).split(',').slice(0, 50);
    where.push(`t.${q(f)} IN (${values.map(() => '?').join(',')})`);
    params.push(...values);
  }

  if (mod.dateField) {
    if (req.query.from) { where.push(`DATE(t.${q(mod.dateField)}) >= ?`); params.push(req.query.from); }
    if (req.query.to) { where.push(`DATE(t.${q(mod.dateField)}) <= ?`); params.push(req.query.to); }
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  // Sorting: own columns, system columns or a relation label ("customer_id_label")
  let orderBy = 't.`id`';
  const sort = String(req.query.sort || 'id');
  if ([...SYSTEM_SORT, ...mod.fields].includes(sort)) orderBy = `t.${q(sort)}`;
  else if (sort.endsWith('_label') && mod.relations?.[sort.slice(0, -6)]) orderBy = q(sort);
  const order = String(req.query.order).toLowerCase() === 'asc' ? 'ASC' : 'DESC';

  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM ${q(mod.table)} t ${joins} ${whereSql}`, params);
  const rows = await query(
    `SELECT ${cols} FROM ${q(mod.table)} t ${joins} ${whereSql} ORDER BY ${orderBy} ${order}, t.id DESC LIMIT ? OFFSET ?`,
    [...params, limit, (page - 1) * limit]
  );
  res.json({ rows: rows.map((r) => clean(mod, r)), total, page, limit });
}));

/* ---------- OPTIONS (dropdowns) – no admin check, only id + label ---------- */
router.get('/:module/options', ah(async (req, res) => {
  const mod = findModule(req, { checkAdmin: false });
  const label = labelSqlFor(mod.table).replaceAll('{a}', 't');
  const rows = await query(`SELECT t.id, ${label} AS label FROM ${q(mod.table)} t ORDER BY label ASC LIMIT 5000`);
  res.json(rows);
}));

/* ---------- GET ONE ---------- */
router.get('/:module/:id', ah(async (req, res) => {
  const mod = findModule(req);
  const row = await fetchOne(mod, req.params.id);
  if (!row) throw httpError(404, 'Record not found');
  res.json(row);
}));

/* ---------- CREATE ---------- */
router.post('/:module', ah(async (req, res) => {
  const mod = findModule(req);
  assertWritable(mod);
  const data = pick(mod, req.body);
  checkRequired(mod, data, 'create');
  if (mod.beforeSave) await mod.beforeSave(data, req.body, 'create');
  if (mod.compute) Object.assign(data, mod.compute(data));

  const result = await query(`INSERT INTO ${q(mod.table)} SET ?`, [data]);
  const id = result.insertId;

  if (mod.autoNo && !data[mod.autoNo.field]) {
    await query(`UPDATE ${q(mod.table)} SET ${q(mod.autoNo.field)} = ? WHERE id = ?`,
      [mod.autoNo.prefix + String(id).padStart(5, '0'), id]);
  }
  if (mod.afterCreate) await mod.afterCreate(id, data);
  await logActivity(req, 'create', req.params.module, id, `Created ${req.params.module} #${id}`);
  res.status(201).json(await fetchOne(mod, id));
}));

/* ---------- UPDATE ---------- */
router.put('/:module/:id', ah(async (req, res) => {
  const mod = findModule(req);
  assertWritable(mod);
  const id = Number(req.params.id);
  const [existing] = await query(`SELECT * FROM ${q(mod.table)} WHERE id = ?`, [id]);
  if (!existing) throw httpError(404, 'Record not found');

  const data = pick(mod, req.body);
  checkRequired(mod, data, 'update');
  if (mod.beforeSave) await mod.beforeSave(data, req.body, 'update');
  if (mod.compute) Object.assign(data, mod.compute({ ...existing, ...data }));
  if (Object.keys(data).length) await query(`UPDATE ${q(mod.table)} SET ? WHERE id = ?`, [data, id]);

  await logActivity(req, 'update', req.params.module, id, `Updated ${req.params.module} #${id}`);
  res.json(await fetchOne(mod, id));
}));

/* ---------- DELETE ---------- */
router.delete('/:module/:id', ah(async (req, res) => {
  const mod = findModule(req);
  if (mod.readOnly) throw httpError(405, 'Read-only module');
  const ok = await deleteOne(req, mod, Number(req.params.id));
  if (!ok) throw httpError(404, 'Record not found');
  res.json({ success: true });
}));

/* ---------- BULK ---------- */
router.post('/:module/bulk-delete', ah(async (req, res) => {
  const mod = findModule(req);
  if (mod.readOnly) throw httpError(405, 'Read-only module');
  const ids = parseIds(req.body.ids);
  let deleted = 0;
  for (const id of ids) if (await deleteOne(req, mod, id)) deleted++; // runs hooks per row
  res.json({ success: true, deleted });
}));

router.post('/:module/bulk-status', ah(async (req, res) => {
  const mod = findModule(req);
  if (mod.readOnly) throw httpError(405, 'Read-only module');
  if (!mod.fields.includes('status')) throw httpError(400, 'This module has no status');
  const ids = parseIds(req.body.ids);
  const status = String(req.body.status || '').slice(0, 20);
  if (!status) throw httpError(400, 'Status is required');
  const r = await query(`UPDATE ${q(mod.table)} SET status = ? WHERE id IN (?)`, [status, ids]);
  await logActivity(req, 'update', req.params.module, null, `Bulk status "${status}" on ${ids.length} records`);
  res.json({ success: true, updated: r.affectedRows });
}));

export default router;
