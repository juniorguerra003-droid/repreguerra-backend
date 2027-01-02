import { z } from 'zod';

export const createOrderSchema = z.object({
  body: z.object({
    items: z
      .array(
        z.object({
          productId: z.string().uuid('ID de producto inválido'),
          cantidad: z.number().int().positive('La cantidad debe ser mayor a 0').max(999),
        })
      )
      .min(1, 'El pedido debe tener al menos un producto')
      .max(100),
    direccion_envio: z
      .string()
      .trim()
      .min(5, 'La dirección de envío es requerida')
      .max(400, 'La dirección es demasiado larga'),
    metodo_pago: z.enum(['YAPE', 'PLIN', 'TARJETA', 'TRANSFERENCIA']).optional(),
    comprobante_url: z
      .string()
      .url('URL de comprobante inválida')
      .refine((u) => u.startsWith('https://'), 'El comprobante debe usar HTTPS')
      .optional(),
  }),
});

export const orderIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID de pedido inválido'),
  }),
});

export const updateOrderStatusSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID de pedido inválido'),
  }),
  body: z.object({
    estado: z.enum(['PENDIENTE', 'PROCESANDO', 'ENVIADO', 'COMPLETADO', 'CANCELADO']),
  }),
});

export const emitInvoiceSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID de pedido inválido'),
  }),
  body: z.object({
    tipo: z.enum(['BOLETA', 'FACTURA']).optional(),
    clienteNombre: z.string().trim().min(2).max(160).optional(),
    clienteTipoDoc: z.enum(['DNI', 'RUC']).optional(),
    clienteNumDoc: z.string().trim().min(8).max(15).optional(),
    clienteDireccion: z.string().trim().max(300).optional().nullable(),
  }),
});
