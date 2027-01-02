import { z } from 'zod';

const roleEnum = z.enum(['SUPER_ADMIN', 'VENDEDOR', 'ALMACEN', 'CLIENTE']);
const docTypeEnum = z.enum(['DNI', 'RUC']);

export const createAdminUserSchema = z.object({
  body: z.object({
    nombre_completo: z.string().trim().min(3, 'El nombre debe tener al menos 3 caracteres').max(150),
    tipo_documento: docTypeEnum,
    num_documento: z.string().trim().regex(/^\d{8,12}$/, 'Número de documento inválido'),
    email: z.string().trim().toLowerCase().email('Correo electrónico inválido').max(150),
    password: z
      .string()
      .min(10, 'La contraseña debe tener al menos 10 caracteres')
      .max(128, 'Contraseña demasiado larga'),
    telefono: z.string().trim().max(25).optional().nullable(),
    rol: roleEnum,
    activo: z.boolean().optional(),
  }),
});

export const updateAdminUserSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID de usuario inválido'),
  }),
  body: z.object({
    nombre_completo: z.string().trim().min(3, 'El nombre debe tener al menos 3 caracteres').max(150).optional(),
    tipo_documento: docTypeEnum.optional(),
    num_documento: z.string().trim().regex(/^\d{8,12}$/, 'Número de documento inválido').optional(),
    telefono: z.string().trim().max(25).optional().nullable(),
    rol: roleEnum.optional(),
    activo: z.boolean().optional(),
    password: z
      .string()
      .min(10, 'La nueva contraseña debe tener al menos 10 caracteres')
      .max(128, 'Contraseña demasiado larga')
      .optional()
      .or(z.literal('')),
  }),
});
