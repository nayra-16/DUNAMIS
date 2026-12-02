import { z } from 'zod';
import { RelayStatus } from '@prisma/client';

/**
 * Validation schemas for Relays module
 */

export const relayQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    search: z.string().max(100).optional(),
    status: z.nativeEnum(RelayStatus).optional(),
    isActive: z.coerce.boolean().optional(),
    city: z.string().max(100).optional(),
    commune: z.string().max(100).optional(),
    sortBy: z.enum(['name', 'code', 'city', 'commune', 'createdAt', 'currentLoad', 'status']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  }),
});

export const relayIdParamSchema = z.object({
  params: z.object({
    id: z.string().cuid({ message: 'ID de point relais invalide' }),
  }),
});

export const createRelayPointSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Le nom doit contenir au moins 2 caractères').max(100),
    code: z.string().min(3, 'Le code doit contenir au moins 3 caractères').max(20).regex(/^[A-Z0-9_-]+$/, 'Le code ne doit contenir que des lettres majuscules, chiffres, tirets et underscores'),
    address: z.string().min(5, 'L\'adresse doit contenir au moins 5 caractères').max(200),
    commune: z.string().min(2, 'La commune doit contenir au moins 2 caractères').max(100),
    city: z.string().min(2, 'La ville doit contenir au moins 2 caractères').max(100),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    phone: z.string().max(20).optional(),
    email: z.string().email('Email invalide').max(100).optional(),
    openingHours: z.record(z.unknown()).optional(),
    capacity: z.coerce.number().int().positive().max(10000).default(100),
    managerName: z.string().max(100).optional(),
    managerPhone: z.string().max(20).optional(),
  }),
});

export const updateRelayPointSchema = z.object({
  params: z.object({
    id: z.string().cuid({ message: 'ID de point relais invalide' }),
  }),
  body: z.object({
    name: z.string().min(2).max(100).optional(),
    address: z.string().min(5).max(200).optional(),
    commune: z.string().min(2).max(100).optional(),
    city: z.string().min(2).max(100).optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    phone: z.string().max(20).optional(),
    email: z.string().email().max(100).optional(),
    openingHours: z.record(z.unknown()).optional(),
    capacity: z.coerce.number().int().positive().max(10000).optional(),
    managerName: z.string().max(100).optional(),
    managerPhone: z.string().max(20).optional(),
    status: z.nativeEnum(RelayStatus).optional(),
    isActive: z.boolean().optional(),
  }).refine(data => Object.keys(data).length > 0, {
    message: 'Au moins un champ doit être fourni pour la mise à jour',
  }),
});

export const receivePackageSchema = z.object({
  params: z.object({
    id: z.string().cuid({ message: 'ID de point relais invalide' }),
    packageId: z.string().cuid({ message: 'ID de colis invalide' }),
  }),
  body: z.object({
    notes: z.string().max(500).optional(),
  }),
});

export const pickupPackageSchema = z.object({
  params: z.object({
    id: z.string().cuid({ message: 'ID de point relais invalide' }),
    packageId: z.string().cuid({ message: 'ID de colis invalide' }),
  }),
  body: z.object({
    pickupCode: z.string().min(1, 'Le code de retrait est requis').max(20),
    notes: z.string().max(500).optional(),
  }),
});

export const relayPackageQuerySchema = z.object({
  params: z.object({
    id: z.string().cuid({ message: 'ID de point relais invalide' }),
  }),
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    status: z.string().optional(),
  }),
});

export const relaySearchSchema = z.object({
  query: z.object({
    city: z.string().max(100).optional(),
    commune: z.string().max(100).optional(),
    address: z.string().max(200).optional(),
    name: z.string().max(100).optional(),
    hasCapacity: z.coerce.boolean().optional(),
    isActive: z.coerce.boolean().optional(),
    latitude: z.coerce.number().min(-90).max(90).optional(),
    longitude: z.coerce.number().min(-180).max(180).optional(),
    radiusKm: z.coerce.number().positive().max(100).optional(),
    limit: z.coerce.number().int().positive().max(50).default(20),
  }),
});

export const relayHistoryQuerySchema = z.object({
  params: z.object({
    id: z.string().cuid({ message: 'ID de point relais invalide' }),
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
export type RelayQueryInput = z.infer<typeof relayQuerySchema>['query'];
export type CreateRelayPointInput = z.infer<typeof createRelayPointSchema>['body'];
export type UpdateRelayPointInput = z.infer<typeof updateRelayPointSchema>['body'];
export type ReceivePackageInput = z.infer<typeof receivePackageSchema>['body'];
export type PickupPackageInput = z.infer<typeof pickupPackageSchema>['body'];
export type RelayPackageQueryInput = z.infer<typeof relayPackageQuerySchema>['query'];
export type RelaySearchInput = z.infer<typeof relaySearchSchema>['query'];
export type RelayHistoryQueryInput = z.infer<typeof relayHistoryQuerySchema>['query'];