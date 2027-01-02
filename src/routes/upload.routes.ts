import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { authenticate, requireRole } from '../middlewares/authMiddleware';

const router = Router();

const uploadDir = path.join(__dirname, '../../public/uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Memoria para validar firma binaria (magic bytes) antes de escribir a disco o Supabase
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 5 },
});

function detectSafeImageFormat(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  // GIF: GIF87a / GIF89a
  if (
    buf[0] === 0x47 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x38 &&
    (buf[4] === 0x37 || buf[4] === 0x39) &&
    buf[5] === 0x61
  ) {
    return { ext: 'gif', mime: 'image/gif' };
  }
  // WEBP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }

  // SVG bloqueado intencionalmente para prevenir XSS almacenado
  return null;
}

const ALLOWED_BUCKETS = new Set(['banners', 'publicidad', 'productos']);

router.post(
  '/',
  authenticate,
  requireRole(['SUPER_ADMIN', 'VENDEDOR', 'ALMACEN']),
  upload.single('image'),
  async (req: Request, res: Response) => {
    try {
      if (!req.file || !req.file.buffer) {
        return res.status(400).json({ success: false, message: 'No se envió ninguna imagen' });
      }

      const detected = detectSafeImageFormat(req.file.buffer);
      if (!detected) {
        return res.status(400).json({
          success: false,
          message: 'Formato no permitido. Solo se aceptan imágenes reales JPG, PNG, WEBP o GIF (SVG bloqueado por seguridad).',
        });
      }

      const randomId = crypto.randomBytes(10).toString('hex');
      const filename = `img-${Date.now()}-${randomId}.${detected.ext}`;

      const requestedBucket = String(req.query.bucket || '').trim();
      const supabaseUrl = process.env.SUPABASE_URL?.trim().replace(/\/$/, '');
      const supabaseKey = (
        process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY
      )?.trim();

      // Si se solicita un bucket de Supabase y las credenciales están en el servidor, subir desde backend (sin exponer claves al navegador)
      if (requestedBucket && ALLOWED_BUCKETS.has(requestedBucket) && supabaseUrl && supabaseKey) {
        const uploadEndpoint = `${supabaseUrl}/storage/v1/object/${requestedBucket}/${filename}`;
        const supaRes = await fetch(uploadEndpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${supabaseKey}`,
            apikey: supabaseKey,
            'Content-Type': detected.mime,
            'x-upsert': 'false',
          },
          body: new Uint8Array(req.file.buffer),
        });

        if (supaRes.ok) {
          const publicUrl = `${supabaseUrl}/storage/v1/object/public/${requestedBucket}/${filename}`;
          return res.status(201).json({ success: true, url: publicUrl });
        }
      }

      // Respaldo seguro en disco local con nombre aleatorio limpio
      const safeTarget = path.join(uploadDir, filename);
      await fs.promises.writeFile(safeTarget, req.file.buffer);

      return res.status(201).json({ success: true, url: `/uploads/${filename}` });
    } catch {
      return res.status(500).json({ success: false, message: 'Error al procesar la imagen' });
    }
  }
);

export default router;
