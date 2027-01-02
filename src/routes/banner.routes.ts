import { Router } from 'express';
import * as bannerController from '../controllers/banner.controller';
import { authenticate, requireRole } from '../middlewares/authMiddleware';
import { validate } from '../middlewares/validateMiddleware';
import {
  createBannerSchema,
  updateBannerSchema,
  bannerIdParamSchema,
} from '../schemas/banner.schema';

const router = Router();

// Pública
router.get('/', bannerController.getActiveBanners);

// Admin (requiere JWT activo y rol autorizado)
router.use(authenticate, requireRole(['SUPER_ADMIN', 'VENDEDOR']));
router.get('/admin', bannerController.getAllBanners);
router.post('/admin', validate(createBannerSchema), bannerController.createBanner);
router.patch('/admin/:id', validate(updateBannerSchema), bannerController.updateBanner);
router.delete('/admin/:id', validate(bannerIdParamSchema), bannerController.deleteBanner);

export default router;
