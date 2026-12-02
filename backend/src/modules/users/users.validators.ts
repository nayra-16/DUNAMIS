import { z } from 'zod';
import { Role, UserStatus } from '@prisma/client';
import { REGEX } from '../../utils/constants';

// ============================================
// Schémas de validation pour Users (Back-Office)
// ============================================

/**
 * Filtres pour la liste des utilisateurs
 */
export const userFiltersSchema = z.object({
  query: z.object({
    search: z.string().optional(),
    role: z.nativeEnum(Role).optional(),
    status: z.nativeEnum(UserStatus).optional(),
    emailVerified: z.coerce.boolean().optional(),
    phoneVerified: z.coerce.boolean().optional(),
    hasOrders: z.coerce.boolean().optional(),
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    sortBy: z.enum(['createdAt', 'email', 'firstName', 'lastName', 'role', 'status', 'lastLoginAt']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  }),
});

/**
 * Paramètres d'ID utilisateur
 */
export const userIdParamSchema = z.object({
  params: z.object({
    id: z.string().cuid('ID utilisateur invalide'),
  }),
});

/**
 * Création d'un utilisateur staff (admin/direction)
 */
export const createUserSchema = z.object({
  body: z.object({
    email: z.string().email('Email invalide').toLowerCase(),
    password: z
      .string()
      .min(8, 'Le mot de passe doit contenir au moins 8 caractères')
      .max(128, 'Le mot de passe ne peut pas dépasser 128 caractères')
      .regex(/[A-Z]/, 'Le mot de passe doit contenir au moins une majuscule')
      .regex(/[a-z]/, 'Le mot de passe doit contenir au moins une minuscule')
      .regex(/[0-9]/, 'Le mot de passe doit contenir au moins un chiffre')
      .regex(/[^A-Za-z0-9]/, 'Le mot de passe doit contenir au moins un caractère spécial'),
    firstName: z.string().min(1, 'Le prénom est requis').max(50, 'Le prénom ne peut pas dépasser 50 caractères').trim(),
    lastName: z.string().min(1, 'Le nom est requis').max(50, 'Le nom ne peut pas dépasser 50 caractères').trim(),
    phone: z.string().regex(REGEX.PHONE_TG, 'Numéro de téléphone invalide (format Togo: +228 XX XX XX XX)').optional(),
    role: z.nativeEnum(Role),
    status: z.nativeEnum(UserStatus).default(UserStatus.ACTIVE),
  }),
});

/**
 * Mise à jour des informations de base d'un utilisateur
 */
export const updateUserSchema = z.object({
  body: z.object({
    firstName: z.string().min(1, 'Le prénom est requis').max(50, 'Le prénom ne peut pas dépasser 50 caractères').trim().optional(),
    lastName: z.string().min(1, 'Le nom est requis').max(50, 'Le nom ne peut pas dépasser 50 caractères').trim().optional(),
    phone: z.string().regex(REGEX.PHONE_TG, 'Numéro de téléphone invalide').optional().nullable(),
    avatar: z.string().url('URL d\'avatar invalide').optional().nullable(),
  }),
  params: z.object({
    id: z.string().cuid('ID utilisateur invalide'),
  }),
}).refine(data => Object.keys(data.body).length > 0, {
  message: 'Au moins un champ doit être fourni',
});

/**
 * Changement de statut - MOTIF OBLIGATOIRE (min 5 caractères)
 */
export const updateUserStatusSchema = z.object({
  body: z.object({
    status: z.nativeEnum(UserStatus),
    reason: z.string().min(5, 'Motif requis (minimum 5 caractères)').max(500, 'Motif trop long (max 500 caractères)'),
  }),
  params: z.object({
    id: z.string().cuid('ID utilisateur invalide'),
  }),
});

/**
 * Changement de rôle - validation hiérarchie dans le service
 */
export const updateUserRoleSchema = z.object({
  body: z.object({
    role: z.nativeEnum(Role),
    reason: z.string().max(500, 'Motif trop long').optional(),
  }),
  params: z.object({
    id: z.string().cuid('ID utilisateur invalide'),
  }),
});

/**
 * Suppression - confirmation explicite requise
 */
export const deleteUserSchema = z.object({
  body: z.object({
    confirm: z.literal(true, { errorMap: () => ({ message: 'Confirmation requise (confirm: true)' }) }),
    reason: z.string().min(5, 'Motif requis (minimum 5 caractères)').max(500).optional(),
  }),
  params: z.object({
    id: z.string().cuid('ID utilisateur invalide'),
  }),
});

/**
 * Pagination simple pour historiques
 */
export const paginationSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
  }),
});

/**
 * Query pour historiques (alias de paginationSchema)
 */
export const userHistoryQuerySchema = paginationSchema;

/**
 * Export utilisateurs
 */
export const exportUsersSchema = z.object({
  query: z.object({
    format: z.enum(['csv', 'xlsx']).default('csv'),
    search: z.string().optional(),
    role: z.nativeEnum(Role).optional(),
    status: z.nativeEnum(UserStatus).optional(),
    emailVerified: z.coerce.boolean().optional(),
    phoneVerified: z.coerce.boolean().optional(),
    hasOrders: z.coerce.boolean().optional(),
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
    sortBy: z.enum(['createdAt', 'email', 'firstName', 'lastName', 'role', 'status', 'lastLoginAt']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  }),
});

/**
 * Actions groupées (bulk)
 */
export const bulkActionSchema = z.object({
  body: z.object({
    action: z.enum(['updateStatus', 'updateRole', 'delete', 'sendNotification']),
    userIds: z.array(z.string().cuid('ID utilisateur invalide')).min(1, 'Au moins un utilisateur requis').max(100, 'Maximum 100 utilisateurs par action groupée'),
    data: z.object({
      status: z.nativeEnum(UserStatus).optional(),
      role: z.nativeEnum(Role).optional(),
      reason: z.string().max(500).optional(),
      notificationTemplate: z.string().optional(),
    }).optional(),
    confirm: z.boolean().default(false),
  }),
}).refine(data => {
  // Validation selon action
  if (data.body.action === 'updateStatus' && !data.body.data?.status) {
    return false;
  }
  if (data.body.action === 'updateRole' && !data.body.data?.role) {
    return false;
  }
  if (data.body.action === 'delete' && !data.body.confirm) {
    return false;
  }
  return true;
}, {
  message: 'Données requises manquantes pour cette action',
  path: ['data'],
});

// ============================================
// Schémas pour Adresses (Client)
// ============================================

export const addressIdParamSchema = z.object({
  params: z.object({
    id: z.string().cuid('ID adresse invalide'),
  }),
});

export const createAddressSchema = z.object({
  body: z.object({
    label: z.string().min(1, 'Le label est requis').max(50, 'Label trop long (max 50 caractères)').trim(),
    firstName: z.string().min(1, 'Le prénom est requis').max(50).trim(),
    lastName: z.string().min(1, 'Le nom est requis').max(50).trim(),
    phone: z.string().regex(REGEX.PHONE_TG, 'Numéro de téléphone invalide (format Togo: +228 XX XX XX XX)'),
    line1: z.string().min(1, 'L\'adresse ligne 1 est requise').max(200),
    line2: z.string().max(200).optional(),
    neighborhood: z.string().min(1, 'Le quartier est requis').max(100).trim(),
    deliveryInstructions: z.string().max(500, 'Instructions trop longues').optional(),
    city: z.string().min(1, 'La ville est requise').max(100),
    commune: z.string().min(1, 'La commune est requise').max(100),
    region: z.string().min(1, 'La région est requise').max(100),
    country: z.string().length(2, 'Code pays invalide (ISO 2 lettres)').default('TG'),
    isDefault: z.boolean().default(false),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
  }),
});

export const updateAddressSchema = z.object({
  body: z.object({
    label: z.string().min(1).max(50).trim().optional(),
    firstName: z.string().min(1).max(50).trim().optional(),
    lastName: z.string().min(1).max(50).trim().optional(),
    phone: z.string().regex(REGEX.PHONE_TG).optional(),
    line1: z.string().min(1).max(200).optional(),
    line2: z.string().max(200).optional().nullable(),
    neighborhood: z.string().min(1).max(100).trim().optional(),
    deliveryInstructions: z.string().max(500).optional().nullable(),
    city: z.string().min(1).max(100).optional(),
    commune: z.string().min(1).max(100).optional(),
    region: z.string().min(1).max(100).optional(),
    country: z.string().length(2).optional(),
    isDefault: z.boolean().optional(),
    latitude: z.number().min(-90).max(90).optional().nullable(),
    longitude: z.number().min(-180).max(180).optional().nullable(),
  }),
  params: z.object({
    id: z.string().cuid('ID adresse invalide'),
  }),
}).refine(data => Object.keys(data.body).length > 0, {
  message: 'Au moins un champ doit être fourni',
});

export const setDefaultAddressSchema = z.object({
  params: z.object({
    id: z.string().cuid('ID adresse invalide'),
  }),
});

// ============================================
// Types d'inférence TypeScript
// ============================================

export type UserFiltersInput = z.infer<typeof userFiltersSchema>['query'];
export type UserIdParam = z.infer<typeof userIdParamSchema>['params'];
export type CreateUserInput = z.infer<typeof createUserSchema>['body'];
export type UpdateUserInput = z.infer<typeof updateUserSchema>['body'];
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>['body'];
export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>['body'];
export type DeleteUserInput = z.infer<typeof deleteUserSchema>['body'];
export type PaginationInput = z.infer<typeof paginationSchema>['query'];
export type ExportUsersInput = z.infer<typeof exportUsersSchema>['query'];
export type BulkActionInput = z.infer<typeof bulkActionSchema>['body'];
export type CreateAddressInput = z.infer<typeof createAddressSchema>['body'];
export type UpdateAddressInput = z.infer<typeof updateAddressSchema>['body'];
export type AddressIdParam = z.infer<typeof addressIdParamSchema>['params'];