import nodemailer from 'nodemailer';
import prisma from '../config/prisma';
import { generateInvoicePdfBuffer } from './invoice.service';

export function normalizePeruPhone(phone?: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 9 && digits.startsWith('9')) {
    return `51${digits}`;
  }
  if (digits.length >= 10) {
    return digits;
  }
  return null;
}

export function buildCustomerWhatsAppUrl(phone?: string | null, message = ''): string | null {
  const normalized = normalizePeruPhone(phone);
  if (!normalized) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function dispatchEmailNotification(params: {
  to?: string | null;
  subject: string;
  html: string;
  text: string;
  tipo: 'PEDIDO_ESTADO' | 'COMPROBANTE_PDF' | 'RECLAMO_RESPUESTA';
  orderId?: string;
  complaintId?: string;
  attachments?: Array<{ filename: string; content: Buffer; contentType?: string }>;
}): Promise<{ sent: boolean; status: string }> {
  if (!params.to) {
    return { sent: false, status: 'SIN_EMAIL' };
  }

  if (!isSmtpConfigured()) {
    await prisma.notificationLog.create({
      data: {
        canal: 'EMAIL',
        tipo: params.tipo,
        destinatario: params.to,
        asunto: params.subject,
        mensaje: params.text,
        estadoEnvio: 'SIMULADO_SIN_SMTP',
        orderId: params.orderId || null,
        complaintId: params.complaintId || null,
      },
    });
    return { sent: false, status: 'SIMULADO_SIN_SMTP' };
  }

  try {
    const port = Number(process.env.SMTP_PORT || 587);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM || `"Representaciones Guerra S.A.C." <${process.env.SMTP_USER}>`,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html,
      attachments: params.attachments,
    });

    await prisma.notificationLog.create({
      data: {
        canal: 'EMAIL',
        tipo: params.tipo,
        destinatario: params.to,
        asunto: params.subject,
        mensaje: params.text,
        estadoEnvio: 'ENVIADO_SMTP',
        orderId: params.orderId || null,
        complaintId: params.complaintId || null,
      },
    });

    return { sent: true, status: 'ENVIADO_SMTP' };
  } catch (err) {
    console.error('Error enviando correo SMTP:', err);
    await prisma.notificationLog.create({
      data: {
        canal: 'EMAIL',
        tipo: params.tipo,
        destinatario: params.to,
        asunto: params.subject,
        mensaje: params.text,
        estadoEnvio: 'ERROR_SMTP',
        orderId: params.orderId || null,
        complaintId: params.complaintId || null,
      },
    });
    return { sent: false, status: 'ERROR_SMTP' };
  }
}

export async function notifyOrderStatusAndInvoice(orderId: string) {
  const { buffer, filename, invoice, order } = await generateInvoicePdfBuffer(orderId);
  const shortOrder = order.id.slice(0, 8).toUpperCase();
  const clientName = order.user?.nombre_completo || invoice.clienteNombre || 'Cliente';
  const totalFormatted = Number(order.total).toFixed(2);

  const statusTextMap: Record<string, string> = {
    PENDIENTE: 'se encuentra PENDIENTE de validación',
    PROCESANDO: 'fue confirmado y está en preparación (PROCESANDO)',
    ENVIADO: 'ha sido ENVIADO a tu dirección de entrega',
    COMPLETADO: 'ha sido ENTREGADO y COMPLETADO con éxito',
    CANCELADO: 'ha sido CANCELADO',
  };

  const humanStatus = statusTextMap[order.estado_pedido] || `cambió a ${order.estado_pedido}`;

  const whatsappMessage =
    `Hola ${clientName}, te saludamos de *Representaciones Guerra S.A.C.*\n\n` +
    `Tu pedido *#${shortOrder}* ${humanStatus}.\n` +
    `Comprobante electrónico: *${invoice.numeroCompleto}* (${invoice.tipo})\n` +
    `Importe Total: *S/ ${totalFormatted}* (Inc. IGV 18%)\n` +
    `Dirección: ${order.direccion_envio}\n\n` +
    `Gracias por tu compra.`;

  const whatsappUrl = buildCustomerWhatsAppUrl(order.user?.telefono, whatsappMessage);

  await prisma.notificationLog.create({
    data: {
      canal: 'WHATSAPP',
      tipo: 'PEDIDO_ESTADO',
      destinatario: order.user?.telefono || 'Sin teléfono registrado',
      asunto: `Pedido #${shortOrder} -> ${order.estado_pedido}`,
      mensaje: whatsappMessage,
      estadoEnvio: whatsappUrl ? 'ENLACE_LISTO' : 'SIN_TELEFONO',
      orderId: order.id,
    },
  });

  const emailSubject = `Representaciones Guerra S.A.C. · Pedido #${shortOrder} (${order.estado_pedido}) - ${invoice.numeroCompleto}`;
  const emailHtml = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a;">
      <div style="background: #0f172a; color: #ffffff; padding: 20px 24px; border-radius: 12px 12px 0 0;">
        <h2 style="margin: 0; font-size: 18px;">Representaciones Guerra S.A.C.</h2>
        <p style="margin: 4px 0 0; font-size: 12px; color: #93c5fd;">Actualización de Pedido y Comprobante Electrónico</p>
      </div>
      <div style="border: 1px solid #e2e8f0; border-top: none; padding: 24px; border-radius: 0 0 12px 12px;">
        <p>Hola <strong>${escapeHtml(clientName)}</strong>,</p>
        <p>Te informamos que tu pedido <strong>#${escapeHtml(shortOrder)}</strong> ${escapeHtml(humanStatus)}.</p>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; padding: 14px; border-radius: 8px; margin: 16px 0;">
          <p style="margin: 4px 0;"><strong>Comprobante:</strong> ${escapeHtml(invoice.tipo)} ${escapeHtml(invoice.numeroCompleto)}</p>
          <p style="margin: 4px 0;"><strong>Subtotal:</strong> S/ ${Number(invoice.subtotal).toFixed(2)}</p>
          <p style="margin: 4px 0;"><strong>IGV (18%):</strong> S/ ${Number(invoice.igv).toFixed(2)}</p>
          <p style="margin: 4px 0;"><strong>Importe Total:</strong> S/ ${escapeHtml(totalFormatted)}</p>
        </div>
        <p style="font-size: 13px; color: #475569;">Adjuntamos tu comprobante electrónico en formato PDF.</p>
      </div>
    </div>
  `;

  const emailResult = await dispatchEmailNotification({
    to: order.user?.email,
    subject: emailSubject,
    html: emailHtml,
    text: whatsappMessage,
    tipo: 'COMPROBANTE_PDF',
    orderId: order.id,
    attachments:
      order.estado_pedido !== 'CANCELADO'
        ? [{ filename, content: buffer, contentType: 'application/pdf' }]
        : undefined,
  });

  return {
    invoice,
    whatsappUrl,
    whatsappMessage,
    emailSent: emailResult.sent,
    emailStatus: emailResult.status,
  };
}

export async function notifyComplaintResolution(complaint: {
  id: string;
  nombres: string;
  email: string;
  telefono: string | null;
  tipoReclamo: string;
  descripcionBien: string;
  estado: string;
  respuesta: string | null;
}) {
  const shortId = complaint.id.slice(0, 8).toUpperCase();
  const respuestaTexto = complaint.respuesta || 'Su caso se encuentra en revisión por nuestro equipo.';

  const whatsappMessage =
    `Hola ${complaint.nombres}, te escribimos de *Representaciones Guerra S.A.C.*\n\n` +
    `Respecto a tu ${complaint.tipoReclamo.toLowerCase()} *#${shortId}* (${complaint.descripcionBien}):\n` +
    `Estado: *${complaint.estado}*\n` +
    `Respuesta oficial: ${respuestaTexto}`;

  const whatsappUrl = buildCustomerWhatsAppUrl(complaint.telefono, whatsappMessage);

  await prisma.notificationLog.create({
    data: {
      canal: 'WHATSAPP',
      tipo: 'RECLAMO_RESPUESTA',
      destinatario: complaint.telefono || 'Sin teléfono registrado',
      asunto: `Reclamo #${shortId} -> ${complaint.estado}`,
      mensaje: whatsappMessage,
      estadoEnvio: whatsappUrl ? 'ENLACE_LISTO' : 'SIN_TELEFONO',
      complaintId: complaint.id,
    },
  });

  const emailHtml = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a;">
      <div style="background: #1d4ed8; color: #ffffff; padding: 20px 24px; border-radius: 12px 12px 0 0;">
        <h2 style="margin: 0; font-size: 18px;">Libro de Reclamaciones · Respuesta Oficial</h2>
        <p style="margin: 4px 0 0; font-size: 12px;">Representaciones Guerra S.A.C. · Hoja #${shortId}</p>
      </div>
      <div style="border: 1px solid #e2e8f0; border-top: none; padding: 24px; border-radius: 0 0 12px 12px;">
        <p>Estimado(a) <strong>${escapeHtml(complaint.nombres)}</strong>,</p>
        <p>Hemos actualizado el estado de su ${escapeHtml(complaint.tipoReclamo.toLowerCase())} a <strong>${escapeHtml(complaint.estado)}</strong>.</p>
        <div style="background: #f8fafc; border-left: 4px solid #1d4ed8; padding: 14px; margin: 16px 0;">
          <p style="margin: 0; font-size: 13px; white-space: pre-wrap;">${escapeHtml(respuestaTexto)}</p>
        </div>
        <p style="font-size: 12px; color: #64748b;">Jr. Pachitea 373, Cercado de Lima | repre_guerra@hotmail.com</p>
      </div>
    </div>
  `;

  const emailResult = await dispatchEmailNotification({
    to: complaint.email,
    subject: `Respuesta a Hoja de Reclamación #${shortId} - Representaciones Guerra S.A.C.`,
    html: emailHtml,
    text: whatsappMessage,
    tipo: 'RECLAMO_RESPUESTA',
    complaintId: complaint.id,
  });

  return {
    whatsappUrl,
    whatsappMessage,
    emailSent: emailResult.sent,
    emailStatus: emailResult.status,
  };
}
