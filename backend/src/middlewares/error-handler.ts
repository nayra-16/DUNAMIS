import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import env from '../config/env';

/**
 * Custom Application Error Class
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;
  public readonly isOperational: boolean;

  constructor(message: string, statusCode = 500, code = 'INTERNAL_ERROR', details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;

    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export const errorHandler = (
  err: Error | AppError,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  // Log error
  console.error('❌ Error:', {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });

  // Zod validation errors
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid input data',
        details: err.errors.map(e => ({
          field: e.path.join('.'),
          message: e.message,
          code: e.code,
        })),
      },
    });
  }

  // Prisma errors
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    let message = 'Database error';
    let code = 'DATABASE_ERROR';
    let statusCode = 500;

    switch (err.code) {
      case 'P2002': // Unique constraint violation
        message = 'A record with this value already exists';
        code = 'DUPLICATE_ENTRY';
        statusCode = 409;
        break;
      case 'P2003': // Foreign key constraint violation
        message = 'Referenced record does not exist';
        code = 'FOREIGN_KEY_VIOLATION';
        statusCode = 400;
        break;
      case 'P2025': // Record not found
        message = 'Record not found';
        code = 'NOT_FOUND';
        statusCode = 404;
        break;
      case 'P2000': // Value too long
        message = 'Input value too long';
        code = 'VALUE_TOO_LONG';
        statusCode = 400;
        break;
    }

    return res.status(statusCode).json({
      success: false,
      error: {
        code,
        message,
        details: env.NODE_ENV === 'development' ? {
          prismaCode: err.code,
          meta: err.meta,
        } : undefined,
      },
    });
  }

  // Prisma validation errors
  if (err instanceof Prisma.PrismaClientValidationError) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid data provided',
        details: env.NODE_ENV === 'development' ? err.message : undefined,
      },
    });
  }

  // Custom AppError
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
      },
    });
  }

  // Default error
  const statusCode = (err as AppError).statusCode ?? 500;
  const code = (err as AppError).code ?? 'INTERNAL_ERROR';

  return res.status(statusCode).json({
    success: false,
    error: {
      code,
      message: env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
      details: env.NODE_ENV === 'development' ? err.stack : undefined,
    },
  });
};

export const notFoundHandler = (req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.path} not found`,
    },
  });
};