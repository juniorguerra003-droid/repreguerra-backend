import { z } from 'zod';

const optionalImageOrPath = z
  .string()
  .refine(
    (val) => val === '' || val.startsWith('/uploads/') || /^https?:\/\/.+/.test(val),
    'URL o ruta de imagen inválida'
  )
  .optional()
  .nullable();

export const createBrandSchema = z.object({
  body: z.object({
    nombre: z.string().min(2, 'El nombre debe tener al menos 2 caracteres'),
    logo_url: optionalImageOrPath,
  }),
});

export const updateBrandSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID inválido'),
  }),
  body: z.object({
    nombre: z.string().min(2, 'El nombre debe tener al menos 2 caracteres').optional(),
    logo_url: optionalImageOrPath,
    estado: z.boolean().optional(),
  }),
});
