import { z } from 'zod';

export const registerSchema = z.object({
  body: z.object({
    nombre_completo: z.string().trim().min(3, 'El nombre debe tener al menos 3 caracteres').max(150),
    tipo_documento: z.enum(['DNI', 'RUC']),
    num_documento: z
      .string()
      .trim()
      .regex(/^\d{8,12}$/, 'El número de documento debe contener entre 8 y 12 dígitos'),
    email: z.string().trim().toLowerCase().email('Email inválido').max(150),
    password: z
      .string()
      .min(10, 'La contraseña debe tener al menos 10 caracteres')
      .max(128, 'Contraseña demasiado larga'),
    telefono: z.string().trim().max(25).optional(),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().toLowerCase().email('Email inválido').max(150),
    password: z.string().min(1, 'La contraseña es obligatoria').max(128),
  }),
});

export const updateProfileSchema = z.object({
  body: z.object({
    nombre_completo: z.string().trim().min(3, 'El nombre debe tener al menos 3 caracteres').max(150).optional(),
    tipo_documento: z.enum(['DNI', 'RUC']).optional(),
    num_documento: z
      .string()
      .trim()
      .regex(/^\d{8,12}$/, 'Número de documento inválido')
      .optional(),
    telefono: z.string().trim().max(25).optional().nullable(),
    direccion_defecto: z.string().trim().max(300).optional().nullable(),
    distrito_ciudad: z.string().trim().max(120).optional().nullable(),
    referencia_envio: z.string().trim().max(250).optional().nullable(),
    mapa_lat: z.number().min(-90).max(90).optional().nullable(),
    mapa_lng: z.number().min(-180).max(180).optional().nullable(),
  }),
});

export const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1, 'Debes ingresar tu contraseña actual').max(128),
    newPassword: z
      .string()
      .min(10, 'La nueva contraseña debe tener al menos 10 caracteres')
      .max(128, 'Contraseña demasiado larga'),
  }),
});
