import { Role } from '@prisma/client';
import prisma from '../config/prisma';
import { hashPassword } from '../utils/hash';
import { z } from 'zod';
import { createAdminUserSchema, updateAdminUserSchema } from '../schemas/adminUser.schema';

type CreateAdminUserInput = z.infer<typeof createAdminUserSchema>['body'];
type UpdateAdminUserInput = z.infer<typeof updateAdminUserSchema>['body'];

function createHttpError(message: string, statusCode: number) {
  const err: any = new Error(message);
  err.statusCode = statusCode;
  return err;
}

const USER_SAFE_SELECT = {
  id: true,
  nombre_completo: true,
  tipo_documento: true,
  num_documento: true,
  email: true,
  telefono: true,
  direccion_defecto: true,
  rol: true,
  activo: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: { orders: true },
  },
} as const;

export const listUsers = async (filters?: { rol?: string; search?: string }) => {
  const where: any = {};

  if (filters?.rol && filters.rol !== 'TODOS') {
    where.rol = filters.rol as Role;
  }

  if (filters?.search && filters.search.trim() !== '') {
    const q = filters.search.trim();
    where.OR = [
      { nombre_completo: { contains: q, mode: 'insensitive' } },
      { email: { contains: q, mode: 'insensitive' } },
      { num_documento: { contains: q, mode: 'insensitive' } },
    ];
  }

  return prisma.user.findMany({
    where,
    select: USER_SAFE_SELECT,
    orderBy: [{ createdAt: 'desc' }],
  });
};

export const createUserByAdmin = async (data: CreateAdminUserInput) => {
  const emailNormalized = data.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email: emailNormalized } });
  if (existing) {
    throw createHttpError('Ya existe un usuario registrado con ese correo electrónico.', 400);
  }

  const passwordHash = await hashPassword(data.password);

  return prisma.user.create({
    data: {
      nombre_completo: data.nombre_completo.trim(),
      tipo_documento: data.tipo_documento,
      num_documento: data.num_documento.trim(),
      email: emailNormalized,
      password_hash: passwordHash,
      telefono: data.telefono?.trim() || null,
      rol: data.rol,
      activo: data.activo ?? true,
    },
    select: USER_SAFE_SELECT,
  });
};

export const updateUserByAdmin = async (
  targetId: string,
  actorId: string,
  data: UpdateAdminUserInput
) => {
  const existing = await prisma.user.findUnique({ where: { id: targetId } });
  if (!existing) {
    throw createHttpError('Usuario no encontrado.', 404);
  }

  if (targetId === actorId) {
    if (data.activo === false) {
      throw createHttpError('No puedes suspender tu propia cuenta activa.', 400);
    }
    if (data.rol && data.rol !== 'SUPER_ADMIN') {
      throw createHttpError('No puedes quitarte el rol de SUPER_ADMIN a ti mismo.', 400);
    }
  }

  const updatePayload: any = {};
  const cambios: string[] = [];

  if (data.nombre_completo !== undefined && data.nombre_completo.trim() !== existing.nombre_completo) {
    updatePayload.nombre_completo = data.nombre_completo.trim();
    cambios.push(`nombre a "${updatePayload.nombre_completo}"`);
  }
  if (data.tipo_documento !== undefined && data.tipo_documento !== existing.tipo_documento) {
    updatePayload.tipo_documento = data.tipo_documento;
  }
  if (data.num_documento !== undefined && data.num_documento.trim() !== existing.num_documento) {
    updatePayload.num_documento = data.num_documento.trim();
  }
  if (data.telefono !== undefined) {
    updatePayload.telefono = data.telefono?.trim() || null;
  }
  if (data.rol !== undefined && data.rol !== existing.rol) {
    updatePayload.rol = data.rol;
    cambios.push(`rol de ${existing.rol} a ${data.rol}`);
  }
  if (data.activo !== undefined && data.activo !== existing.activo) {
    updatePayload.activo = data.activo;
    cambios.push(data.activo ? 'cuenta reactivada' : 'cuenta suspendida');
  }
  if (data.password && data.password.trim().length >= 10) {
    updatePayload.password_hash = await hashPassword(data.password.trim());
    cambios.push('contraseña restablecida');
  }

  const updated = await prisma.user.update({
    where: { id: targetId },
    data: updatePayload,
    select: USER_SAFE_SELECT,
  });

  return {
    user: updated,
    resumenCambios:
      cambios.length > 0
        ? `Actualizó a ${updated.nombre_completo} (${cambios.join(', ')})`
        : `Actualizó datos de ${updated.nombre_completo}`,
  };
};
