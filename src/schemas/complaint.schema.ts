import { z } from 'zod';

export const createComplaintSchema = z.object({
  body: z.object({
    nombres: z.string().trim().min(3, 'Ingresa tu nombre completo').max(150),
    documento: z.string().trim().min(8, 'Documento inválido').max(20),
    email: z.string().trim().email('Correo electrónico inválido').max(150),
    telefono: z.string().trim().max(30).optional().nullable(),
    domicilio: z.string().trim().min(5, 'Ingresa tu domicilio').max(300),
    tipoBien: z
      .string()
      .trim()
      .transform((v) => v.toUpperCase())
      .pipe(z.enum(['PRODUCTO', 'SERVICIO'])),
    montoReclamado: z
      .union([z.number(), z.string(), z.null()])
      .optional()
      .transform((val) => {
        if (val === undefined || val === null || String(val).trim() === '') return null;
        const n = Number(val);
        return Number.isFinite(n) && n >= 0 && n <= 1_000_000 ? n : NaN;
      })
      .refine((v) => v === null || !Number.isNaN(v), 'Monto reclamado inválido'),
    descripcionBien: z.string().trim().min(3).max(500),
    tipoReclamo: z
      .string()
      .trim()
      .transform((v) => v.toUpperCase())
      .pipe(z.enum(['RECLAMO', 'QUEJA'])),
    detalle: z.string().trim().min(10, 'Detalla el reclamo').max(2500),
    pedido: z.string().trim().min(5, 'Indica el pedido del consumidor').max(1500),
  }),
});

export const updateComplaintStatusSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID de reclamo inválido'),
  }),
  body: z.object({
    estado: z.enum(['PENDIENTE', 'EN_PROCESO', 'RESUELTO']).optional(),
    respuesta: z.string().trim().max(3000).optional().nullable(),
  }),
});
