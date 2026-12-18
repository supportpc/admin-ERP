// POST /api/media/upload  (multipart "file") → { url, file_name, mime, size }
import { api, json, getAuth } from '@/server/api.js';
import { saveFile, currentFolder } from '@/server/files.js';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = api(async (req) => {
  getAuth(req);
  const form = await req.formData();
  const { path: _p, ...file } = await saveFile(form.get('file'), currentFolder(), {
    maxSize: 5 * 1024 * 1024, allow: /^(image\/(png|jpe?g|gif|webp|svg\+xml)|application\/pdf)$/,
  });
  return json(file, 201);
});
