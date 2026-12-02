import { z } from 'zod';

/**
 * Validateurs Zod pour le module PANIER (CART)
 */

// ============================================
// Schémas de base
// ============================================

export const addToCartSchema = z.object({
  body: z.object({
    productId: z.string().cuid('ID de produit invalide'),
    variantId: z.string().cuid('ID de variante invalide').optional(),
    quantity: z.number().int().positive('La quantité doit être un entier positif').max(999, 'Quantité maximale: 999'),
  }),
});

export const updateCartItemSchema = z.object({
  body: z.object({
    quantity: z.number().int().min(0, 'La quantité ne peut pas être négative').max(999, 'Quantité maximale: 999'),
  }),
  params: z.object({
    itemId: z.string().cuid('ID d\'article invalide'),
  }),
});

export const removeCartItemSchema = z.object({
  params: z.object({
    itemId: z.string().cuid('ID d\'article invalide'),
  }),
});

export const clearCartSchema = z.object({});

export const getCartSchema = z.object({});

export const mergeCartsSchema = z.object({
  body: z.object({}).optional(),
});

export const checkAvailabilitySchema = z.object({
  body: z.object({
    items: z.array(z.object({
      productId: z.string().cuid('ID de produit invalide'),
      variantId: z.string().cuid('ID de variante invalide').optional(),
      quantity: z.number().int().positive('La quantité doit être positive').max(999),
    })).min(1, 'Au moins un article requis'),
  }),
});

// ============================================
// Schémas pour les routes admin/back-office
// ============================================

export const cartFiltersSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    userId: z.string().cuid().optional(),
    sessionId: z.string().optional(),
    isEmpty: z.coerce.boolean().optional(),
    sortBy: z.enum(['createdAt', 'updatedAt', 'itemCount', 'total']).default('updatedAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  }),
});

export const cartIdParamSchema = z.object({
  params: z.object({
    id: z.string().cuid('ID de panier invalide'),
  }),
});

// ============================================
// Types inférés
// ============================================

export type AddToCartInput = z.infer<typeof addToCartSchema>['body'];
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>['body'];
export type RemoveCartItemInput = z.infer<typeof removeCartItemSchema>['params'];
export type MergeCartsInput = z.infer<typeof mergeCartsSchema>['body'];
export type CheckAvailabilityInput = z.infer<typeof checkAvailabilitySchema>['body'];
export type CartFilters = z.infer<typeof cartFiltersSchema>['query'];
export type CartIdParam = z.infer<typeof cartIdParamSchema>['params'];