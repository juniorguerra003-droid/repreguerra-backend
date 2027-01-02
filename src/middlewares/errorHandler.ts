import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  _next: NextFunction
) => {
  const statusCode =
    typeof err?.statusCode === 'number' && err.statusCode >= 400 && err.statusCode < 600
      ? err.statusCode
      : 500;

  // Registro interno sin exponer detalles al cliente
  console.error(`[ERROR ${statusCode}] ${req.method} ${req.originalUrl}:`, err?.message || err);

  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: 'Error de validación',
      errors: err.errors.map((e) => ({ path: e.path, message: e.message })),
    });
  }

  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      success: false,
      message: 'El archivo excede el tamaño máximo permitido de 5 MB.',
    });
  }

  if (err?.code === 'P2002') {
    return res.status(400).json({
      success: false,
      message: 'Ya existe un registro con esos datos.',
    });
  }

  if (err?.code === 'P2025') {
    return res.status(404).json({
      success: false,
      message: 'Registro no encontrado.',
    });
  }

  if (err?.code === 'P2003') {
    return res.status(409).json({
      success: false,
      message: 'No se puede completar la operación porque existen registros asociados.',
    });
  }

  // En errores >= 500 nunca devolver err.message ni stack interno al navegador
  const safeMessage =
    statusCode >= 500
      ? 'Error interno del servidor'
      : err?.message || 'No se pudo procesar la solicitud';

  return res.status(statusCode).json({
    success: false,
    message: safeMessage,
  });
};
