// Mailbox logic (Gmail-style). Send via SMTP, receive via IMAP (see mailer.js).
import { query } from './db.js';
import { httpError, parseIds } from './http.js';
import { sendMail, fetchInbox, imapEnabled, smtpEnabled, htmlToText, fromAddress } from './mailer.js';
import { saveFile } from './files.js';

const FOLDERS = ['inbox', 'sent', 'drafts', 'archive', 'spam', 'trash'];
const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ');

export async function listMail(sp) {
  const folder = String(sp.get('folder') || 'inbox');
  const page = Math.max(1, parseInt(sp.get('page'), 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(sp.get('limit'), 10) || 25));
  const where = [];
  const params = [];
  if (folder === 'starred') where.push("is_starred = 1 AND folder <> 'trash'");
  else if (FOLDERS.includes(folder)) { where.push('folder = ?'); params.push(folder); }
  else throw httpError(400, 'Unknown folder');
  if (sp.get('unread') === '1') where.push('is_read = 0');
  const s = String(sp.get('search') || '').trim();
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
  return { rows, total, page, limit };
}

export async function mailCounts() {
  const rows = await query('SELECT folder, SUM(is_read = 0) AS unread, COUNT(*) AS total FROM emails GROUP BY folder');
  const [{ starred }] = await query("SELECT COUNT(*) AS starred FROM emails WHERE is_starred = 1 AND folder <> 'trash'");
  const by = Object.fromEntries(rows.map((r) => [r.folder, r]));
  return {
    inbox: Number(by.inbox?.unread || 0), spam: Number(by.spam?.unread || 0), drafts: Number(by.drafts?.total || 0),
    starred: Number(starred || 0), smtp: smtpEnabled(), imap: imapEnabled(),
  };
}

export async function getMail(id) {
  const [mail] = await query('SELECT * FROM emails WHERE id = ?', [id]);
  if (!mail) throw httpError(404, 'Email not found');
  if (!mail.is_read) { await query('UPDATE emails SET is_read = 1 WHERE id = ?', [mail.id]); mail.is_read = 1; }
  mail.attachments = await query('SELECT id, filename, url, mime, size FROM email_attachments WHERE email_id = ?', [mail.id]);
  return mail;
}

/** `form` = request.formData() → to, cc, bcc, subject, html, draft_id, in_reply_to, attachments[] */
export async function sendFromForm(ctx, form) {
  const get = (k) => (form.get(k) ? String(form.get(k)) : '');
  const to = get('to');
  if (!to.trim()) throw httpError(400, 'Please add at least one recipient');
  const subject = get('subject') || '(no subject)';
  const html = get('html');
  const files = form.getAll('attachments').filter((f) => f && typeof f !== 'string').slice(0, 10);
  const saved = [];
  for (const f of files) saved.push(await saveFile(f, 'mail', { maxSize: 10 * 1024 * 1024 }));

  let result;
  try {
    result = await sendMail({ to, cc: get('cc'), bcc: get('bcc'), subject, html, text: htmlToText(html), inReplyTo: get('in_reply_to'),
      attachments: saved.map((s) => ({ filename: s.file_name, path: s.path })) });
  } catch (e) {
    throw httpError(502, `Email could not be sent: ${e.message}`);
  }
  const row = {
    owner_id: ctx.user?.id || null, folder: 'sent', message_id: result.messageId, in_reply_to: get('in_reply_to') || null,
    from_name: process.env.MAIL_FROM_NAME || ctx.user?.name || null, from_email: fromAddress() || ctx.user?.email || null,
    to_emails: to, cc: get('cc') || null, bcc: get('bcc') || null, subject, body_html: html, body_text: htmlToText(html),
    is_read: 1, has_attachments: saved.length ? 1 : 0, sent_at: now(),
  };
  let id = Number(get('draft_id')) || null;
  if (id) await query("UPDATE emails SET ? WHERE id = ? AND folder = 'drafts'", [row, id]);
  else id = (await query('INSERT INTO emails SET ?', [row])).insertId;
  for (const s of saved) {
    await query('INSERT INTO email_attachments SET ?', [{ email_id: id, filename: s.file_name, url: s.url, mime: s.mime, size: s.size }]);
  }
  return { id, smtp: !result.skipped };
}

export async function saveDraft(ctx, { id, to, cc, bcc, subject, html }) {
  const row = { owner_id: ctx.user?.id || null, folder: 'drafts', to_emails: to || null, cc: cc || null, bcc: bcc || null,
    subject: subject || null, body_html: html || null, body_text: htmlToText(html || ''), is_read: 1,
    from_email: fromAddress() || ctx.user?.email || null, from_name: ctx.user?.name || null };
  let draftId = Number(id) || null;
  if (draftId) await query("UPDATE emails SET ? WHERE id = ? AND folder = 'drafts'", [row, draftId]);
  else draftId = (await query('INSERT INTO emails SET ?', [row])).insertId;
  return { id: draftId };
}

export async function patchMail(id, body) {
  const patch = {};
  if ('is_read' in body) patch.is_read = body.is_read ? 1 : 0;
  if ('is_starred' in body) patch.is_starred = body.is_starred ? 1 : 0;
  if ('labels' in body) patch.labels = body.labels || null;
  if ('folder' in body) {
    if (!FOLDERS.includes(body.folder)) throw httpError(400, 'Unknown folder');
    patch.folder = body.folder;
  }
  if (!Object.keys(patch).length) throw httpError(400, 'Nothing to update');
  await query('UPDATE emails SET ? WHERE id = ?', [patch, id]);
  return { success: true };
}

export async function trashOrDelete(ids) {
  await query("DELETE FROM emails WHERE id IN (?) AND folder = 'trash'", [ids]);
  await query("UPDATE emails SET folder = 'trash' WHERE id IN (?)", [ids]);
  return { success: true };
}

export async function bulkMail({ ids: rawIds, action }) {
  const ids = parseIds(rawIds);
  const map = { read: ['is_read', 1], unread: ['is_read', 0], star: ['is_starred', 1], unstar: ['is_starred', 0],
    archive: ['folder', 'archive'], spam: ['folder', 'spam'], inbox: ['folder', 'inbox'] };
  if (action === 'trash' || action === 'delete') return trashOrDelete(ids);
  if (!map[action]) throw httpError(400, 'Unknown action');
  await query(`UPDATE emails SET ${map[action][0]} = ? WHERE id IN (?)`, [map[action][1], ids]);
  return { success: true };
}

export async function syncInbox(ctx, limit = 50) {
  if (!imapEnabled()) throw httpError(400, 'Gmail IMAP is not configured. Add SMTP_USER / SMTP_PASS (App Password) in .env.local');
  const list = await fetchInbox({ limit: Math.min(200, Number(limit) || 50) });
  let imported = 0;
  for (const m of list) imported += (await query('INSERT IGNORE INTO emails SET ?', [{ ...m, folder: 'inbox', owner_id: ctx.user?.id || null }])).affectedRows;
  return { success: true, fetched: list.length, imported };
}
