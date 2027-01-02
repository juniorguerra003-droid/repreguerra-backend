import { Request, Response, NextFunction } from 'express';
import prisma from '../config/prisma';
import { verifyToken, JwtPayload } from '../utils/jwt';

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res
      .status(401)
      .json({ success: false, message: 'No se proporcionó un token de autenticación válido' });
  }

  const token = authHeader.split(' ')[1];
  if (!token || token.length > 2048) {
    return res.status(401).json({ success: false, message: 'Token inválido' });
  }

  try {
    const payload = verifyToken(token);

    // Validación en vivo contra base de datos: revoca de inmediato cuentas suspendidas o cambios de rol
    const dbUser = await prisma.user.findUnique({
      where: { id: payload.id },
      select: { id: true, rol: true, activo: true },
    });

    if (!dbUser) {
      return res.status(401).json({ success: false, message: 'Sesión inválida o usuario inexistente' });
    }

    if (!dbUser.activo) {
      return res
        .status(403)
        .json({ success: false, message: 'Cuenta suspendida. Contacta al administrador.' });
    }

    req.user = {
      id: dbUser.id,
      rol: dbUser.rol,
      iat: payload.iat,
      exp: payload.exp,
    };
    next();
  } catch {
    return res.status(401).json({ success: false, message: 'Token inválido o expirado' });
  }
};

export const requireRole = (roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'No autenticado' });
    }

    if (!req.user.rol || !roles.includes(req.user.rol)) {
      return res
        .status(403)
        .json({ success: false, message: 'Acceso denegado: Permisos insuficientes' });
    }

    next();
  };
};
