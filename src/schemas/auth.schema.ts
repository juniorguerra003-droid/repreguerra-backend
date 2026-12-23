import { z } from 'zod';

export const registerSchema = z.object({
  body: z.object({
    nombre_completo: z.string().min(3, 'El nombre debe tener al menos 3 caracteres'),
    tipo_documento: z.enum(['DNI', 'RUC']),
    num_documento: z.string().min(8, 'Documento inválido'),
    email: z.string().email('Email inválido'),
    password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
    telefono: z.string().optional(),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().email('Email inválido'),
    password: z.string().min(1, 'La contraseña es obligatoria'),
  }),
});

export const updateProfileSchema = z.object({
  body: z.object({
    nombre_completo: z.string().min(3, 'El nombre debe tener al menos 3 caracteres').optional(),
    tipo_documento: z.enum(['DNI', 'RUC']).optional(),
    num_documento: z.string().min(8, 'Número de documento inválido').optional(),
    telefono: z.string().optional().nullable(),
    direccion_defecto: z.string().optional().nullable(),
    distrito_ciudad: z.string().optional().nullable(),
    referencia_envio: z.string().optional().nullable(),
    mapa_lat: z.number().min(-90).max(90).optional().nullable(),
    mapa_lng: z.number().min(-180).max(180).optional().nullable(),
  }),
});

export const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1, 'Debes ingresar tu contraseña actual'),
    newPassword: z.string().min(6, 'La nueva contraseña debe tener al menos 6 caracteres'),
  }),
});
