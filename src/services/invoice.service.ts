import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { InvoiceType } from '@prisma/client';
import prisma from '../config/prisma';

const COMPANY_INFO = {
  legalName: process.env.COMPANY_LEGAL_NAME || 'REPRESENTACIONES GUERRA S.A.C.',
  ruc: process.env.COMPANY_RUC || '20517482910',
  address: process.env.COMPANY_ADDRESS || 'Jr. Pachitea 373, Cercado de Lima - Lima',
  email: process.env.COMPANY_EMAIL || 'repre_guerra@hotmail.com',
  phone: process.env.COMPANY_PHONE || '+51 998 264 982',
};

function createHttpError(message: string, statusCode: number) {
  const err: any = new Error(message);
  err.statusCode = statusCode;
  return err;
}

export interface EmitInvoiceOptions {
  tipo?: 'BOLETA' | 'FACTURA';
  clienteNombre?: string;
  clienteTipoDoc?: 'DNI' | 'RUC';
  clienteNumDoc?: string;
  clienteDireccion?: string;
}

export const getOrderWithInvoiceDetails = async (orderId: string) => {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      user: {
        select: {
          id: true,
          nombre_completo: true,
          email: true,
          telefono: true,
          tipo_documento: true,
          num_documento: true,
          direccion_defecto: true,
        },
      },
      payment: true,
      invoice: true,
      orderItems: {
        include: {
          product: {
            select: {
              id: true,
              nombre: true,
              sku: true,
            },
          },
        },
      },
    },
  });

  if (!order) {
    throw createHttpError('Pedido no encontrado', 404);
  }

  return order;
};

export const ensureOrderInvoice = async (orderId: string, options?: EmitInvoiceOptions) => {
  const order = await getOrderWithInvoiceDetails(orderId);

  if (order.invoice && !options?.tipo && !options?.clienteNumDoc) {
    return { invoice: order.invoice, order };
  }

  const defaultDocType =
    options?.clienteTipoDoc ||
    (order.user?.tipo_documento === 'RUC' ? 'RUC' : 'DNI');
  const defaultDocNum =
    options?.clienteNumDoc?.trim() ||
    order.user?.num_documento ||
    '00000000';

  const tipo: InvoiceType =
    options?.tipo ||
    (defaultDocType === 'RUC' || defaultDocNum.length === 11 ? 'FACTURA' : 'BOLETA');

  const clienteNombre =
    options?.clienteNombre?.trim() ||
    order.user?.nombre_completo ||
    'CLIENTE VARIOS';

  const clienteDireccion =
    options?.clienteDireccion?.trim() ||
    order.direccion_envio ||
    order.user?.direccion_defecto ||
    'Lima, Perú';

  const totalNum = Number(Number(order.total).toFixed(2));
  const subtotalNum = Number((totalNum / 1.18).toFixed(2));
  const igvNum = Number((totalNum - subtotalNum).toFixed(2));

  if (order.invoice) {
    // Si ya existe comprobante y solo se actualizan datos del receptor del mismo tipo
    if (order.invoice.tipo === tipo) {
      const updatedInvoice = await prisma.invoice.update({
        where: { id: order.invoice.id },
        data: {
          clienteNombre,
          clienteTipoDoc: tipo === 'FACTURA' ? 'RUC' : defaultDocType,
          clienteNumDoc: defaultDocNum,
          clienteDireccion,
          subtotal: subtotalNum,
          igv: igvNum,
          total: totalNum,
        },
      });
      return { invoice: updatedInvoice, order };
    }
  }

  const serie = tipo === 'FACTURA' ? 'F001' : 'B001';

  const invoice = await prisma.$transaction(async (tx) => {
    if (order.invoice) {
      await tx.invoice.delete({ where: { id: order.invoice.id } });
    }

    const agg = await tx.invoice.aggregate({
      where: { serie },
      _max: { correlativo: true },
    });

    const nextCorrelativo = (agg._max.correlativo || 0) + 1;
    const numeroCompleto = `${serie}-${String(nextCorrelativo).padStart(6, '0')}`;

    return tx.invoice.create({
      data: {
        orderId: order.id,
        tipo,
        serie,
        correlativo: nextCorrelativo,
        numeroCompleto,
        clienteNombre,
        clienteTipoDoc: tipo === 'FACTURA' ? 'RUC' : defaultDocType,
        clienteNumDoc: defaultDocNum,
        clienteDireccion,
        subtotal: subtotalNum,
        igv: igvNum,
        total: totalNum,
      },
    });
  });

  return { invoice, order };
};

export const generateInvoicePdfBuffer = async (orderId: string) => {
  const { invoice, order } = await ensureOrderInvoice(orderId);

  const fechaEmision = new Date(invoice.emitidoAt);
  const fechaISO = fechaEmision.toISOString().split('T')[0];
  const tipoSunat = invoice.tipo === 'FACTURA' ? '01' : '03';
  const qrPayload = [
    COMPANY_INFO.ruc,
    tipoSunat,
    invoice.serie,
    String(invoice.correlativo).padStart(6, '0'),
    Number(invoice.igv).toFixed(2),
    Number(invoice.total).toFixed(2),
    fechaISO,
    invoice.clienteTipoDoc,
    invoice.clienteNumDoc,
  ].join('|');

  const qrBuffer = await QRCode.toBuffer(qrPayload, {
    type: 'png',
    width: 110,
    margin: 1,
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });

  const buffer = await new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 42 });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Franja superior corporativa
    doc.rect(0, 0, doc.page.width, 8).fill('#1d4ed8');

    // Logo / Iniciales RG
    doc.roundedRect(42, 32, 46, 46, 10).fill('#0f172a');
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(17).text('RG', 42, 47, {
      width: 46,
      align: 'center',
    });

    // Datos de la Empresa
    doc
      .fillColor('#0f172a')
      .font('Helvetica-Bold')
      .fontSize(13)
      .text(COMPANY_INFO.legalName, 100, 34, { width: 255 });

    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(8.5)
      .text('Tecnología Eléctrica, Seguridad y Telecomunicaciones', 100, 51)
      .text(COMPANY_INFO.address, 100, 64)
      .text(`Tel: ${COMPANY_INFO.phone}  |  Email: ${COMPANY_INFO.email}`, 100, 77);

    // Recuadro oficial RUC / Tipo Comprobante (derecha)
    const boxX = 372;
    const boxY = 28;
    const boxW = 181;
    const boxH = 74;

    doc.roundedRect(boxX, boxY, boxW, boxH, 8).lineWidth(1.5).strokeColor('#1d4ed8').stroke();
    doc.rect(boxX, boxY + 23, boxW, 26).fill('#eff6ff');

    doc
      .fillColor('#0f172a')
      .font('Helvetica-Bold')
      .fontSize(10)
      .text(`R.U.C. ${COMPANY_INFO.ruc}`, boxX, boxY + 7, { width: boxW, align: 'center' });

    doc
      .fillColor('#1d4ed8')
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .text(
        invoice.tipo === 'FACTURA' ? 'FACTURA ELECTRÓNICA' : 'BOLETA DE VENTA ELECTRÓNICA',
        boxX + 4,
        boxY + 31,
        { width: boxW - 8, align: 'center' }
      );

    doc
      .fillColor('#0f172a')
      .font('Helvetica-Bold')
      .fontSize(11)
      .text(invoice.numeroCompleto, boxX, boxY + 55, { width: boxW, align: 'center' });

    // Tarjeta Datos del Receptor
    const clientY = 118;
    doc
      .roundedRect(42, clientY, 511, 78, 8)
      .fillAndStroke('#f8fafc', '#e2e8f0');

    doc.fillColor('#64748b').font('Helvetica-Bold').fontSize(8);
    doc.text('CLIENTE / RAZÓN SOCIAL:', 54, clientY + 12);
    doc.text(`${invoice.clienteTipoDoc}:`, 54, clientY + 32);
    doc.text('DIRECCIÓN:', 54, clientY + 52);

    doc.text('FECHA EMISIÓN:', 360, clientY + 12);
    doc.text('MONEDA:', 360, clientY + 32);
    doc.text('MÉTODO PAGO:', 360, clientY + 52);

    doc.fillColor('#0f172a').font('Helvetica').fontSize(8.8);
    doc.text(invoice.clienteNombre.slice(0, 46), 170, clientY + 12, { width: 180 });
    doc.text(invoice.clienteNumDoc, 170, clientY + 32);
    doc.text((invoice.clienteDireccion || 'No especificada').slice(0, 52), 170, clientY + 52, {
      width: 180,
    });

    doc.text(
      fechaEmision.toLocaleDateString('es-PE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }),
      440,
      clientY + 12
    );
    doc.text('SOLES (PEN)', 440, clientY + 32);
    doc.text(order.payment?.metodo_pago || 'TRANSFERENCIA', 440, clientY + 52);

    // Tabla de Productos
    let y = 214;
    doc.roundedRect(42, y, 511, 24, 6).fill('#0f172a');
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(8.5);
    doc.text('CANT.', 52, y + 8, { width: 38 });
    doc.text('SKU', 95, y + 8, { width: 75 });
    doc.text('DESCRIPCIÓN', 175, y + 8, { width: 220 });
    doc.text('P. UNIT.', 400, y + 8, { width: 68, align: 'right' });
    doc.text('IMPORTE', 475, y + 8, { width: 68, align: 'right' });

    y += 28;

    order.orderItems.forEach((item, index) => {
      if (y > 660) {
        doc.addPage();
        y = 48;
      }

      if (index % 2 === 1) {
        doc.rect(42, y - 3, 511, 22).fill('#f8fafc');
      }

      const unitPrice = Number(item.precio_unitario);
      const lineTotal = unitPrice * item.cantidad;

      doc.fillColor('#0f172a').font('Helvetica').fontSize(8.5);
      doc.text(String(item.cantidad), 52, y + 3, { width: 38 });
      doc.fillColor('#475569').text(item.product?.sku || '-', 95, y + 3, { width: 75 });
      doc
        .fillColor('#0f172a')
        .text((item.product?.nombre || 'Producto').slice(0, 48), 175, y + 3, { width: 220 });
      doc.text(`S/ ${unitPrice.toFixed(2)}`, 400, y + 3, { width: 68, align: 'right' });
      doc
        .font('Helvetica-Bold')
        .text(`S/ ${lineTotal.toFixed(2)}`, 475, y + 3, { width: 68, align: 'right' });

      y += 22;
    });

    doc
      .moveTo(42, y + 4)
      .lineTo(553, y + 4)
      .lineWidth(0.8)
      .strokeColor('#cbd5e1')
      .stroke();

    // Sección Inferior: QR + Totales
    const footerTop = Math.max(y + 20, 430);

    doc.image(qrBuffer, 42, footerTop, { width: 92, height: 92 });

    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(8)
      .text(
        `Representación impresa de la ${
          invoice.tipo === 'FACTURA' ? 'Factura Electrónica' : 'Boleta de Venta Electrónica'
        }.`,
        146,
        footerTop + 12,
        { width: 185 }
      )
      .text(`Orden asociada: #${order.id.slice(0, 8).toUpperCase()}`, 146, footerTop + 38)
      .text(`Estado de pedido: ${order.estado_pedido}`, 146, footerTop + 52)
      .text('Gracias por su preferencia.', 146, footerTop + 70);

    // Caja Totales
    const totX = 352;
    const totW = 201;
    doc.roundedRect(totX, footerTop, totW, 92, 8).fillAndStroke('#f8fafc', '#e2e8f0');

    doc.fillColor('#475569').font('Helvetica').fontSize(9);
    doc.text('Op. Gravada (Subtotal):', totX + 12, footerTop + 12);
    doc.text('I.G.V. (18%):', totX + 12, footerTop + 32);

    doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(9);
    doc.text(`S/ ${Number(invoice.subtotal).toFixed(2)}`, totX + 115, footerTop + 12, {
      width: 74,
      align: 'right',
    });
    doc.text(`S/ ${Number(invoice.igv).toFixed(2)}`, totX + 115, footerTop + 32, {
      width: 74,
      align: 'right',
    });

    doc.roundedRect(totX + 8, footerTop + 54, totW - 16, 30, 6).fill('#1d4ed8');
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(9.5);
    doc.text('IMPORTE TOTAL:', totX + 16, footerTop + 64);
    doc.fontSize(11).text(`S/ ${Number(invoice.total).toFixed(2)}`, totX + 100, footerTop + 63, {
      width: 85,
      align: 'right',
    });

    doc.end();
  });

  return {
    buffer,
    filename: `Comprobante_${invoice.numeroCompleto}.pdf`,
    invoice,
    order,
  };
};
