import { PaymentStatus, RefundStatus } from '@prisma/client';
import { z } from 'zod';

export const createPaymentSchema = z.object({
  body: z.object({
    orderId: z.string().min(1),
  }),
});

export const paymentReferenceParamsSchema = z.object({
  params: z.object({
    reference: z.string().min(1).max(100),
  }),
});

export const adminPaymentParamsSchema = z.object({
  params: z.object({
    paymentId: z.string().min(1),
  }),
});

export const paymentListQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.nativeEnum(PaymentStatus).optional(),
    search: z.string().trim().max(100).optional(),
  }),
});

export const refundListQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.nativeEnum(RefundStatus).optional(),
    search: z.string().trim().max(100).optional(),
  }),
});

export const createRefundSchema = z.object({
  params: z.object({
    paymentId: z.string().min(1),
  }),
  body: z.object({
    amount: z.number().int().positive(),
    reason: z.string().trim().min(5).max(500),
  }),
});

export type CreatePaymentRequest = z.infer<typeof createPaymentSchema>['body'];
export type PaymentListQueryInput = z.infer<typeof paymentListQuerySchema>['query'];
export type RefundListQueryInput = z.infer<typeof refundListQuerySchema>['query'];
export type CreateRefundRequest = z.infer<typeof createRefundSchema>['body'];
