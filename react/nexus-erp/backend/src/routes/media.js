// POST /api/media/upload  (multipart "file") → { url, file_name, mime, size }
// The record itself is saved via the generic /api/m/media endpoint when needed.
import { Router } from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import { ah, httpError } from '../utils/http.js';

const router = Router();
const ALLOWED = /^(image\/(png|jpe?g|gif|webp|svg\+xml)|application\/pdf)$/;

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _f, cb) => {
      const d = new Date();
      const dir = path.resolve('uploads', String(d.getFullYear()), String(d.getMonth() + 1).padStart(2, '0'));
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (_req, f, cb) => cb(null, `${Date.now()}-${f.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, f, cb) => (ALLOWED.test(f.mimetype) ? cb(null, true) : cb(httpError(400, 'Only images or PDF files are allowed'))),
});

router.post('/upload', upload.single('file'), ah(async (req, res) => {
  if (!req.file) throw httpError(400, 'No file uploaded');
  const rel = path.relative(path.resolve('uploads'), req.file.path).split(path.sep).join('/');
  const base = process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`;
  res.status(201).json({ url: `${base}/uploads/${rel}`, file_name: req.file.originalname, mime: req.file.mimetype, size: req.file.size });
}));

export default router;
