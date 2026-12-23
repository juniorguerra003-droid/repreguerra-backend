import { Request, Response } from 'express';
import { ComplaintStatus, ComplaintType, ItemType } from '@prisma/client';
import prisma from '../config/prisma';
import { recordAudit } from '../services/audit.service';
import { notifyComplaintResolution } from '../services/notification.service';

const ALLOWED_COMPLAINT_STATUSES: ComplaintStatus[] = ['PENDIENTE', 'EN_PROCESO', 'RESUELTO'];
const ALLOWED_ITEM_TYPES: ItemType[] = ['PRODUCTO', 'SERVICIO'];
const ALLOWED_COMPLAINT_TYPES: ComplaintType[] = ['RECLAMO', 'QUEJA'];

export const createComplaint = async (req: Request, res: Response) => {
  try {
    const {
      nombres,
      documento,
      email,
      telefono,
      domicilio,
      tipoBien,
      montoReclamado,
      descripcionBien,
      tipoReclamo,
      detalle,
      pedido,
    } = req.body;

    if (!nombres || !documento || !email || !domicilio || !tipoBien || !descripcionBien || !tipoReclamo || !detalle || !pedido) {
      return res.status(400).json({ success: false, error: 'Faltan campos obligatorios' });
    }

    const itemType = String(tipoBien).trim().toUpperCase() as ItemType;
    const complaintType = String(tipoReclamo).trim().toUpperCase() as ComplaintType;

    if (!ALLOWED_ITEM_TYPES.includes(itemType)) {
      return res.status(400).json({ success: false, error: 'tipoBien debe ser PRODUCTO o SERVICIO' });
    }
    if (!ALLOWED_COMPLAINT_TYPES.includes(complaintType)) {
      return res.status(400).json({ success: false, error: 'tipoReclamo debe ser RECLAMO o QUEJA' });
    }

    let montoParsed: number | null = null;
    if (montoReclamado !== undefined && montoReclamado !== null && String(montoReclamado).trim() !== '') {
      const parsed = Number(montoReclamado);
      if (Number.isNaN(parsed) || parsed < 0) {
        return res.status(400).json({ success: false, error: 'El monto reclamado debe ser un número válido' });
      }
      montoParsed = parsed;
    }

    const complaint = await prisma.complaint.create({
      data: {
        nombres: String(nombres).trim(),
        documento: String(documento).trim(),
        email: String(email).trim(),
        telefono: telefono ? String(telefono).trim() : null,
        domicilio: String(domicilio).trim(),
        tipoBien: itemType,
        montoReclamado: montoParsed,
        descripcionBien: String(descripcionBien).trim(),
        tipoReclamo: complaintType,
        detalle: String(detalle).trim(),
        pedido: String(pedido).trim(),
      },
    });

    res.status(201).json({
      success: true,
      message: 'Reclamo registrado exitosamente',
      complaintId: complaint.id,
    });
  } catch (error) {
    console.error('Error al crear reclamo:', error);
    res.status(500).json({ success: false, error: 'Error interno del servidor' });
  }
};

export const getComplaints = async (_req: Request, res: Response) => {
  try {
    const complaints = await prisma.complaint.findMany({
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: complaints });
  } catch (error) {
    console.error('Error al obtener reclamos:', error);
    res.status(500).json({ success: false, error: 'Error interno del servidor' });
  }
};

export const updateComplaintStatus = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { estado, respuesta } = req.body;

    if (estado !== undefined && !ALLOWED_COMPLAINT_STATUSES.includes(estado)) {
      return res.status(400).json({
        success: false,
        message: 'Estado de reclamo inválido',
        error: 'Estado de reclamo inválido',
      });
    }

    const existing = await prisma.complaint.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Reclamo no encontrado', error: 'Reclamo no encontrado' });
    }

    const updated = await prisma.complaint.update({
      where: { id },
      data: {
        ...(estado !== undefined && { estado }),
        ...(respuesta !== undefined && { respuesta: String(respuesta).trim() || null }),
      },
    });

    await recordAudit({
      userId: req.user?.id,
      userRol: req.user?.rol,
      accion: 'RECLAMO_ACTUALIZADO',
      modulo: 'RECLAMOS',
      entidadId: updated.id,
      detalle: `Actualizó reclamo #${updated.id.slice(0, 8).toUpperCase()} a ${updated.estado}`,
    });

    let notification: any = null;
    if ((respuesta !== undefined && String(respuesta).trim() !== '') || updated.estado === 'RESUELTO') {
      try {
        notification = await notifyComplaintResolution(updated);
      } catch (notifyErr) {
        console.error('Error enviando notificación de reclamo:', notifyErr);
      }
    }

    res.json({ success: true, data: updated, notification });
  } catch (error) {
    console.error('Error al actualizar reclamo:', error);
    res.status(500).json({ success: false, error: 'Error al actualizar el reclamo' });
  }
};
