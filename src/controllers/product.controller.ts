import { Request, Response } from 'express';
import { catchAsync } from '../utils/catchAsync';
import * as productService from '../services/product.service';
import { verifyToken } from '../utils/jwt';
import { recordAudit } from '../services/audit.service';

const ADMIN_ROLES = ['SUPER_ADMIN', 'VENDEDOR', 'ALMACEN'];

export const getAll = catchAsync(async (req: Request, res: Response) => {
  let includeInactive = false;
  if (req.query.includeInactive === 'true' && req.headers.authorization?.startsWith('Bearer ')) {
    try {
      const payload = verifyToken(req.headers.authorization.split(' ')[1]);
      includeInactive = ADMIN_ROLES.includes(payload.rol);
    } catch {
      includeInactive = false;
    }
  }

  const filters = {
    categoryId: req.query.categoryId as string | undefined,
    search: req.query.search as string | undefined,
    includeInactive,
  };

  const products = await productService.getAllProducts(filters);
  
  res.status(200).json({
    success: true,
    data: products,
  });
});

export const getById = catchAsync(async (req: Request, res: Response) => {
  const product = await productService.getProductById(req.params.id);
  
  res.status(200).json({
    success: true,
    data: product,
  });
});

export const create = catchAsync(async (req: Request, res: Response) => {
  const product = await productService.createProduct(req.body);

  await recordAudit({
    userId: req.user?.id,
    userRol: req.user?.rol,
    accion: 'PRODUCTO_CREADO',
    modulo: 'PRODUCTOS',
    entidadId: product.id,
    detalle: `Creó producto "${product.nombre}" (SKU: ${product.sku}, stock: ${product.stock})`,
  });

  res.status(201).json({
    success: true,
    data: product,
  });
});

export const createBulk = catchAsync(async (req: Request, res: Response) => {
  const result = await productService.createBulkProducts(req.body);

  await recordAudit({
    userId: req.user?.id,
    userRol: req.user?.rol,
    accion: 'PRODUCTOS_IMPORTADOS',
    modulo: 'PRODUCTOS',
    detalle: `Importó ${result.count} productos mediante carga masiva Excel/CSV`,
  });

  res.status(201).json({
    success: true,
    message: `Se insertaron ${result.count} productos exitosamente.`,
    count: result.count,
  });
});

export const update = catchAsync(async (req: Request, res: Response) => {
  const prev = await productService.getProductById(req.params.id);
  const product = await productService.updateProduct(req.params.id, req.body);

  const cambios: string[] = [];
  if (req.body.stock !== undefined && req.body.stock !== prev.stock) {
    const diff = Number(req.body.stock) - prev.stock;
    cambios.push(`stock ${prev.stock} -> ${req.body.stock} (${diff >= 0 ? `+${diff}` : diff})`);
  }
  if (req.body.precio !== undefined && Number(req.body.precio) !== Number(prev.precio)) {
    cambios.push(`precio S/ ${Number(prev.precio).toFixed(2)} -> S/ ${Number(req.body.precio).toFixed(2)}`);
  }
  if (req.body.estado !== undefined && req.body.estado !== prev.estado) {
    cambios.push(req.body.estado ? 'reactivado' : 'desactivado');
  }

  await recordAudit({
    userId: req.user?.id,
    userRol: req.user?.rol,
    accion: 'PRODUCTO_ACTUALIZADO',
    modulo: 'PRODUCTOS',
    entidadId: product.id,
    detalle:
      cambios.length > 0
        ? `Actualizó "${product.nombre}" (${cambios.join(', ')})`
        : `Editó ficha de "${product.nombre}"`,
  });

  res.status(200).json({
    success: true,
    data: product,
  });
});

export const remove = catchAsync(async (req: Request, res: Response) => {
  const product = await productService.deleteProduct(req.params.id);

  await recordAudit({
    userId: req.user?.id,
    userRol: req.user?.rol,
    accion: 'PRODUCTO_DESACTIVADO',
    modulo: 'PRODUCTOS',
    entidadId: req.params.id,
    detalle: `Desactivó producto "${product.nombre}" (SKU: ${product.sku})`,
  });

  res.status(204).send();
});


