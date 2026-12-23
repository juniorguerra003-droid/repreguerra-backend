import { Request, Response, NextFunction } from 'express';
import * as brandService from '../services/brand.service';
import { verifyToken } from '../utils/jwt';

const ADMIN_ROLES = ['SUPER_ADMIN', 'VENDEDOR', 'ALMACEN'];

export const getBrands = async (req: Request, res: Response, next: NextFunction) => {
  try {
    let includeInactive = req.user?.rol ? ADMIN_ROLES.includes(req.user.rol) : false;

    if (!includeInactive && req.headers.authorization?.startsWith('Bearer ')) {
      try {
        const payload = verifyToken(req.headers.authorization.split(' ')[1]);
        includeInactive = ADMIN_ROLES.includes(payload.rol);
      } catch {
        // Token inválido o expirado en ruta pública: solo devolver marcas activas
      }
    }

    const brands = await brandService.getAllBrands(includeInactive);
    res.json({ success: true, data: brands });
  } catch (error) {
    next(error);
  }
};

export const createBrand = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const brand = await brandService.createBrand(req.body);
    res.status(201).json({ success: true, data: brand });
  } catch (error) {
    next(error);
  }
};

export const updateBrand = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const brand = await brandService.updateBrand(id, req.body);
    res.json({ success: true, data: brand });
  } catch (error) {
    next(error);
  }
};

export const deleteBrand = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    await brandService.deleteBrand(id);
    res.json({ success: true, message: 'Marca eliminada correctamente' });
  } catch (error) {
    next(error);
  }
};
