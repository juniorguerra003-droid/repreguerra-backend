import { Request, Response } from 'express';
import { catchAsync } from '../utils/catchAsync';
import * as adminUserService from '../services/adminUser.service';
import { getAuditLogs, recordAudit } from '../services/audit.service';
import prisma from '../config/prisma';

export const getUsers = catchAsync(async (req: Request, res: Response) => {
  const users = await adminUserService.listUsers({
    rol: req.query.rol as string | undefined,
    search: req.query.search as string | undefined,
  });

  res.json({ success: true, data: users });
});

export const createUser = catchAsync(async (req: Request, res: Response) => {
  const created = await adminUserService.createUserByAdmin(req.body);

  await recordAudit({
    userId: req.user?.id,
    userRol: req.user?.rol,
    accion: 'USUARIO_CREADO',
    modulo: 'USUARIOS',
    entidadId: created.id,
    detalle: `Creó usuario ${created.nombre_completo} (${created.email}) con rol ${created.rol}`,
  });

  res.status(201).json({ success: true, data: created });
});

export const updateUser = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const actorId = req.user!.id;

  const { user, resumenCambios } = await adminUserService.updateUserByAdmin(id, actorId, req.body);

  await recordAudit({
    userId: actorId,
    userRol: req.user?.rol,
    accion: 'USUARIO_ACTUALIZADO',
    modulo: 'USUARIOS',
    entidadId: user.id,
    detalle: resumenCambios,
  });

  res.json({ success: true, data: user, message: resumenCambios });
});

export const getAuditHistory = catchAsync(async (req: Request, res: Response) => {
  const modulo = req.query.modulo as string | undefined;
  const limit = req.query.limit ? Number(req.query.limit) : 60;

  const logs = await getAuditLogs({ modulo, limit });
  res.json({ success: true, data: logs });
});

export const getNotificationHistory = catchAsync(async (req: Request, res: Response) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 150);
  const logs = await prisma.notificationLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: limit,
  });

  res.json({ success: true, data: logs });
});
