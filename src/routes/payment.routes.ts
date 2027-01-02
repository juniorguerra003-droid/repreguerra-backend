import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import * as paymentController from '../controllers/payment.controller';
import { validate } from '../middlewares/validateMiddleware';
import { webhookSchema } from '../schemas/payment.schema';

const router = Router();

/**
 * Guard de pasarela de pagos:
 * Mantiene el código del webhook preservado para activación futura, pero
 * desactivado por defecto (PAYMENTS_ENABLED !== 'true'). Cuando se reactive
 * en el futuro, exige además firma/secreto en cabecera x-webhook-secret.
 */
function requirePaymentsEnabledAndSigned(req: Request, res: Response, next: NextFunction) {
  if (process.env.PAYMENTS_ENABLED !== 'true') {
    return res.status(503).json({
      success: false,
      message: 'El módulo de pagos en línea y webhooks se encuentra desactivado temporalmente.',
    });
  }

  const configuredSecret = process.env.PAYMENT_WEBHOOK_SECRET;
  const providedSecret = req.headers['x-webhook-secret'];

  if (
    !configuredSecret ||
    configuredSecret.length < 24 ||
    typeof providedSecret !== 'string'
  ) {
    return res.status(401).json({
      success: false,
      message: 'Webhook no autorizado.',
    });
  }

  const expectedBuf = Buffer.from(configuredSecret, 'utf8');
  const providedBuf = Buffer.from(providedSecret, 'utf8');
  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return res.status(401).json({
      success: false,
      message: 'Firma de webhook inválida.',
    });
  }

  next();
}

router.post(
  '/webhook',
  requirePaymentsEnabledAndSigned,
  validate(webhookSchema),
  paymentController.handleWebhook
);

export default router;
