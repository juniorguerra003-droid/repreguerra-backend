import { OrderStatus } from '@prisma/client';
import prisma from '../config/prisma';

const VALID_ORDER_STATUSES: OrderStatus[] = [
    OrderStatus.PENDIENTE,
    OrderStatus.PROCESANDO,
    OrderStatus.ENVIADO,
    OrderStatus.COMPLETADO,
    OrderStatus.CANCELADO,
];

function createHttpError(message: string, statusCode: number) {
    const error: any = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function formatLimaDate(date: Date): string {
    // Perú usa UTC-5 todo el año
    const limaMs = date.getTime() - 5 * 60 * 60 * 1000;
    return new Date(limaMs).toISOString().split('T')[0];
}

export const checkout = async (body: any, userId?: string) => {
    const { items, direccion_envio, comprobante_url } = body;

    if (!items || items.length === 0) {
        throw createHttpError('El carrito no puede estar vacío.', 400);
    }

    const nuevoPedido = await prisma.$transaction(async (tx) => {
        let totalAcumulado = 0;
        const itemsParaGuardar = [];

        for (const item of items) {
            const productoReal = await tx.product.findUnique({
                where: { id: item.productId }
            });

            if (!productoReal || !productoReal.estado) {
                throw createHttpError(`El producto ${item.nombre || 'desconocido'} ya no está disponible.`, 400);
            }

            if (productoReal.stock < item.cantidad) {
                throw createHttpError(`Stock insuficiente para ${productoReal.nombre}. Quedan ${productoReal.stock}.`, 400);
            }

            // Respetar precio de oferta activo igual que en la tienda
            const precioOfertaNum = productoReal.precioOferta ? Number(productoReal.precioOferta) : 0;
            const precioUnitario =
                productoReal.enOferta && precioOfertaNum > 0
                    ? precioOfertaNum
                    : Number(productoReal.precio);

            totalAcumulado += precioUnitario * item.cantidad;

            itemsParaGuardar.push({
                productId: productoReal.id,
                cantidad: item.cantidad,
                precio_unitario: precioUnitario
            });

            await tx.product.update({
                where: { id: productoReal.id },
                data: { stock: productoReal.stock - item.cantidad }
            });
        }

        const order = await tx.order.create({
            data: {
                userId: userId || null,
                total: totalAcumulado,
                direccion_envio: direccion_envio || 'No especificada',
                estado_pedido: 'PENDIENTE',
                orderItems: {
                    create: itemsParaGuardar
                }
            },
            include: {
                orderItems: true
            }
        });

        // Registro de pago preservado para futura activación de pasarela/métodos de pago
        if (process.env.PAYMENTS_ENABLED === 'true' && body.metodo_pago) {
            await tx.payment.create({
                data: {
                    orderId: order.id,
                    metodo_pago: body.metodo_pago,
                    estado_pago: 'PENDIENTE',
                    ...(comprobante_url ? { comprobante_url } : {}),
                }
            });
        }

        return order;
    });

    return nuevoPedido;
};

export const getUserOrders = async (userId: string) => {
    return prisma.order.findMany({
        where: { userId },
        include: { orderItems: { include: { product: true } }, payment: true, invoice: true },
        orderBy: { createdAt: 'desc' }
    });
};

export const getOrderById = async (orderId: string, userId: string, userRol: string) => {
    const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: { orderItems: { include: { product: true } }, payment: true, invoice: true }
    });

    if (!order) throw createHttpError('Pedido no encontrado', 404);

    if (!['SUPER_ADMIN', 'VENDEDOR', 'ALMACEN'].includes(userRol) && order.userId !== userId) {
        throw createHttpError('No tienes permiso para ver este pedido', 403);
    }

    return order;
};

export const getAllOrders = async () => {
    return prisma.order.findMany({
        include: { 
            orderItems: { include: { product: true } }, 
            payment: true,
            invoice: true,
            user: {
                select: {
                    id: true,
                    nombre_completo: true,
                    email: true,
                    telefono: true,
                    tipo_documento: true,
                    num_documento: true,
                }
            }
        },
        orderBy: { createdAt: 'desc' }
    });
};

export const updateOrderStatus = async (id: string, nuevoEstado: string) => {
    if (!VALID_ORDER_STATUSES.includes(nuevoEstado as OrderStatus)) {
        throw createHttpError(`Estado inválido. Valores permitidos: ${VALID_ORDER_STATUSES.join(', ')}`, 400);
    }

    const nextStatus = nuevoEstado as OrderStatus;

    return prisma.$transaction(async (tx) => {
        const order = await tx.order.findUnique({
            where: { id },
            include: { orderItems: true, payment: true }
        });

        if (!order) {
            throw createHttpError('Pedido no encontrado', 404);
        }

        // Si se cancela por primera vez, devolver stock a los productos
        if (order.estado_pedido !== OrderStatus.CANCELADO && nextStatus === OrderStatus.CANCELADO) {
            for (const item of order.orderItems) {
                await tx.product.update({
                    where: { id: item.productId },
                    data: { stock: { increment: item.cantidad } }
                });
            }
        } else if (order.estado_pedido === OrderStatus.CANCELADO && nextStatus !== OrderStatus.CANCELADO) {
            // Si se reactiva desde CANCELADO, validar y descontar stock nuevamente
            for (const item of order.orderItems) {
                const product = await tx.product.findUnique({ where: { id: item.productId } });
                if (!product || product.stock < item.cantidad) {
                    throw createHttpError(`Stock insuficiente para reactivar el producto ${product?.nombre || item.productId}`, 400);
                }
                await tx.product.update({
                    where: { id: item.productId },
                    data: { stock: { decrement: item.cantidad } }
                });
            }
        }

        return tx.order.update({
            where: { id },
            data: { estado_pedido: nextStatus }
        });
    });
};

export const getDashboardStats = async () => {
    const ingresos = await prisma.order.aggregate({
        _sum: { total: true },
        where: { estado_pedido: { not: OrderStatus.CANCELADO } }
    });

    const totalPedidos = await prisma.order.count();

    const pedidosPorEstado = await prisma.order.groupBy({
        by: ['estado_pedido'],
        _count: { estado_pedido: true }
    });

    return {
        ingresosTotales: ingresos._sum?.total || 0,
        pedidosTotales: totalPedidos,
        resumenEstados: pedidosPorEstado.map(item => ({
            estado: item.estado_pedido,
            cantidad: item._count.estado_pedido
        }))
    };
};

export const getWeeklyAnalytics = async () => {
    const sieteDiasAtras = new Date();
    sieteDiasAtras.setDate(sieteDiasAtras.getDate() - 7);

    const pedidos = await prisma.order.findMany({
        where: {
            createdAt: {
                gte: sieteDiasAtras
            }
        },
        select: {
            createdAt: true,
            total: true,
            estado_pedido: true
        }
    });

    const ventasPorDiaMap = new Map<string, { fecha: string, total: number, cantidad: number }>();
    
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const fechaStr = formatLimaDate(d);
        ventasPorDiaMap.set(fechaStr, { fecha: fechaStr, total: 0, cantidad: 0 });
    }

    const pedidosPorEstadoMap = new Map<string, number>();

    pedidos.forEach(p => {
        const fechaStr = formatLimaDate(p.createdAt);
        
        if (ventasPorDiaMap.has(fechaStr) && p.estado_pedido !== 'CANCELADO') {
            const current = ventasPorDiaMap.get(fechaStr)!;
            current.total += Number(p.total);
            current.cantidad += 1;
        }

        const estado = p.estado_pedido;
        pedidosPorEstadoMap.set(estado, (pedidosPorEstadoMap.get(estado) || 0) + 1);
    });

    const ventasPorDia = Array.from(ventasPorDiaMap.values());
    const pedidosPorEstado = Array.from(pedidosPorEstadoMap.entries()).map(([estado, cantidad]) => ({
        estado,
        cantidad
    }));

    return {
        ventasPorDia,
        pedidosPorEstado
    };
};