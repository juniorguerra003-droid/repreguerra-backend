import { Router } from 'express';
import * as adminUserController from '../controllers/adminUser.controller';
import { authenticate, requireRole } from '../middlewares/authMiddleware';
import { validate } from '../middlewares/validateMiddleware';
import { createAdminUserSchema, updateAdminUserSchema } from '../schemas/adminUser.schema';

const router = Router();

router.use(authenticate, requireRole(['SUPER_ADMIN']));

router.get('/users', adminUserController.getUsers);
router.post('/users', validate(createAdminUserSchema), adminUserController.createUser);
router.patch('/users/:id', validate(updateAdminUserSchema), adminUserController.updateUser);

router.get('/audit', adminUserController.getAuditHistory);
router.get('/notifications', adminUserController.getNotificationHistory);

export default router;
