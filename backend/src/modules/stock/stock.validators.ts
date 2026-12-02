import { z } from 'zod';
import { REGEX } from '../../utils/constants';

// ============================================
// Schémas de validation pour Inventaire
// ============================================

/**
 * Filtres pour la liste des inventaires
 */
export const stockFiltersSchema = z.object({
  query: z.object({
    search: z.string().optional(),
    productId: z.string().cuid('ID produit invalide').optional(),
    variantId: z.string().cuid('ID variante invalide').optional(),
    status: z.enum(['OK', 'LOW', 'OUT', 'OVERSTOCK']).optional(),
    location: z.string().optional(),
    hasLowStock: z.coerce.boolean().optional(),
    minQuantity: z.coerce.number().int().nonnegative().optional(),
    maxQuantity: z.coerce.number().int().nonnegative().optional(),
    sortBy: z.enum(['productName', 'quantity', 'availableQty', 'minAlertQty', 'lastCountAt', 'createdAt', 'updatedAt']).default('productName'),
    sortOrder: z.enum(['asc', 'desc']).default('asc'),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
  }),
});

/**
 * Paramètres d'ID inventaire
 */
export const inventoryIdParamSchema = z.object({
  params: z.object({
    id: z.string().cuid('ID inventaire invalide'),
  }),
});

/**
 * Création d'un inventaire
 */
export const createInventorySchema = z.object({
  body: z.object({
    productId: z.string().cuid('ID produit invalide'),
    variantId: z.string().cuid('ID variante invalide').optional(),
    quantity: z.coerce.number().int().nonnegative().default(0),
    minAlertQty: z.coerce.number().int().nonnegative().default(5),
    maxStockQty: z.coerce.number().int().positive().optional(),
    location: z.string().max(100).optional(),
  }),
});

/**
 * Mise à jour d'un inventaire
 */
export const updateInventorySchema = z.object({
  body: z.object({
    quantity: z.coerce.number().int().nonnegative().optional(),
    reservedQty: z.coerce.number().int().nonnegative().optional(),
    minAlertQty: z.coerce.number().int().nonnegative().optional(),
    maxStockQty: z.coerce.number().int().positive().nullable().optional(),
    location: z.string().max(100).nullable().optional(),
    lastCountAt: z.string().datetime().nullable().optional(),
  }),
  params: z.object({
    id: z.string().cuid('ID inventaire invalide'),
  }),
}).refine(data => Object.keys(data.body).length > 0, {
  message: 'Au moins un champ doit être fourni',
});

// ============================================
// Schémas pour Mouvements de stock
// ============================================

/**
 * Filtres pour l'historique des mouvements
 */
export const movementFiltersSchema = z.object({
  query: z.object({
    inventoryId: z.string().cuid('ID inventaire invalide').optional(),
    productId: z.string().cuid('ID produit invalide').optional(),
    type: z.enum(['IN', 'OUT', 'RESERVE', 'RELEASE', 'ADJUSTMENT', 'TRANSFER_IN', 'TRANSFER_OUT', 'RETURN']).optional(),
    performedById: z.string().cuid('ID utilisateur invalide').optional(),
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
    reference: z.string().optional(),
    sortBy: z.enum(['createdAt', 'type', 'quantity']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(50),
  }),
});

/**
 * Paramètres d'ID mouvement
 */
export const movementIdParamSchema = z.object({
  params: z.object({
    id: z.string().cuid('ID mouvement invalide'),
  }),
});

/**
 * Création d'un mouvement de stock
 */
export const createStockMovementSchema = z.object({
  body: z.object({
    inventoryId: z.string().cuid('ID inventaire invalide'),
    type: z.enum(['IN', 'OUT', 'RESERVE', 'RELEASE', 'ADJUSTMENT', 'TRANSFER_IN', 'TRANSFER_OUT', 'RETURN']),
    quantity: z.coerce.number().int().positive('La quantité doit être positive'),
    reason: z.string().max(500).optional(),
    reference: z.string().max(100).optional(),
    performedById: z.string().cuid('ID utilisateur invalide').optional(),
  }),
});

/**
 * Ajustement de stock
 */
export const adjustStockSchema = z.object({
  body: z.object({
    inventoryId: z.string().cuid('ID inventaire invalide'),
    newQuantity: z.coerce.number().int().nonnegative('La quantité ne peut pas être négative'),
    reason: z.string().min(5, 'Motif requis (minimum 5 caractères)').max(500),
    reference: z.string().max(100).optional(),
  }),
});

/**
 * Réservation de stock
 */
export const reserveStockSchema = z.object({
  body: z.object({
    inventoryId: z.string().cuid('ID inventaire invalide'),
    quantity: z.coerce.number().int().positive('La quantité doit être positive'),
    reference: z.string().max(100).optional(),
    reason: z.string().max(500).optional(),
  }),
});

/**
 * Libération de stock
 */
export const releaseStockSchema = z.object({
  body: z.object({
    inventoryId: z.string().cuid('ID inventaire invalide'),
    quantity: z.coerce.number().int().positive('La quantité doit être positive'),
    reference: z.string().max(100).optional(),
    reason: z.string().max(500).optional(),
  }),
});

/**
 * Transfert de stock
 */
export const transferStockSchema = z.object({
  body: z.object({
    fromInventoryId: z.string().cuid('ID inventaire source invalide'),
    toInventoryId: z.string().cuid('ID inventaire destination invalide'),
    quantity: z.coerce.number().int().positive('La quantité doit être positive'),
    reason: z.string().max(500).optional(),
    reference: z.string().max(100).optional(),
  }),
}).refine(data => data.body.fromInventoryId !== data.body.toInventoryId, {
  message: 'L\'inventaire source et destination doivent être différents',
  path: ['body', 'toInventoryId'],
});

/**
 * Inventaire physique (comptage)
 */
export const physicalCountSchema = z.object({
  body: z.object({
    inventoryId: z.string().cuid('ID inventaire invalide'),
    countedQuantity: z.coerce.number().int().nonnegative('La quantité comptée ne peut pas être négative'),
    reason: z.string().max(500).optional(),
    reference: z.string().max(100).optional(),
  }),
});

// ============================================
// Mouvements groupés
// ============================================

/**
 * Mouvements de stock en lot
 */
export const bulkStockMovementSchema = z.object({
  body: z.object({
    movements: z.array(z.object({
      inventoryId: z.string().cuid('ID inventaire invalide'),
      type: z.enum(['IN', 'OUT', 'RESERVE', 'RELEASE', 'ADJUSTMENT', 'TRANSFER_IN', 'TRANSFER_OUT', 'RETURN']),
      quantity: z.coerce.number().int().positive('La quantité doit être positive'),
      reason: z.string().max(500).optional(),
      reference: z.string().max(100).optional(),
    })).min(1, 'Au moins un mouvement requis').max(100, 'Maximum 100 mouvements par requête'),
  }),
});

// ============================================
// Export
// ============================================

/**
 * Export du stock
 */
export const exportStockSchema = z.object({
  query: z.object({
    format: z.enum(['csv', 'xlsx']).default('csv'),
    search: z.string().optional(),
    productId: z.string().cuid().optional(),
    variantId: z.string().cuid().optional(),
    status: z.enum(['OK', 'LOW', 'OUT', 'OVERSTOCK']).optional(),
    location: z.string().optional(),
    hasLowStock: z.coerce.boolean().optional(),
    minQuantity: z.coerce.number().int().nonnegative().optional(),
    maxQuantity: z.coerce.number().int().nonnegative().optional(),
    sortBy: z.enum(['productName', 'quantity', 'availableQty', 'minAlertQty', 'lastCountAt', 'createdAt', 'updatedAt']).default('productName'),
    sortOrder: z.enum(['asc', 'desc']).default('asc'),
  }),
});

// ============================================
// Import
// ============================================

/**
 * Import du stock
 */
export const importStockSchema = z.object({
  body: z.object({
    items: z.array(z.object({
      productReference: z.string().min(1, 'Référence produit requise').max(50),
      variantSku: z.string().max(100).optional(),
      quantity: z.coerce.number().int().nonnegative('La quantité ne peut pas être négative'),
      minAlertQty: z.coerce.number().int().nonnegative().optional(),
      location: z.string().max(100).optional(),
    })).min(1, 'Au moins un article requis').max(500, 'Maximum 500 articles par import'),
    updateExisting: z.boolean().default(true),
  }),
});

// ============================================
// Inventaires physiques
// ============================================

/**
 * Création d'un inventaire physique
 */
export const createPhysicalInventorySchema = z.object({
  body: z.object({
    reference: z.string().max(50).optional(),
    productIds: z.array(z.string().cuid('ID produit invalide')).optional(),
    location: z.string().max(100).optional(),
  }),
});

/**
 * Comptage d'un item d'inventaire physique
 */
export const countPhysicalInventorySchema = z.object({
  body: z.object({
    itemId: z.string().cuid('ID item invalide'),
    countedQuantity: z.coerce.number().int().nonnegative('La quantité comptée ne peut pas être négative'),
    notes: z.string().max(500).optional(),
  }),
});

/**
 * Paramètres d'ID inventaire physique
 */
export const physicalInventoryIdParamSchema = z.object({
  params: z.object({
    id: z.string().cuid('ID inventaire physique invalide'),
  }),
});

/**
 * Paramètres d'ID item inventaire physique
 */
export const physicalInventoryItemIdParamSchema = z.object({
  params: z.object({
    id: z.string().cuid('ID item inventaire invalide'),
  }),
});

// ============================================
// Pagination
// ============================================

export const paginationSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
  }),
});

// ============================================
// Types d'inférence TypeScript
// ============================================

export type StockFiltersInput = z.infer<typeof stockFiltersSchema>['query'];
export type InventoryIdParam = z.infer<typeof inventoryIdParamSchema>['params'];
export type CreateInventoryInput = z.infer<typeof createInventorySchema>['body'];
export type UpdateInventoryInput = z.infer<typeof updateInventorySchema>['body'];

export type MovementFiltersInput = z.infer<typeof movementFiltersSchema>['query'];
export type MovementIdParam = z.infer<typeof movementIdParamSchema>['params'];
export type CreateStockMovementInput = z.infer<typeof createStockMovementSchema>['body'];
export type AdjustStockInput = z.infer<typeof adjustStockSchema>['body'];
export type ReserveStockInput = z.infer<typeof reserveStockSchema>['body'];
export type ReleaseStockInput = z.infer<typeof releaseStockSchema>['body'];
export type TransferStockInput = z.infer<typeof transferStockSchema>['body'];
export type PhysicalCountInput = z.infer<typeof physicalCountSchema>['body'];
export type BulkStockMovementInput = z.infer<typeof bulkStockMovementSchema>['body'];

export type ExportStockInput = z.infer<typeof exportStockSchema>['query'];
export type ImportStockInput = z.infer<typeof importStockSchema>['body'];

export type CreatePhysicalInventoryInput = z.infer<typeof createPhysicalInventorySchema>['body'];
export type CountPhysicalInventoryInput = z.infer<typeof countPhysicalInventorySchema>['body'];
export type PhysicalInventoryIdParam = z.infer<typeof physicalInventoryIdParamSchema>['params'];
export type PhysicalInventoryItemIdParam = z.infer<typeof physicalInventoryItemIdParamSchema>['params'];

export type PaginationInput = z.infer<typeof paginationSchema>['query'];