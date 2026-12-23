import { z } from 'zod';

const roleEnum = z.enum(['SUPER_ADMIN', 'VENDEDOR', 'ALMACEN', 'CLIENTE']);
const docTypeEnum = z.enum(['DNI', 'RUC']);

export const createAdminUserSchema = z.object({
  body: z.object({
    nombre_completo: z.string().min(3, 'El nombre debe tener al menos 3 caracteres'),
    tipo_documento: docTypeEnum,
    num_documento: z.string().min(8, 'Número de documento inválido'),
    email: z.string().email('Correo electrónico inválido'),
    password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
    telefono: z.string().optional().nullable(),
    rol: roleEnum,
    activo: z.boolean().optional(),
  }),
});

export const updateAdminUserSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID de usuario inválido'),
  }),
  body: z.object({
    nombre_completo: z.string().min(3, 'El nombre debe tener al menos 3 caracteres').optional(),
    tipo_documento: docTypeEnum.optional(),
    num_documento: z.string().min(8, 'Número de documento inválido').optional(),
    telefono: z.string().optional().nullable(),
    rol: roleEnum.optional(),
    activo: z.boolean().optional(),
    password: z
      .string()
      .min(6, 'La nueva contraseña debe tener al menos 6 caracteres')
      .optional()
      .or(z.literal('')),
  }),
});
