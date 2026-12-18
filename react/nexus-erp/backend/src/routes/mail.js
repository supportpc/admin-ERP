/**
 * MAILBOX  →  /api/mail   (Gmail-like)
 * GET    /?folder=inbox|starred|sent|drafts|archive|spam|trash&search&page&limit&unread=1
 * GET    /counts
 * GET    /:id                      (marks as read)
 * POST   /send                     multipart: to, cc, bcc, subject, html, draft_id, in_reply_to, attachments[]
 * POST   /draft                    { id?, to, cc, bcc, subject, html }
 * PATCH  /:id                      { is_read, is_starred, folder, labels }
 * POST   /bulk                     { ids, action: read|unread|star|unstar|archive|spam|inbox|trash|delete }
 * DELETE /:id                      move to trash (or delete forever if already in trash)
 * POST   /sync                     pull latest mails from Gmail IMAP
 */
import { Router } from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import { query } from '../db.js';
import { ah, httpError, parseIds } from '../utils/http.js';
import { sendMail, fetchInbox, imapEnabled, smtpEnabled, htmlToText, fromAddress } from '../services/mailer.js';

const router = Router();
const FOLDERS = ['inbox', 'sent', 'drafts', 'archive', 'spam', 'trash'];
const UPLOAD_DIR = path.resolve('uploads', 'mail');
const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
const fileUrl = (req, name) => `${process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`}/uploads/mail/${name}`;

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _f, cb) => { fs.mkdirSync(UPLOAD_DIR, { recursive: true }); cb(null, UPLOAD_DIR); },
    filename: (_req, f, cb) => cb(null, `${Date.now()}-${f.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`),
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 10 },
});

router.get('/', ah(async (req, res) => {
  const folder = String(req.query.folder || 'inbox');
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
  const where = [];
  const params = [];

  if (folder === 'starred') where.push("is_starred = 1 AND folder <> 'trash'");
  else if (FOLDERS.includes(folder)) { where.push('folder = ?'); params.push(folder); }
  else throw httpError(400, 'Unknown folder');

  if (req.query.unread === '1') where.push('is_read = 0');
  const s = String(req.query.search || '').trim();
  if (s) {
    where.push('(subject LIKE ? OR from_email LIKE ? OR from_name LIKE ? OR to_emails LIKE ? OR body_text LIKE ?)');
    params.push(...Array(5).fill(`%${s}%`));
  }
  const w = `WHERE ${where.join(' AND ')}`;
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM emails ${w}`, params);
  const rows = await query(
    `SELECT id, folder, from_name, from_email, to_emails, cc, subject, LEFT(body_text, 180) AS snippet,
            is_read, is_starred, has_attachments, labels, COALESCE(sent_at, created_at) AS date
     FROM emails ${w} ORDER BY date DESC, id DESC LIMIT ? OFFSET ?`, [...params, limit, (page - 1) * limit]);
  res.json({ rows, total, page, limit });
}));

router.get('/counts', ah(async (_req, res) => {
  const rows = await query('SELECT folder, SUM(is_read = 0) AS unread, COUNT(*) AS total FROM emails GROUP BY folder');
  const [{ starred }] = await query("SELECT COUNT(*) AS starred FROM emails WHERE is_starred = 1 AND folder <> 'trash'");
  const by = Object.fromEntries(rows.map((r) => [r.folder, r]));
  res.json({
    inbox: Number(by.inbox?.unread || 0), spam: Number(by.spam?.unread || 0), drafts: Number(by.drafts?.total || 0),
    starred: Number(starred || 0), smtp: smtpEnabled(), imap: imapEnabled(),
  });
}));

router.get('/:id', ah(async (req, res) => {
  const [mail] = await query('SELECT * FROM emails WHERE id = ?', [req.params.id]);
  if (!mail) throw httpError(404, 'Email not found');
  if (!mail.is_read) { await query('UPDATE emails SET is_read = 1 WHERE id = ?', [mail.id]); mail.is_read = 1; }
  mail.attachments = await query('SELECT id, filename, url, mime, size FROM email_attachments WHERE email_id = ?', [mail.id]);
  res.json(mail);
}));

router.post('/send', upload.array('attachments', 10), ah(async (req, res) => {
  const { to, cc, bcc, subject = '(no subject)', html = '', draft_id, in_reply_to } = req.body;
  if (!to || !String(to).trim()) throw httpError(400, 'Please add at least one recipient');
  const files = req.files || [];
  const text = htmlToText(html);

  let result;
  try {
    result = await sendMail({ to, cc, bcc, subject, html, text, inReplyTo: in_reply_to,
      attachments: files.map((f) => ({ filename: f.originalname, path: f.path })) });
  } catch (e) {
    throw httpError(502, `Email could not be sent: ${e.message}`);
  }

  const row = {
    owner_id: req.user?.id || null, folder: 'sent', message_id: result.messageId, in_reply_to: in_reply_to || null,
    from_name: process.env.MAIL_FROM_NAME || req.user?.name || null, from_email: fromAddress() || req.user?.email || null,
    to_emails: to, cc: cc || null, bcc: bcc || null, subject, body_html: html, body_text: text,
    is_read: 1, has_attachments: files.length ? 1 : 0, sent_at: now(),
  };
  let id = Number(draft_id) || null;
  if (id) await query("UPDATE emails SET ? WHERE id = ? AND folder = 'drafts'", [row, id]);
  else id = (await query('INSERT INTO emails SET ?', [row])).insertId;

  for (const f of files) {
    await query('INSERT INTO email_attachments SET ?', [{ email_id: id, filename: f.originalname, url: fileUrl(req, f.filename), mime: f.mimetype, size: f.size }]);
  }
  res.status(201).json({ id, smtp: !result.skipped });
}));

router.post('/draft', ah(async (req, res) => {
  const { id, to, cc, bcc, subject, html } = req.body;
  const row = { owner_id: req.user?.id || null, folder: 'drafts', to_emails: to || null, cc: cc || null, bcc: bcc || null,
    subject: subject || null, body_html: html || null, body_text: htmlToText(html || ''), is_read: 1,
    from_email: fromAddress() || req.user?.email || null, from_name: req.user?.name || null };
  let draftId = Number(id) || null;
  if (draftId) await query("UPDATE emails SET ? WHERE id = ? AND folder = 'drafts'", [row, draftId]);
  else draftId = (await query('INSERT INTO emails SET ?', [row])).insertId;
  res.json({ id: draftId });
}));

router.patch('/:id', ah(async (req, res) => {
  const patch = {};
  if ('is_read' in req.body) patch.is_read = req.body.is_read ? 1 : 0;
  if ('is_starred' in req.body) patch.is_starred = req.body.is_starred ? 1 : 0;
  if ('labels' in req.body) patch.labels = req.body.labels || null;
  if ('folder' in req.body) {
    if (!FOLDERS.includes(req.body.folder)) throw httpError(400, 'Unknown folder');
    patch.folder = req.body.folder;
  }
  if (!Object.keys(patch).length) throw httpError(400, 'Nothing to update');
  await query('UPDATE emails SET ? WHERE id = ?', [patch, req.params.id]);
  res.json({ success: true });
}));

async function trashOrDelete(ids) {
  await query("DELETE FROM emails WHERE id IN (?) AND folder = 'trash'", [ids]);
  await query("UPDATE emails SET folder = 'trash' WHERE id IN (?)", [ids]);
}

router.post('/bulk', ah(async (req, res) => {
  const ids = parseIds(req.body.ids);
  const action = String(req.body.action || '');
  const map = {
    read: ['is_read', 1], unread: ['is_read', 0], star: ['is_starred', 1], unstar: ['is_starred', 0],
    archive: ['folder', 'archive'], spam: ['folder', 'spam'], inbox: ['folder', 'inbox'],
  };
  if (action === 'trash' || action === 'delete') await trashOrDelete(ids);
  else if (map[action]) await query(`UPDATE emails SET ${map[action][0]} = ? WHERE id IN (?)`, [map[action][1], ids]);
  else throw httpError(400, 'Unknown action');
  res.json({ success: true });
}));

router.delete('/:id', ah(async (req, res) => {
  await trashOrDelete([Number(req.params.id)]);
  res.json({ success: true });
}));

router.post('/sync', ah(async (req, res) => {
  if (!imapEnabled()) throw httpError(400, 'Gmail IMAP is not configured. Add SMTP_USER / SMTP_PASS (App Password) in backend .env');
  const list = await fetchInbox({ limit: Math.min(200, Number(req.body?.limit) || 50) });
  let imported = 0;
  for (const m of list) {
    const r = await query('INSERT IGNORE INTO emails SET ?', [{ ...m, folder: 'inbox', owner_id: req.user?.id || null }]);
    imported += r.affectedRows;
  }
  res.json({ success: true, fetched: list.length, imported });
}));

export default router;
