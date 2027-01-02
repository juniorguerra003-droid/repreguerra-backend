import { Router } from 'express';
import * as orderController from '../controllers/order.controller';
import { validate } from '../middlewares/validateMiddleware';
import {
  createOrderSchema,
  orderIdParamSchema,
  updateOrderStatusSchema,
  emitInvoiceSchema,
} from '../schemas/order.schema';
import { authenticate, requireRole } from '../middlewares/authMiddleware';
import { checkoutLimiter } from '../middlewares/rateLimiters';

const router = Router();

// Checkout de cliente autenticado con límite por usuario/IP
router.post('/checkout', authenticate, checkoutLimiter, validate(createOrderSchema), orderController.checkout);

router.use(authenticate);

// Métricas ejecutivas (Super Admin)
router.get('/admin/stats', requireRole(['SUPER_ADMIN']), orderController.getDashboardStats);
router.get('/admin/analytics', requireRole(['SUPER_ADMIN']), orderController.getAnalytics);

// Gestión operativa de pedidos y comprobantes
router.get(
  '/admin/all',
  requireRole(['SUPER_ADMIN', 'VENDEDOR', 'ALMACEN']),
  orderController.getAllOrdersForAdmin
);
router.patch(
  '/admin/:id/status',
  requireRole(['SUPER_ADMIN', 'VENDEDOR', 'ALMACEN']),
  validate(updateOrderStatusSchema),
  orderController.updateOrderStatus
);
router.post(
  '/admin/:id/invoice',
  requireRole(['SUPER_ADMIN', 'VENDEDOR', 'ALMACEN']),
  validate(emitInvoiceSchema),
  orderController.emitOrUpdateInvoice
);
router.post(
  '/admin/:id/notify',
  requireRole(['SUPER_ADMIN', 'VENDEDOR', 'ALMACEN']),
  validate(orderIdParamSchema),
  orderController.notifyOrder
);

// Comprobante PDF (Cliente propietario o personal autorizado)
router.get('/:id/invoice/pdf', validate(orderIdParamSchema), orderController.downloadInvoicePdf);

// Rutas de usuario propietario
router.get('/my-orders', orderController.getMyOrders);
router.get('/:id', validate(orderIdParamSchema), orderController.getOrder);

export default router;
