import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { metricsService } from '../services/metrics.service';

const trackEventSchema = z.object({
  tipo: z.enum(['PAGE_VIEW', 'PRODUCT_VIEW', 'SEARCH', 'WHATSAPP_CLICK', 'ADD_TO_CART']),
  ruta: z.string().max(250).optional().nullable(),
  productId: z.string().max(80).optional().nullable(),
  terminoBusqueda: z.string().max(150).optional().nullable(),
  resultadosCount: z.number().int().min(0).max(10000).optional().nullable(),
  dispositivo: z.enum(['MOBILE', 'DESKTOP']).optional().nullable(),
  origen: z.string().max(500).optional().nullable(),
  sessionId: z.string().max(100).optional().nullable(),
});

export class MetricsController {
  async track(req: Request, res: Response) {
    const parsed = trackEventSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: 'Evento inválido' });
    }

    try {
      await metricsService.trackEvent(parsed.data);
      return res.status(201).json({ success: true });
    } catch {
      // Nunca interrumpir la navegación del cliente por telemetría
      return res.status(202).json({ success: false });
    }
  }

  async getAdminSummary(req: Request, res: Response, next: NextFunction) {
    try {
      const daysParam = parseInt(String(req.query.days || '14'), 10);
      const days = Number.isFinite(daysParam) ? daysParam : 14;
      const summary = await metricsService.getAdminSummary(days);
      res.json({ success: true, data: summary });
    } catch (error) {
      next(error);
    }
  }
}

export const metricsController = new MetricsController();
