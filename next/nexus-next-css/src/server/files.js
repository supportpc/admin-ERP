// Saves uploaded files to ./uploads and builds their public URL (/api/files/...)
import fs from 'node:fs/promises';
import path from 'node:path';
import { httpError } from './http.js';

export const UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads');
const safeName = (n) => `${Date.now()}-${String(n || 'file').replace(/[^a-zA-Z0-9._-]/g, '_')}`;

/** Save a Web File (from request.formData()) into uploads/<folder>. Returns { url, path, file_name, mime, size } */
export async function saveFile(file, folder, { maxSize = 5 * 1024 * 1024, allow } = {}) {
  if (!file || typeof file === 'string') throw httpError(400, 'No file uploaded');
  if (file.size > maxSize) throw httpError(413, 'File is too large');
  if (allow && !allow.test(file.type)) throw httpError(400, 'This file type is not allowed');
  const dir = path.join(UPLOAD_ROOT, folder);
  await fs.mkdir(dir, { recursive: true });
  const name = safeName(file.name);
  const full = path.join(dir, name);
  await fs.writeFile(full, Buffer.from(await file.arrayBuffer()));
  const rel = path.relative(UPLOAD_ROOT, full).split(path.sep).join('/');
  return { url: `/api/files/${rel}`, path: full, file_name: file.name, mime: file.type, size: file.size };
}

export const currentFolder = () => {
  const d = new Date();
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}`;
};
