import jwt from 'jsonwebtoken';

const rawSecret = process.env.JWT_SECRET?.trim();

if (!rawSecret || rawSecret.length < 32) {
  throw new Error(
    '[SEGURIDAD] JWT_SECRET es obligatorio y debe tener al menos 32 caracteres aleatorios.'
  );
}

const JWT_SECRET: string = rawSecret;
const STAFF_ROLES = new Set(['SUPER_ADMIN', 'VENDEDOR', 'ALMACEN']);

export interface JwtPayload {
  id: string;
  rol: string;
  iat?: number;
  exp?: number;
}

export const generateToken = (payload: { id: string; rol: string }): string => {
  const isStaff = STAFF_ROLES.has(payload.rol);
  const expiresIn = isStaff
    ? process.env.JWT_ADMIN_EXPIRES_IN || '8h'
    : process.env.JWT_CLIENT_EXPIRES_IN || '24h';

  return jwt.sign({ id: payload.id, rol: payload.rol }, JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: expiresIn as any,
  });
};

export const verifyToken = (token: string): JwtPayload => {
  return jwt.verify(token, JWT_SECRET, {
    algorithms: ['HS256'],
  }) as JwtPayload;
};
