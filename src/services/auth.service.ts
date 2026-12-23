import prisma from '../config/prisma';
import { hashPassword, comparePassword } from '../utils/hash';
import { generateToken } from '../utils/jwt';
import { z } from 'zod';
import {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
} from '../schemas/auth.schema';

type RegisterInput = z.infer<typeof registerSchema>['body'];
type LoginInput = z.infer<typeof loginSchema>['body'];
type UpdateProfileInput = z.infer<typeof updateProfileSchema>['body'];
type ChangePasswordInput = z.infer<typeof changePasswordSchema>['body'];

function formatUserProfile(user: any) {
  return {
    id: user.id,
    nombre: user.nombre_completo,
    nombre_completo: user.nombre_completo,
    email: user.email,
    rol: user.rol,
    tipo_documento: user.tipo_documento,
    num_documento: user.num_documento,
    telefono: user.telefono,
    direccion_defecto: user.direccion_defecto,
    distrito_ciudad: user.distrito_ciudad,
    referencia_envio: user.referencia_envio,
    mapa_lat: user.mapa_lat,
    mapa_lng: user.mapa_lng,
    createdAt: user.createdAt,
    ordersCount: user._count?.orders ?? 0,
    wishlistCount: user._count?.wishlist ?? 0,
  };
}

export const registerUser = async (data: RegisterInput) => {
  const existingUser = await prisma.user.findUnique({
    where: { email: data.email },
  });

  if (existingUser) {
    const error: any = new Error('El correo electrónico ya está registrado');
    error.statusCode = 400;
    throw error;
  }

  const hashedPassword = await hashPassword(data.password);

  const user = await prisma.user.create({
    data: {
      nombre_completo: data.nombre_completo,
      tipo_documento: data.tipo_documento,
      num_documento: data.num_documento,
      email: data.email,
      password_hash: hashedPassword,
      telefono: data.telefono,
      rol: 'CLIENTE',
    },
  });

  const token = generateToken({ id: user.id, rol: user.rol });

  return {
    user: formatUserProfile(user),
    token,
  };
};

export const loginUser = async (data: LoginInput) => {
  const user = await prisma.user.findUnique({
    where: { email: data.email },
    include: {
      _count: {
        select: { orders: true, wishlist: true },
      },
    },
  });

  if (!user) {
    const error: any = new Error('Credenciales inválidas');
    error.statusCode = 401;
    throw error;
  }

  const isValidPassword = await comparePassword(data.password, user.password_hash);

  if (!isValidPassword) {
    const error: any = new Error('Credenciales inválidas');
    error.statusCode = 401;
    throw error;
  }

  if (user.activo === false) {
    const error: any = new Error('Tu cuenta se encuentra suspendida. Contacta al administrador.');
    error.statusCode = 403;
    throw error;
  }

  const token = generateToken({ id: user.id, rol: user.rol });

  return {
    user: formatUserProfile(user),
    token,
  };
};

export const getUserProfile = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      _count: {
        select: { orders: true, wishlist: true },
      },
    },
  });

  if (!user) {
    const error: any = new Error('Usuario no encontrado');
    error.statusCode = 404;
    throw error;
  }

  return formatUserProfile(user);
};

export const updateProfile = async (userId: string, data: UpdateProfileInput) => {
  if (data.tipo_documento === 'RUC' && data.num_documento && data.num_documento.trim().length !== 11) {
    const error: any = new Error('El RUC debe tener exactamente 11 dígitos.');
    error.statusCode = 400;
    throw error;
  }

  const updateData: any = {};
  if (data.nombre_completo !== undefined) updateData.nombre_completo = data.nombre_completo.trim();
  if (data.tipo_documento !== undefined) updateData.tipo_documento = data.tipo_documento;
  if (data.num_documento !== undefined) updateData.num_documento = data.num_documento.trim();
  if (data.telefono !== undefined) updateData.telefono = data.telefono?.trim() || null;
  if (data.direccion_defecto !== undefined) updateData.direccion_defecto = data.direccion_defecto?.trim() || null;
  if (data.distrito_ciudad !== undefined) updateData.distrito_ciudad = data.distrito_ciudad?.trim() || null;
  if (data.referencia_envio !== undefined) updateData.referencia_envio = data.referencia_envio?.trim() || null;
  if (data.mapa_lat !== undefined) updateData.mapa_lat = data.mapa_lat;
  if (data.mapa_lng !== undefined) updateData.mapa_lng = data.mapa_lng;

  const user = await prisma.user.update({
    where: { id: userId },
    data: updateData,
    include: {
      _count: {
        select: { orders: true, wishlist: true },
      },
    },
  });

  return formatUserProfile(user);
};

export const changeUserPassword = async (userId: string, data: ChangePasswordInput) => {
  const user = await prisma.user.findUnique({ where: { id: userId } });

  if (!user) {
    const error: any = new Error('Usuario no encontrado');
    error.statusCode = 404;
    throw error;
  }

  const validCurrent = await comparePassword(data.currentPassword, user.password_hash);
  if (!validCurrent) {
    const error: any = new Error('La contraseña actual que ingresaste no es correcta.');
    error.statusCode = 400;
    throw error;
  }

  const newHash = await hashPassword(data.newPassword);
  await prisma.user.update({
    where: { id: userId },
    data: { password_hash: newHash },
  });

  return { updated: true };
};
