import { Router } from 'express';
import { z } from 'zod';
import * as wishlistController from '../controllers/wishlist.controller';
import { authenticate } from '../middlewares/authMiddleware';
import { validate } from '../middlewares/validateMiddleware';

const router = Router();

const addWishlistSchema = z.object({
  body: z.object({
    productId: z.string().uuid('ID de producto inválido'),
  }),
});

const removeWishlistSchema = z.object({
  params: z.object({
    productId: z.string().uuid('ID de producto inválido'),
  }),
});

router.use(authenticate);

router.get('/', wishlistController.getWishlist);
router.post('/', validate(addWishlistSchema), wishlistController.addToWishlist);
router.delete('/:productId', validate(removeWishlistSchema), wishlistController.removeFromWishlist);

export default router;
