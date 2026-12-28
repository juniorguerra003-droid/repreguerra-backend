import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { errorHandler } from './middlewares/errorHandler';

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
import path from 'path';

const app: Application = express();

// Railway / Reverse proxy support (necesario para HTTPS e IPs reales detrás de proxy)
app.set('trust proxy', 1);

// Configuración dinámica de CORS (soporta lista separada por comas en CORS_ORIGINS o FRONTEND_URL)
const configuredOrigins = [
  process.env.FRONTEND_URL,
  ...(process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',') : []),
]
  .map((o) => o?.trim().replace(/\/$/, ''))
  .filter(Boolean) as string[];

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || configuredOrigins.length === 0) {
        return callback(null, true);
      }
      const normalized = origin.replace(/\/$/, '');
      if (
        configuredOrigins.includes(normalized) ||
        normalized.startsWith('http://localhost:')
      ) {
        return callback(null, true);
      }
      return callback(new Error('Origen no permitido por CORS'));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));

// Archivos Estáticos
app.use('/uploads', express.static(path.join(__dirname, '../public/uploads')));

// Healthchecks para monitoreo y despliegue en Railway
app.get('/', (req: Request, res: Response) => {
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

// Routes definition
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

// Global Error Handler
app.use(errorHandler);

export default app;
