import { Request, Response, NextFunction } from 'express';
import { ZodTypeAny, ZodError } from 'zod';
import { AppError } from './error-handler';

export const validate = (schema: ZodTypeAny) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
      });
      return next();
    } catch (error) {
      if (error instanceof ZodError) {
        throw error; // Will be handled by global error handler
      }
      return next(new AppError('Validation failed', 400, 'VALIDATION_ERROR'));
    }
  };

export const validateBody = (schema: ZodTypeAny) =>
  validate(schema);

export const validateQuery = (schema: ZodTypeAny) =>
  validate(schema);

export const validateParams = (schema: ZodTypeAny) =>
  validate(schema);

export const validationErrorHandler = (
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
) => {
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
  next(err);
};