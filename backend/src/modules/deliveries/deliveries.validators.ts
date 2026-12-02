import { z } from 'zod';
import { DeliveryStatus, AttemptStatus } from '@prisma/client';

/**
 * Validation schemas for Deliveries module
 */

export const deliveryQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    status: z.nativeEnum(DeliveryStatus).optional(),
    agentId: z.string().cuid().optional(),
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
    sortBy: z.enum(['createdAt', 'updatedAt', 'scheduledAt', 'status']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  }),
});

export const deliveryIdParamSchema = z.object({
  params: z.object({
    id: z.string().cuid({ message: 'ID de livraison invalide' }),
  }),
});

export const createDeliveryFromOrderSchema = z.object({
  params: z.object({
    orderId: z.string().cuid({ message: 'ID de commande invalide' }),
  }),
  body: z.object({
    agentId: z.string().cuid({ message: 'ID de livreur invalide' }),
  }),
});

export const createDeliverySchema = z.object({
  body: z.object({
    packageId: z.string().cuid({ message: 'ID de colis invalide' }),
    agentId: z.string().cuid({ message: 'ID de livreur invalide' }),
    addressId: z.string().cuid({ message: 'ID d\'adresse invalide' }),
    scheduledAt: z.string().datetime().optional(),
    notes: z.string().max(500).optional(),
  }),
});

export const updateDeliverySchema = z.object({
  params: z.object({
    id: z.string().cuid({ message: 'ID de livraison invalide' }),
  }),
  body: z.object({
    agentId: z.string().cuid().optional(),
    addressId: z.string().cuid().optional(),
    scheduledAt: z.string().datetime().nullable().optional(),
    notes: z.string().max(500).optional(),
  }).refine(data => Object.keys(data).length > 0, {
    message: 'Au moins un champ doit être fourni pour la mise à jour',
  }),
});

export const assignAgentSchema = z.object({
  params: z.object({
    id: z.string().cuid({ message: 'ID de livraison invalide' }),
  }),
  body: z.object({
    agentId: z.string().cuid({ message: 'ID de livreur invalide' }),
  }),
});

export const updateDeliveryStatusSchema = z.object({
  params: z.object({
    id: z.string().cuid({ message: 'ID de livraison invalide' }),
  }),
  body: z.object({
    status: z.nativeEnum(DeliveryStatus, {
      errorMap: () => ({ message: 'Statut de livraison invalide' }),
    }),
    gpsLatitude: z.number().min(-90).max(90).optional(),
    gpsLongitude: z.number().min(-180).max(180).optional(),
    notes: z.string().max(500).optional(),
    failureReason: z.string().max(500).optional(),
    proofPhoto: z.string().url().optional(),
    proofSignature: z.string().optional(),
  }),
});

export const createAttemptSchema = z.object({
  params: z.object({
    id: z.string().cuid({ message: 'ID de livraison invalide' }),
  }),
  body: z.object({
    status: z.nativeEnum(AttemptStatus, {
      errorMap: () => ({ message: 'Statut de tentative invalide' }),
    }),
    notes: z.string().max(500).optional(),
    gpsLatitude: z.number().min(-90).max(90).optional(),
    gpsLongitude: z.number().min(-180).max(180).optional(),
  }),
});

export const confirmDeliverySchema = z.object({
  params: z.object({
    id: z.string().cuid({ message: 'ID de livraison invalide' }),
  }),
  body: z.object({
    proofPhoto: z.string().url().optional(),
    proofSignature: z.string().optional(),
    gpsLatitude: z.number().min(-90).max(90).optional(),
    gpsLongitude: z.number().min(-180).max(180).optional(),
    notes: z.string().max(500).optional(),
  }),
});

export const rescheduleDeliverySchema = z.object({
  params: z.object({
    id: z.string().cuid({ message: 'ID de livraison invalide' }),
  }),
  body: z.object({
    scheduledAt: z.string().datetime({ message: 'Date de reprogrammation invalide' }),
    reason: z.string().max(500).optional(),
  }),
});

export const deliveryHistoryQuerySchema = z.object({
  params: z.object({
    id: z.string().cuid({ message: 'ID de livraison invalide' }),
  }),
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    type: z.string().optional(),
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
  }),
});

// Type exports for use in controllers
export type DeliveryQueryInput = z.infer<typeof deliveryQuerySchema>['query'];
export type CreateDeliveryInput = z.infer<typeof createDeliverySchema>['body'];
export type UpdateDeliveryInput = z.infer<typeof updateDeliverySchema>['body'];
export type AssignAgentInput = z.infer<typeof assignAgentSchema>['body'];
export type UpdateDeliveryStatusInput = z.infer<typeof updateDeliveryStatusSchema>['body'];
export type CreateAttemptInput = z.infer<typeof createAttemptSchema>['body'];
export type ConfirmDeliveryInput = z.infer<typeof confirmDeliverySchema>['body'];
export type RescheduleDeliveryInput = z.infer<typeof rescheduleDeliverySchema>['body'];
export type DeliveryHistoryQueryInput = z.infer<typeof deliveryHistoryQuerySchema>['query'];