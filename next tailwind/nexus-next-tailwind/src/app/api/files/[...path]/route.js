// GET /api/files/... – serves files saved in ./uploads (images, attachments)
import fs from 'node:fs/promises';
import path from 'node:path';
import { UPLOAD_ROOT } from '@/server/files.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.txt': 'text/plain; charset=utf-8', '.csv': 'text/csv; charset=utf-8' };

export async function GET(_req, ctx) {
  const parts = (await ctx.params).path || [];
  const full = path.resolve(UPLOAD_ROOT, ...parts);
  if (!full.startsWith(UPLOAD_ROOT + path.sep)) return new Response('Not found', { status: 404 }); // block ../ tricks
  try {
    const data = await fs.readFile(full);
    const type = TYPES[path.extname(full).toLowerCase()] || 'application/octet-stream';
    const inline = type.startsWith('image/') && type !== 'image/svg+xml';
    return new Response(data, { headers: {
      'Content-Type': type, 'Cache-Control': 'public, max-age=604800', 'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `${inline || type === 'application/pdf' ? 'inline' : 'attachment'}; filename="${encodeURIComponent(path.basename(full))}"`,
    } });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
