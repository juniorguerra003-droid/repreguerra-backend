import rateLimit from 'express-rate-limit';
import { Request } from 'express';

function clientIp(req: Request): string {
  return (req.ip || req.socket?.remoteAddress || '127.0.0.1').trim();
}

function userOrIpKey(req: Request): string {
  if (req.user?.id) {
    return `usr:${req.user.id}`;
  }
  return `ip:${clientIp(req)}`;
}

export const globalApiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 180,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: userOrIpKey,
  message: {
    success: false,
    message: 'Demasiadas solicitudes. Espera un momento e inténtalo de nuevo.',
  },
});

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req: Request) => {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase().slice(0, 80)
        : '';
    return `login:${clientIp(req)}:${email}`;
  },
  message: {
    success: false,
    message: 'Demasiados intentos fallidos de inicio de sesión. Intenta nuevamente en 15 minutos.',
  },
});

export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 6,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Se alcanzó el límite de registros desde esta dirección IP. Intenta más tarde.',
  },
});

export const passwordChangeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 6,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: userOrIpKey,
  message: {
    success: false,
    message: 'Demasiados intentos de cambio de contraseña. Espera 15 minutos.',
  },
});

export const complaintLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Has enviado demasiados reclamos seguidos. Intenta nuevamente más tarde.',
  },
});

export const checkoutLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: userOrIpKey,
  message: {
    success: false,
    message: 'Has realizado demasiadas solicitudes de pedido seguidas. Espera unos minutos.',
  },
});

export const metricsTrackLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Límite de eventos alcanzado.',
  },
});
