import prisma from '../config/prisma';

export interface TrackEventInput {
  tipo: 'PAGE_VIEW' | 'PRODUCT_VIEW' | 'SEARCH' | 'WHATSAPP_CLICK' | 'ADD_TO_CART';
  ruta?: string | null;
  productId?: string | null;
  terminoBusqueda?: string | null;
  resultadosCount?: number | null;
  dispositivo?: 'MOBILE' | 'DESKTOP' | null;
  origen?: string | null;
  sessionId?: string | null;
}

function classifyReferrer(raw?: string | null): string {
  if (!raw) return 'DIRECTO';
  const lower = raw.toLowerCase();
  if (lower.includes('google.') || lower.includes('bing.') || lower.includes('yahoo.')) {
    return 'GOOGLE';
  }
  if (
    lower.includes('facebook.') ||
    lower.includes('instagram.') ||
    lower.includes('tiktok.') ||
    lower.includes('wa.me') ||
    lower.includes('whatsapp.')
  ) {
    return 'REDES';
  }
  return 'EXTERNO';
}

export class MetricsService {
  async trackEvent(input: TrackEventInput) {
    const cleanSearch = input.terminoBusqueda
      ? input.terminoBusqueda.trim().slice(0, 120)
      : null;

    // Verificar productId solo si viene definido para evitar violación de FK
    let validProductId: string | null = null;
    if (input.productId) {
      const exists = await prisma.product.findUnique({
        where: { id: input.productId },
        select: { id: true },
      });
      if (exists) validProductId = exists.id;
    }

    return prisma.siteEvent.create({
      data: {
        tipo: input.tipo,
        ruta: input.ruta ? input.ruta.slice(0, 200) : null,
        productId: validProductId,
        terminoBusqueda: cleanSearch,
        resultadosCount:
          typeof input.resultadosCount === 'number' ? input.resultadosCount : null,
        dispositivo: input.dispositivo ?? null,
        origen: classifyReferrer(input.origen),
        sessionId: input.sessionId ? input.sessionId.slice(0, 80) : null,
      },
    });
  }

  async getAdminSummary(days = 14) {
    const safeDays = Math.min(Math.max(days, 1), 90);
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    since.setDate(since.getDate() - (safeDays - 1));

    const [events, ordersInPeriod] = await Promise.all([
      prisma.siteEvent.findMany({
        where: { createdAt: { gte: since } },
        select: {
          tipo: true,
          ruta: true,
          productId: true,
          terminoBusqueda: true,
          resultadosCount: true,
          dispositivo: true,
          origen: true,
          sessionId: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.order.findMany({
        where: {
          createdAt: { gte: since },
          estado_pedido: { not: 'CANCELADO' },
        },
        select: {
          id: true,
          total: true,
          createdAt: true,
          orderItems: {
            select: {
              productId: true,
              cantidad: true,
            },
          },
        },
      }),
    ]);

    let visitasTotales = 0;
    let vistasProducto = 0;
    let busquedasTotales = 0;
    let clicsWhatsapp = 0;
    let agregadosCarrito = 0;

    const uniqueSessions = new Set<string>();
    const productViewsMap = new Map<string, number>();
    const searchMap = new Map<
      string,
      { term: string; count: number; totalResults: number; zeroCount: number }
    >();
    const deviceCounts: Record<string, number> = { MOBILE: 0, DESKTOP: 0 };
    const originCounts: Record<string, number> = {
      DIRECTO: 0,
      GOOGLE: 0,
      REDES: 0,
      EXTERNO: 0,
    };

    // Inicializar serie diaria
    const dailyMap = new Map<
      string,
      { fecha: string; visitas: number; sessions: Set<string>; pedidos: number }
    >();
    for (let i = 0; i < safeDays; i++) {
      const d = new Date(since);
      d.setDate(since.getDate() + i);
      const isoKey = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
      dailyMap.set(isoKey, { fecha: label, visitas: 0, sessions: new Set(), pedidos: 0 });
    }

    for (const ev of events) {
      const dayKey = ev.createdAt.toISOString().slice(0, 10);
      const dayBucket = dailyMap.get(dayKey);

      if (ev.sessionId) {
        uniqueSessions.add(ev.sessionId);
        dayBucket?.sessions.add(ev.sessionId);
      }

      if (ev.tipo === 'PAGE_VIEW' || ev.tipo === 'PRODUCT_VIEW') {
        visitasTotales++;
        if (dayBucket) dayBucket.visitas++;
        if (ev.dispositivo && (ev.dispositivo === 'MOBILE' || ev.dispositivo === 'DESKTOP')) {
          deviceCounts[ev.dispositivo] = (deviceCounts[ev.dispositivo] || 0) + 1;
        }
        if (ev.origen) {
          originCounts[ev.origen] = (originCounts[ev.origen] || 0) + 1;
        }
      }

      if (ev.tipo === 'PRODUCT_VIEW') {
        vistasProducto++;
        if (ev.productId) {
          productViewsMap.set(ev.productId, (productViewsMap.get(ev.productId) || 0) + 1);
        }
      } else if (ev.tipo === 'SEARCH' && ev.terminoBusqueda) {
        busquedasTotales++;
        const key = ev.terminoBusqueda.toLowerCase();
        const current = searchMap.get(key) || {
          term: ev.terminoBusqueda,
          count: 0,
          totalResults: 0,
          zeroCount: 0,
        };
        current.count++;
        const resCount = ev.resultadosCount ?? 0;
        current.totalResults += resCount;
        if (resCount === 0) current.zeroCount++;
        searchMap.set(key, current);
      } else if (ev.tipo === 'WHATSAPP_CLICK') {
        clicsWhatsapp++;
      } else if (ev.tipo === 'ADD_TO_CART') {
        agregadosCarrito++;
      }
    }

    const soldByProduct = new Map<string, number>();
    for (const ord of ordersInPeriod) {
      const dayKey = ord.createdAt.toISOString().slice(0, 10);
      const dayBucket = dailyMap.get(dayKey);
      if (dayBucket) dayBucket.pedidos++;

      for (const item of ord.orderItems) {
        soldByProduct.set(item.productId, (soldByProduct.get(item.productId) || 0) + item.cantidad);
      }
    }

    // Top productos más vistos
    const topProductIds = Array.from(productViewsMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);

    const productRecords =
      topProductIds.length > 0
        ? await prisma.product.findMany({
            where: { id: { in: topProductIds.map(([id]) => id) } },
            select: {
              id: true,
              nombre: true,
              sku: true,
              stock: true,
              precio: true,
              imagen_url: true,
            },
          })
        : [];

    const productById = new Map(productRecords.map((p) => [p.id, p]));
    const productosMasVistos = topProductIds
      .map(([id, vistas]) => {
        const prod = productById.get(id);
        if (!prod) return null;
        return {
          id: prod.id,
          nombre: prod.nombre,
          sku: prod.sku,
          stock: prod.stock,
          precio: Number(prod.precio),
          imagen_url: prod.imagen_url,
          vistas,
          vendidos: soldByProduct.get(prod.id) || 0,
        };
      })
      .filter(Boolean);

    const allSearches = Array.from(searchMap.values()).sort((a, b) => b.count - a.count);
    const terminosMasBuscados = allSearches.slice(0, 10).map((s) => ({
      termino: s.term,
      busquedas: s.count,
      resultadosPromedio: Math.round(s.totalResults / s.count),
      sinResultados: s.totalResults === 0,
    }));

    const busquedasSinResultados = allSearches
      .filter((s) => s.zeroCount > 0 && s.totalResults === 0)
      .slice(0, 8)
      .map((s) => ({
        termino: s.term,
        busquedas: s.count,
      }));

    const visitantesUnicos = uniqueSessions.size;
    const pedidosPeriodo = ordersInPeriod.length;
    const tasaConversion =
      visitantesUnicos > 0
        ? Number(((pedidosPeriodo / visitantesUnicos) * 100).toFixed(2))
        : 0;

    const totalDeviceViews = (deviceCounts.MOBILE || 0) + (deviceCounts.DESKTOP || 0);
    const dispositivos = [
      {
        dispositivo: 'Computadora',
        cantidad: deviceCounts.DESKTOP || 0,
        porcentaje:
          totalDeviceViews > 0
            ? Math.round(((deviceCounts.DESKTOP || 0) / totalDeviceViews) * 100)
            : 0,
      },
      {
        dispositivo: 'Celular',
        cantidad: deviceCounts.MOBILE || 0,
        porcentaje:
          totalDeviceViews > 0
            ? Math.round(((deviceCounts.MOBILE || 0) / totalDeviceViews) * 100)
            : 0,
      },
    ];

    const totalOrigins = Object.values(originCounts).reduce((a, b) => a + b, 0);
    const origenes = [
      { codigo: 'GOOGLE', nombre: 'Buscadores (Google / Bing)', cantidad: originCounts.GOOGLE || 0 },
      { codigo: 'DIRECTO', nombre: 'Tráfico directo', cantidad: originCounts.DIRECTO || 0 },
      { codigo: 'REDES', nombre: 'Redes sociales y WhatsApp', cantidad: originCounts.REDES || 0 },
      { codigo: 'EXTERNO', nombre: 'Otros enlaces', cantidad: originCounts.EXTERNO || 0 },
    ].map((o) => ({
      ...o,
      porcentaje: totalOrigins > 0 ? Math.round((o.cantidad / totalOrigins) * 100) : 0,
    }));

    const serieDiaria = Array.from(dailyMap.values()).map((d) => ({
      fecha: d.fecha,
      visitas: d.visitas,
      visitantes: d.sessions.size,
      pedidos: d.pedidos,
    }));

    return {
      periodoDias: safeDays,
      kpis: {
        visitasTotales,
        visitantesUnicos,
        vistasProducto,
        busquedasTotales,
        clicsWhatsapp,
        agregadosCarrito,
        pedidosPeriodo,
        tasaConversion,
      },
      serieDiaria,
      productosMasVistos,
      terminosMasBuscados,
      busquedasSinResultados,
      dispositivos,
      origenes,
    };
  }
}

export const metricsService = new MetricsService();
