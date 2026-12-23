import prisma from '../config/prisma';

export interface RecordAuditParams {
  userId?: string | null;
  userNombre?: string;
  userRol?: string;
  accion: string;
  modulo: 'USUARIOS' | 'PRODUCTOS' | 'PEDIDOS' | 'RECLAMOS' | 'COMPROBANTES' | 'SISTEMA';
  entidadId?: string | null;
  detalle: string;
}

export const recordAudit = async (params: RecordAuditParams): Promise<void> => {
  try {
    let nombre = params.userNombre;
    let rol = params.userRol;

    if (params.userId && (!nombre || !rol)) {
      const actor = await prisma.user.findUnique({
        where: { id: params.userId },
        select: { nombre_completo: true, rol: true },
      });
      if (actor) {
        nombre = nombre || actor.nombre_completo;
        rol = rol || actor.rol;
      }
    }

    await prisma.auditLog.create({
      data: {
        userId: params.userId || null,
        userNombre: nombre || 'Sistema',
        userRol: rol || 'SISTEMA',
        accion: params.accion,
        modulo: params.modulo,
        entidadId: params.entidadId || null,
        detalle: params.detalle,
      },
    });
  } catch (err) {
    console.error('Error registrando auditoría:', err);
  }
};

export const getAuditLogs = async (filters?: { modulo?: string; limit?: number }) => {
  const take = Math.min(Math.max(filters?.limit || 60, 1), 200);
  return prisma.auditLog.findMany({
    where: filters?.modulo && filters.modulo !== 'TODOS' ? { modulo: filters.modulo } : undefined,
    orderBy: { createdAt: 'desc' },
    take,
  });
};
