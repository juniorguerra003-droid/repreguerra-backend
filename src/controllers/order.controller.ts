import { Request, Response } from 'express';
import { catchAsync } from '../utils/catchAsync';
import * as orderService from '../services/order.service';
import { recordAudit } from '../services/audit.service';
import { ensureOrderInvoice, generateInvoicePdfBuffer } from '../services/invoice.service';
import { notifyOrderStatusAndInvoice } from '../services/notification.service';

export const checkout = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const order = await orderService.checkout(req.body, userId);

  // Emitir boleta/factura automáticamente al registrar el pedido
  try {
    await ensureOrderInvoice(order.id);
  } catch (err) {
    console.error('Error generando comprobante inicial:', err);
  }

  res.status(201).json({
    success: true,
    data: order,
  });
});

export const getMyOrders = catchAsync(async (req: Request, res: Response) => {
  const orders = await orderService.getUserOrders(req.user!.id);

  res.status(200).json({
    success: true,
    data: orders,
  });
});

export const getOrder = catchAsync(async (req: Request, res: Response) => {
  const order = await orderService.getOrderById(req.params.id, req.user!.id, req.user!.rol);

  res.status(200).json({
    success: true,
    data: order,
  });
});

export const getAllOrdersForAdmin = catchAsync(async (_req: Request, res: Response) => {
  const orders = await orderService.getAllOrders();

  res.status(200).json({
    success: true,
    data: orders,
  });
});

export const updateOrderStatus = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { estado } = req.body;

  const updatedOrder = await orderService.updateOrderStatus(id, estado);

  await recordAudit({
    userId: req.user?.id,
    userRol: req.user?.rol,
    accion: 'PEDIDO_ESTADO_ACTUALIZADO',
    modulo: 'PEDIDOS',
    entidadId: id,
    detalle: `Cambió pedido #${id.slice(0, 8).toUpperCase()} a ${estado}`,
  });

  let notification: any = null;
  if (['PROCESANDO', 'ENVIADO', 'COMPLETADO', 'CANCELADO'].includes(estado)) {
    try {
      notification = await notifyOrderStatusAndInvoice(id);
    } catch (err) {
      console.error('Error despachando notificación automática:', err);
    }
  }

  res.status(200).json({
    success: true,
    data: updatedOrder,
    invoice: notification?.invoice || null,
    notification: notification
      ? {
          whatsappUrl: notification.whatsappUrl,
          whatsappMessage: notification.whatsappMessage,
          emailSent: notification.emailSent,
          emailStatus: notification.emailStatus,
        }
      : null,
    message: `Pedido actualizado a ${estado}`,
  });
});

export const emitOrUpdateInvoice = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { tipo, clienteNombre, clienteTipoDoc, clienteNumDoc, clienteDireccion } = req.body || {};

  const { invoice } = await ensureOrderInvoice(id, {
    tipo,
    clienteNombre,
    clienteTipoDoc,
    clienteNumDoc,
    clienteDireccion,
  });

  await recordAudit({
    userId: req.user?.id,
    userRol: req.user?.rol,
    accion: 'COMPROBANTE_EMITIDO',
    modulo: 'COMPROBANTES',
    entidadId: invoice.id,
    detalle: `Emitió ${invoice.tipo} ${invoice.numeroCompleto} para pedido #${id.slice(0, 8).toUpperCase()}`,
  });

  res.status(200).json({
    success: true,
    data: invoice,
    message: `Comprobante ${invoice.numeroCompleto} generado correctamente`,
  });
});

export const notifyOrder = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const result = await notifyOrderStatusAndInvoice(id);

  await recordAudit({
    userId: req.user?.id,
    userRol: req.user?.rol,
    accion: 'NOTIFICACION_ENVIADA',
    modulo: 'COMPROBANTES',
    entidadId: id,
    detalle: `Generó alerta WhatsApp/Correo para pedido #${id.slice(0, 8).toUpperCase()} (${result.invoice.numeroCompleto})`,
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});

export const downloadInvoicePdf = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  // Verificar permisos (propietario o staff interno)
  await orderService.getOrderById(id, req.user!.id, req.user!.rol);

  const { buffer, filename } = await generateInvoicePdfBuffer(id);
  const disposition = req.query.download === '1' ? 'attachment' : 'inline';

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `${disposition}; filename="${filename}"`);
  res.setHeader('Content-Length', buffer.length);
  res.status(200).send(buffer);
});

export const getDashboardStats = catchAsync(async (_req: Request, res: Response) => {
  const stats = await orderService.getDashboardStats();

  res.status(200).json({
    success: true,
    data: stats,
  });
});

export const getAnalytics = catchAsync(async (_req: Request, res: Response) => {
  const analytics = await orderService.getWeeklyAnalytics();

  res.status(200).json({
    success: true,
    data: analytics,
  });
});
