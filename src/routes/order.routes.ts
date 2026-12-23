import { Router } from 'express';
import * as orderController from '../controllers/order.controller';
import { validate } from '../middlewares/validateMiddleware';
import { createOrderSchema } from '../schemas/order.schema';
import { authenticate, requireRole } from '../middlewares/authMiddleware';

const router = Router();

// Checkout de cliente autenticado
router.post('/checkout', authenticate, validate(createOrderSchema), orderController.checkout);

router.use(authenticate);

// Métricas ejecutivas (Super Admin)
router.get('/admin/stats', requireRole(['SUPER_ADMIN']), orderController.getDashboardStats);
router.get('/admin/analytics', requireRole(['SUPER_ADMIN']), orderController.getAnalytics);

// Gestión operativa de pedidos y comprobantes (Super Admin, Vendedor, Almacén)
router.get('/admin/all', requireRole(['SUPER_ADMIN', 'VENDEDOR', 'ALMACEN']), orderController.getAllOrdersForAdmin);
router.patch('/admin/:id/status', requireRole(['SUPER_ADMIN', 'VENDEDOR', 'ALMACEN']), orderController.updateOrderStatus);
router.post('/admin/:id/invoice', requireRole(['SUPER_ADMIN', 'VENDEDOR', 'ALMACEN']), orderController.emitOrUpdateInvoice);
router.post('/admin/:id/notify', requireRole(['SUPER_ADMIN', 'VENDEDOR', 'ALMACEN']), orderController.notifyOrder);

// Comprobante PDF (Cliente propietario o personal autorizado)
router.get('/:id/invoice/pdf', orderController.downloadInvoicePdf);

// Rutas de usuario
router.get('/my-orders', orderController.getMyOrders);
router.get('/:id', orderController.getOrder);

export default router;
