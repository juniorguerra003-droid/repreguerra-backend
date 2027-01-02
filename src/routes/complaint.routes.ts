import { Router } from 'express';
import {
  createComplaint,
  getComplaints,
  updateComplaintStatus,
} from '../controllers/complaint.controller';
import { authenticate, requireRole } from '../middlewares/authMiddleware';
import { validate } from '../middlewares/validateMiddleware';
import { complaintLimiter } from '../middlewares/rateLimiters';
import {
  createComplaintSchema,
  updateComplaintStatusSchema,
} from '../schemas/complaint.schema';

const router = Router();

// Público con límite por IP y validación estricta
router.post('/', complaintLimiter, validate(createComplaintSchema), createComplaint);

// Admin
router.get('/', authenticate, requireRole(['SUPER_ADMIN', 'VENDEDOR']), getComplaints);
router.patch(
  '/:id/status',
  authenticate,
  requireRole(['SUPER_ADMIN', 'VENDEDOR']),
  validate(updateComplaintStatusSchema),
  updateComplaintStatus
);

export default router;
