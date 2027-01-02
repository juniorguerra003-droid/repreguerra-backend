import { z } from 'zod';

const isSafeImageOrPath = (val: string) =>
  val.startsWith('https://') ||
  val.startsWith('/uploads/') ||
  (process.env.NODE_ENV !== 'production' && val.startsWith('http://localhost:'));

const isSafeHref = (val: string) =>
  val.startsWith('/') || val.startsWith('https://');

export const createBannerSchema = z.object({
  body: z.object({
    titulo: z.string().trim().min(2, 'El título es obligatorio').max(140),
    imagen_url: z
      .string()
      .trim()
      .max(600)
      .refine(isSafeImageOrPath, 'La URL de imagen debe usar HTTPS o ruta local /uploads/'),
    enlace_opcional: z
      .string()
      .trim()
      .max(400)
      .refine(isSafeHref, 'El enlace solo puede ser una ruta interna (/...) o HTTPS')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((v) => (v ? v : null)),
    orden: z.coerce.number().int().min(0).max(999).optional().default(0),
  }),
});

export const updateBannerSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID de banner inválido'),
  }),
  body: z.object({
    titulo: z.string().trim().min(2).max(140).optional(),
    activo: z.boolean().optional(),
    enlace_opcional: z
      .string()
      .trim()
      .max(400)
      .refine(isSafeHref, 'El enlace solo puede ser una ruta interna (/...) o HTTPS')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((v) => (v === undefined ? undefined : v ? v : null)),
    orden: z.coerce.number().int().min(0).max(999).optional(),
  }),
});

export const bannerIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID de banner inválido'),
  }),
});
