import { z } from 'zod';
import { OrderStatus, PaymentStatus, DeliveryType } from '@prisma/client';

/**
 * Validation schemas for Orders module
 */

export const createOrderFromCartSchema = z.object({
  body: z.object({
    deliveryType: z.nativeEnum(DeliveryType, {
      errorMap: () => ({ message: 'Type de livraison invalide' }),
    }),
    deliveryAddressId: z.string().cuid().optional(),
    relayPointId: z.string().cuid().optional(),
    notes: z.string().max(500).optional(),
    idempotencyKey: z.string().uuid().optional(),
  }).refine(
    (data) => {
      // Require deliveryAddressId for HOME_DELIVERY
      if (data.deliveryType === DeliveryType.HOME_DELIVERY && !data.deliveryAddressId) {
        return false;
      }
      // Require relayPointId for RELAY_PICKUP
      if (data.deliveryType === DeliveryType.RELAY_PICKUP && !data.relayPointId) {
        return false;
      }
      return true;
    },
    {
      message: 'Adresse de livraison requise pour la livraison à domicile, ou point relais requis pour le retrait',
      path: ['deliveryAddressId'],
    }
  ),
});

export const orderQuoteSchema = z.object({
  query: z.object({
    deliveryType: z.nativeEnum(DeliveryType, {
      errorMap: () => ({ message: 'Type de livraison invalide' }),
    }),
  }),
});

export const updateOrderStatusSchema = z.object({
  params: z.object({
    id: z.string().cuid({ message: 'ID de commande invalide' }),
  }),
  body: z.object({
    status: z.nativeEnum(OrderStatus, {
      errorMap: () => ({ message: 'Statut de commande invalide' }),
    }),
    notes: z.string().max(500).optional(),
  }),
});

export const orderListQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    status: z.nativeEnum(OrderStatus).optional(),
    paymentStatus: z.nativeEnum(PaymentStatus).optional(),
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
    sortBy: z.enum(['createdAt', 'total', 'status']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  }),
});

export const orderIdParamSchema = z.object({
  params: z.object({
    id: z.string().cuid({ message: 'ID de commande invalide' }),
  }),
});

export const cancelOrderSchema = z.object({
  params: z.object({
    id: z.string().cuid({ message: 'ID de commande invalide' }),
  }),
  body: z.object({
    cancelReason: z.string().min(5, 'La raison doit contenir au moins 5 caractères').max(500),
  }),
});

// Type exports for use in controllers
export type CreateOrderFromCartInput = z.infer<typeof createOrderFromCartSchema>['body'];
export type OrderQuoteQueryInput = z.infer<typeof orderQuoteSchema>['query'];
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>['body'];
export type OrderListQueryInput = z.infer<typeof orderListQuerySchema>['query'];
export type CancelOrderInput = z.infer<typeof cancelOrderSchema>['body'];