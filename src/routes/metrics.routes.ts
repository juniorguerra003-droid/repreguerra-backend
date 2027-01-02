import { Router } from 'express';
import { metricsController } from '../controllers/metrics.controller';
import { authenticate, requireRole } from '../middlewares/authMiddleware';
import { metricsTrackLimiter } from '../middlewares/rateLimiters';

const router = Router();

// Endpoint público ligero con límite de peticiones por IP
router.post('/track', metricsTrackLimiter, (req, res) => metricsController.track(req, res));

// Resumen analítico exclusivo para Super Admin
router.get(
  '/admin/summary',
  authenticate,
  requireRole(['SUPER_ADMIN']),
  (req, res, next) => metricsController.getAdminSummary(req, res, next)
);

export default router;
