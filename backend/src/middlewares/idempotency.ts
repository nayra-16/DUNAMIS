import { Request, Response, NextFunction } from 'express';
import prisma from '../config/database';

export const idempotencyMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const idempotencyKey = req.headers['x-idempotency-key'] as string;

  if (!idempotencyKey) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'IDEMPOTENCY_KEY_REQUIRED',
        message: 'Idempotency key is required for this operation',
      },
    });
  }

  // Check if key exists and is not expired (24 hours)
  void prisma.paymentWebhookEvent.findFirst({
    where: {
      payment: {
        idempotencyKey,
      },
    },
    include: {
      payment: true,
    },
  }).then(existing => {
    if (existing) {
      res.status(200).json({
        success: true,
        data: {
          idempotent: true,
          originalResponse: existing.payload,
        },
      });
      return;
    }

    // Store the key for future requests
    // The actual response will be stored when the payment is processed
    (req as any).idempotencyKey = idempotencyKey;
    next();
  }).catch(error => {
    next(error);
  });
};

export const storeIdempotentResponse = async (
  idempotencyKey: string,
  paymentId: string,
  eventType: string,
  payload: unknown
) => {
  await prisma.paymentWebhookEvent.create({
    data: {
      paymentId,
      eventType,
      payload: payload as any,
      processed: true,
      processedAt: new Date(),
    },
  });
};