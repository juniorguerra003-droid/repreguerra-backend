import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import { errorHandler } from './middlewares/errorHandler';
import { globalApiLimiter } from './middlewares/rateLimiters';

import authRoutes from './routes/auth.routes';
import categoryRoutes from './routes/category.routes';
import productRoutes from './routes/product.routes';
import brandRoutes from './routes/brand.routes';
import orderRoutes from './routes/order.routes';
import paymentRoutes from './routes/payment.routes';
import bannerRoutes from './routes/banner.routes';
import wishlistRoutes from './routes/wishlist.routes';
import complaintRoutes from './routes/complaint.routes';
import uploadRoutes from './routes/upload.routes';
import adminUserRoutes from './routes/adminUser.routes';
import metricsRoutes from './routes/metrics.routes';
import prisma from './config/prisma';

const app: Application = express();
const isProd = process.env.NODE_ENV === 'production';

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Lista blanca estricta de dominios permitidos en CORS
const configuredOrigins = [
  process.env.FRONTEND_URL,
  ...(process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',') : []),
]
  .map((o) => o?.trim().replace(/\/$/, ''))
  .filter(Boolean) as string[];

const devOrigins = ['http://localhost:3000', 'http://localhost:3001'];
const allowedOrigins = new Set(
  isProd ? configuredOrigins : [...configuredOrigins, ...devOrigins]
);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    hsts: {
      maxAge: 63072000,
      includeSubDomains: true,
      preload: true,
    },
    frameguard: { action: 'deny' },
    referrerPolicy: { policy: 'no-referrer' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
  })
);

app.use(
  cors({
    origin: (origin, callback) => {
      // Peticiones servidor-a-servidor sin cabecera Origin (ej. SSR de Next.js o healthchecks)
      if (!origin) {
        return callback(null, true);
      }
      const normalized = origin.replace(/\/$/, '');
      if (allowedOrigins.has(normalized)) {
        return callback(null, true);
      }
      const corsErr: any = new Error('Origen no autorizado por política CORS');
      corsErr.statusCode = 403;
      return callback(corsErr);
    },
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
    maxAge: 86400,
  })
);

// Límite estricto de tamaño de cuerpo JSON para prevenir agotamiento de memoria
app.use(express.json({ limit: '512kb' }));

// Archivos de imagen subidos (sin listado de directorios, nosniff forzado)
app.use(
  '/uploads',
  express.static(path.join(__dirname, '../public/uploads'), {
    dotfiles: 'deny',
    index: false,
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; style-src 'none'; script-src 'none'");
    },
  })
);

// Healthchecks para monitoreo y despliegue en Railway
app.get('/', (_req: Request, res: Response) => {
  res.json({ status: 'ok', message: 'Representaciones Guerra API activa' });
});

app.get('/api/health', async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', db: 'connected', timestamp: new Date().toISOString() });
  } catch {
    res.status(503).json({ status: 'degraded', db: 'unreachable' });
  }
});

// Límite global por usuario/IP en toda la API
app.use('/api', globalApiLimiter);

// Rutas de la API
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/products', productRoutes);
app.use('/api/brands', brandRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/banners', bannerRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/admin', adminUserRoutes);
app.use('/api/metrics', metricsRoutes);

// Manejador global de errores (oculta mensajes internos y trazas en errores >= 500)
app.use(errorHandler);

export default app;
