/**
 * Gmail integration
 *  - SEND    : nodemailer over SMTP (smtp.gmail.com:465) with an App Password
 *  - RECEIVE : imapflow over IMAP (imap.gmail.com:993), parsed with mailparser
 * If SMTP is not configured, mails are still saved in the "Sent" folder
 * (handy for local development) and the API reports smtp:false.
 */
import nodemailer from 'nodemailer';
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';

const env = (k, d = '') => process.env[k] ?? d;

export const smtpEnabled = () => Boolean(env('SMTP_USER') && env('SMTP_PASS'));
export const imapEnabled = () => Boolean((env('IMAP_USER') || env('SMTP_USER')) && (env('IMAP_PASS') || env('SMTP_PASS')));
export const fromAddress = () => env('SMTP_USER');

let transporter;
function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env('SMTP_HOST', 'smtp.gmail.com'),
      port: Number(env('SMTP_PORT', 465)),
      secure: env('SMTP_SECURE', 'true') === 'true',
      auth: { user: env('SMTP_USER'), pass: env('SMTP_PASS') },
    });
  }
  return transporter;
}

/** Send an email. Returns { messageId, skipped }. */
export async function sendMail({ to, cc, bcc, subject, html, text, attachments = [], inReplyTo }) {
  if (!smtpEnabled()) return { messageId: null, skipped: true };
  const info = await getTransporter().sendMail({
    from: `"${env('MAIL_FROM_NAME', 'Nexus ERP')}" <${env('SMTP_USER')}>`,
    to, cc: cc || undefined, bcc: bcc || undefined,
    subject, html, text, attachments,
    inReplyTo: inReplyTo || undefined,
    references: inReplyTo || undefined,
  });
  return { messageId: info.messageId, skipped: false };
}

/** Fetch the latest `limit` messages from INBOX. */
export async function fetchInbox({ limit = 50 } = {}) {
  const client = new ImapFlow({
    host: env('IMAP_HOST', 'imap.gmail.com'),
    port: Number(env('IMAP_PORT', 993)),
    secure: true,
    auth: { user: env('IMAP_USER') || env('SMTP_USER'), pass: env('IMAP_PASS') || env('SMTP_PASS') },
    logger: false,
  });
  const messages = [];
  await client.connect();
  const lock = await client.getMailboxLock('INBOX');
  try {
    const total = client.mailbox.exists || 0;
    if (total > 0) {
      const start = Math.max(1, total - limit + 1);
      for await (const msg of client.fetch(`${start}:*`, { source: true, flags: true, uid: true })) {
        const p = await simpleParser(msg.source);
        const from = p.from?.value?.[0] || {};
        messages.push({
          message_id: p.messageId || `imap-${msg.uid}@${env('IMAP_HOST', 'imap.gmail.com')}`,
          in_reply_to: p.inReplyTo || null,
          from_name: from.name || null,
          from_email: from.address || null,
          to_emails: p.to?.text || null,
          cc: p.cc?.text || null,
          subject: p.subject || '(no subject)',
          body_html: p.html || (p.textAsHtml ?? null),
          body_text: p.text || null,
          is_read: msg.flags?.has('\\Seen') ? 1 : 0,
          is_starred: msg.flags?.has('\\Flagged') ? 1 : 0,
          has_attachments: p.attachments?.length ? 1 : 0,
          sent_at: (p.date || new Date()).toISOString().slice(0, 19).replace('T', ' '),
        });
      }
    }
  } finally {
    lock.release();
    await client.logout().catch(() => {});
  }
  return messages;
}

/** Very small HTML → text helper for snippets / search. */
export const htmlToText = (html = '') =>
  String(html).replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n').trim();
