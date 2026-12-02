import { z } from 'zod';
import { PackageStatus, DeliveryStatus, OrderStatus, DeliveryType } from '@prisma/client';

/**
 * Validation schemas for Tracking module
 */

export const trackingQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    status: z.nativeEnum(PackageStatus).optional(),
    orderId: z.string().cuid().optional(),
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
    sortBy: z.enum(['createdAt', 'updatedAt', 'status']).default('updatedAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  }),
});

export const trackingIdParamSchema = z.object({
  params: z.object({
    orderId: z.string().cuid({ message: 'ID de commande invalide' }),
  }),
});

export const trackingByPackageIdParamSchema = z.object({
  params: z.object({
    packageId: z.string().cuid({ message: 'ID de colis invalide' }),
  }),
});

export const createTrackingEventSchema = z.object({
  params: z.object({
    packageId: z.string().cuid({ message: 'ID de colis invalide' }),
  }),
  body: z.object({
    status: z.nativeEnum(PackageStatus, {
      errorMap: () => ({ message: 'Statut de colis invalide' }),
    }),
    location: z.string().max(200).optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    notes: z.string().max(500).optional(),
  }),
});

export const updateTrackingStatusSchema = z.object({
  params: z.object({
    orderId: z.string().cuid({ message: 'ID de commande invalide' }),
  }),
  body: z.object({
    status: z.nativeEnum(PackageStatus, {
      errorMap: () => ({ message: 'Statut de suivi invalide' }),
    }),
    location: z.string().max(200).optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    notes: z.string().max(500).optional(),
  }),
});

export const createShipmentTrackingSchema = z.object({
  params: z.object({
    orderId: z.string().cuid({ message: 'ID de commande invalide' }),
  }),
  body: z.object({
    trackingNumber: z.string().min(5, 'Numéro de suivi trop court').max(100),
    carrier: z.string().min(2, 'Transporteur requis').max(100),
    status: z.string().default('SHIPPED'),
    shippedAt: z.string().datetime().optional(),
  }),
});

export const updateShipmentTrackingSchema = z.object({
  params: z.object({
    orderId: z.string().cuid({ message: 'ID de commande invalide' }),
  }),
  body: z.object({
    trackingNumber: z.string().min(5).max(100).optional(),
    carrier: z.string().min(2).max(100).optional(),
    status: z.string().optional(),
    shippedAt: z.string().datetime().optional(),
    deliveredAt: z.string().datetime().optional(),
  }),
});

// Type exports for use in controllers
export type TrackingQueryInput = z.infer<typeof trackingQuerySchema>['query'];
export type CreateTrackingEventInput = z.infer<typeof createTrackingEventSchema>['body'];
export type UpdateTrackingStatusInput = z.infer<typeof updateTrackingStatusSchema>['body'];
export type CreateShipmentTrackingInput = z.infer<typeof createShipmentTrackingSchema>['body'];
export type UpdateShipmentTrackingInput = z.infer<typeof updateShipmentTrackingSchema>['body'];