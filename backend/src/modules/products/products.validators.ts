import { z } from 'zod';
import { REGEX } from '../../utils/constants';

// ============================================
// Schémas de validation pour Catégories
// ============================================

/**
 * Filtres pour la liste des catégories
 */
export const categoryFiltersSchema = z.object({
  query: z.object({
    search: z.string().optional(),
    parentId: z.string().cuid('ID parent invalide').nullable().optional(),
    isActive: z.coerce.boolean().optional(),
    sortBy: z.enum(['name', 'sortOrder', 'createdAt', 'updatedAt']).default('sortOrder'),
    sortOrder: z.enum(['asc', 'desc']).default('asc'),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
  }),
});

/**
 * Paramètres d'ID catégorie
 */
export const categoryIdParamSchema = z.object({
  params: z.object({
    id: z.string().cuid('ID catégorie invalide'),
  }),
});

/**
 * Création d'une catégorie
 */
export const createCategorySchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Le nom est requis').max(100, 'Le nom ne peut pas dépasser 100 caractères').trim(),
    slug: z.string().max(120).regex(/^[a-z0-9-]+$/, 'Le slug ne peut contenir que des lettres minuscules, chiffres et tirets').optional(),
    description: z.string().max(2000, 'La description ne peut pas dépasser 2000 caractères').optional(),
    image: z.string().url('URL d\'image invalide').optional(),
    icon: z.string().max(100).optional(),
    parentId: z.string().cuid('ID parent invalide').optional(),
    sortOrder: z.coerce.number().int().default(0),
    isActive: z.boolean().default(true),
  }),
});

/**
 * Mise à jour d'une catégorie
 */
export const updateCategorySchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Le nom est requis').max(100).trim().optional(),
    slug: z.string().max(120).regex(/^[a-z0-9-]+$/, 'Slug invalide').optional(),
    description: z.string().max(2000).optional().nullable(),
    image: z.string().url('URL d\'image invalide').optional().nullable(),
    icon: z.string().max(100).optional().nullable(),
    parentId: z.string().cuid('ID parent invalide').nullable().optional(),
    sortOrder: z.coerce.number().int().optional(),
    isActive: z.boolean().optional(),
  }),
  params: z.object({
    id: z.string().cuid('ID catégorie invalide'),
  }),
}).refine(data => Object.keys(data.body).length > 0, {
  message: 'Au moins un champ doit être fourni',
});

// ============================================
// Schémas de validation pour Produits
// ============================================

/**
 * Filtres pour la liste des produits
 */
export const productFiltersSchema = z.object({
  query: z.object({
    search: z.string().optional(),
    categoryId: z.string().cuid('ID catégorie invalide').optional(),
    supplierId: z.string().cuid('ID fournisseur invalide').optional(),
    brand: z.string().optional(),
    status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
    isActive: z.coerce.boolean().optional(),
    isFeatured: z.coerce.boolean().optional(),
    isNew: z.coerce.boolean().optional(),
    isBestSeller: z.coerce.boolean().optional(),
    priceMin: z.coerce.number().positive().optional(),
    priceMax: z.coerce.number().positive().optional(),
    hasPromo: z.coerce.boolean().optional(),
    sortBy: z.enum(['name', 'reference', 'basePrice', 'createdAt', 'updatedAt', 'sortOrder']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
  }),
});

/**
 * Paramètres d'ID produit
 */
export const productIdParamSchema = z.object({
  params: z.object({
    id: z.string().cuid('ID produit invalide'),
  }),
});

/**
 * Création d'un produit
 */
export const createProductSchema = z.object({
  body: z.object({
    reference: z.string().min(1, 'La référence est requise').max(50).toUpperCase(),
    name: z.string().min(1, 'Le nom est requis').max(200).trim(),
    slug: z.string().max(220).regex(/^[a-z0-9-]+$/, 'Le slug ne peut contenir que des lettres minuscules, chiffres et tirets').optional(),
    description: z.string().min(1, 'La description est requise').max(10000),
    shortDescription: z.string().max(500).optional(),
    basePrice: z.coerce.number().positive('Le prix de base doit être positif').max(999999.99),
    promoPrice: z.coerce.number().positive().max(999999.99).optional(),
    promoStartAt: z.string().datetime().optional(),
    promoEndAt: z.string().datetime().optional(),
    categoryId: z.string().cuid('ID catégorie invalide'),
    supplierId: z.string().cuid('ID fournisseur invalide').optional(),
    brand: z.string().max(100).optional(),
    model: z.string().max(100).optional(),
    sku: z.string().min(1, 'Le SKU est requis').max(100).toUpperCase(),
    barcode: z.string().max(50).optional(),
    weight: z.coerce.number().positive().optional(),
    dimensions: z.record(z.unknown()).optional(),
    warrantyMonths: z.coerce.number().int().positive().optional(),
    status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('DRAFT'),
    isActive: z.boolean().default(true),
    isFeatured: z.boolean().default(false),
    isNew: z.boolean().default(false),
    isBestSeller: z.boolean().default(false),
    metaTitle: z.string().max(60).optional(),
    metaDescription: z.string().max(160).optional(),
  }),
}).refine(data => {
  // Si promoPrice est fourni, promoStartAt et promoEndAt sont recommandés
  if (data.body.promoPrice && !data.body.promoStartAt) {
    return true; // Warning seulement, pas bloquant
  }
  return true;
}, {
  message: 'Si un prix promo est défini, les dates de début/fin sont recommandées',
  path: ['body', 'promoStartAt'],
});

/**
 * Mise à jour d'un produit
 */
export const updateProductSchema = z.object({
  body: z.object({
    reference: z.string().min(1).max(50).toUpperCase().optional(),
    name: z.string().min(1).max(200).trim().optional(),
    slug: z.string().max(220).regex(/^[a-z0-9-]+$/, 'Slug invalide').optional(),
    description: z.string().min(1).max(10000).optional(),
    shortDescription: z.string().max(500).optional().nullable(),
    basePrice: z.coerce.number().positive().max(999999.99).optional(),
    promoPrice: z.coerce.number().positive().max(999999.99).optional().nullable(),
    promoStartAt: z.string().datetime().optional().nullable(),
    promoEndAt: z.string().datetime().optional().nullable(),
    categoryId: z.string().cuid('ID catégorie invalide').optional(),
    supplierId: z.string().cuid('ID fournisseur invalide').optional().nullable(),
    brand: z.string().max(100).optional().nullable(),
    model: z.string().max(100).optional().nullable(),
    sku: z.string().min(1).max(100).toUpperCase().optional(),
    barcode: z.string().max(50).optional().nullable(),
    weight: z.coerce.number().positive().optional().nullable(),
    dimensions: z.record(z.unknown()).optional().nullable(),
    warrantyMonths: z.coerce.number().int().positive().optional().nullable(),
    status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
    isActive: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
    isNew: z.boolean().optional(),
    isBestSeller: z.boolean().optional(),
    metaTitle: z.string().max(60).optional().nullable(),
    metaDescription: z.string().max(160).optional().nullable(),
  }),
  params: z.object({
    id: z.string().cuid('ID produit invalide'),
  }),
}).refine(data => Object.keys(data.body).length > 0, {
  message: 'Au moins un champ doit être fourni',
});

/**
 * Changement de statut produit
 */
export const updateProductStatusSchema = z.object({
  body: z.object({
    status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']),
    reason: z.string().min(5, 'Motif requis (minimum 5 caractères)').max(500).optional(),
  }),
  params: z.object({
    id: z.string().cuid('ID produit invalide'),
  }),
});

// ============================================
// Schémas pour Images
// ============================================

export const imageIdParamSchema = z.object({
  params: z.object({
    id: z.string().cuid('ID image invalide'),
  }),
});

export const createImageSchema = z.object({
  body: z.object({
    productId: z.string().cuid('ID produit invalide'),
    url: z.string().url('URL d\'image invalide'),
    alt: z.string().max(200).optional(),
    sortOrder: z.coerce.number().int().default(0),
    isPrimary: z.boolean().default(false),
  }),
});

export const updateImageSchema = z.object({
  body: z.object({
    url: z.string().url('URL d\'image invalide').optional(),
    alt: z.string().max(200).optional().nullable(),
    sortOrder: z.coerce.number().int().optional(),
    isPrimary: z.boolean().optional(),
  }),
  params: z.object({
    id: z.string().cuid('ID image invalide'),
  }),
}).refine(data => Object.keys(data.body).length > 0, {
  message: 'Au moins un champ doit être fourni',
});

export const reorderImagesSchema = z.object({
  body: z.object({
    images: z.array(z.object({
      id: z.string().cuid('ID image invalide'),
      sortOrder: z.coerce.number().int(),
    })).min(1, 'Au moins une image requise'),
  }),
});

export const setPrimaryImageSchema = z.object({
  body: z.object({
    imageId: z.string().cuid('ID image invalide'),
  }),
  params: z.object({
    productId: z.string().cuid('ID produit invalide'),
  }),
});

export const batchImagesSchema = z.object({
  body: z.object({
    images: z.array(z.object({
      url: z.string().url('URL d\'image invalide'),
      alt: z.string().max(200).optional(),
      sortOrder: z.coerce.number().int().default(0),
      isPrimary: z.boolean().default(false),
    })).min(1, 'Au moins une image requise').max(20, 'Maximum 20 images'),
  }),
  params: z.object({
    productId: z.string().cuid('ID produit invalide'),
  }),
});

// ============================================
// Schémas pour Variantes
// ============================================

export const variantIdParamSchema = z.object({
  params: z.object({
    id: z.string().cuid('ID variante invalide'),
  }),
});

export const variantSkuParamSchema = z.object({
  params: z.object({
    sku: z.string().min(1, 'SKU requis'),
  }),
});

export const batchVariantsSchema = z.object({
  body: z.object({
    variants: z.array(z.object({
      productId: z.string().cuid('ID produit invalide'),
      name: z.string().min(1, 'Le nom est requis').max(50).trim(),
      value: z.string().min(1, 'La valeur est requise').max(100).trim(),
      sku: z.string().min(1, 'Le SKU est requis').max(100).toUpperCase(),
      priceAdjustment: z.coerce.number().default(0),
      stock: z.coerce.number().int().default(0),
      isActive: z.boolean().default(true),
    })).min(1, 'Au moins une variante requise').max(50, 'Maximum 50 variantes'),
  }),
});

export const stockQuantitySchema = z.object({
  body: z.object({
    quantity: z.coerce.number().int().positive('Quantité invalide (doit être un entier positif)'),
  }),
  params: z.object({
    id: z.string().cuid('ID variante invalide'),
  }),
});

export const setStockSchema = z.object({
  body: z.object({
    stock: z.coerce.number().int().nonnegative('Stock invalide (doit être >= 0)'),
  }),
  params: z.object({
    id: z.string().cuid('ID variante invalide'),
  }),
});

export const createVariantSchema = z.object({
  body: z.object({
    productId: z.string().cuid('ID produit invalide'),
    name: z.string().min(1, 'Le nom est requis').max(50).trim(),
    value: z.string().min(1, 'La valeur est requise').max(100).trim(),
    sku: z.string().min(1, 'Le SKU est requis').max(100).toUpperCase(),
    priceAdjustment: z.coerce.number().default(0),
    stock: z.coerce.number().int().default(0),
    isActive: z.boolean().default(true),
  }),
});

export const updateVariantSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(50).trim().optional(),
    value: z.string().min(1).max(100).trim().optional(),
    sku: z.string().min(1).max(100).toUpperCase().optional(),
    priceAdjustment: z.coerce.number().optional(),
    stock: z.coerce.number().int().optional(),
    isActive: z.boolean().optional(),
  }),
  params: z.object({
    id: z.string().cuid('ID variante invalide'),
  }),
}).refine(data => Object.keys(data.body).length > 0, {
  message: 'Au moins un champ doit être fourni',
});

// ============================================
// Schémas pour Caractéristiques
// ============================================

export const characteristicIdParamSchema = z.object({
  params: z.object({
    id: z.string().cuid('ID caractéristique invalide'),
  }),
});

export const createCharacteristicSchema = z.object({
  body: z.object({
    productId: z.string().cuid('ID produit invalide'),
    name: z.string().min(1).max(100).trim(),
    value: z.string().min(1).max(500).trim(),
    group: z.string().max(100).optional(),
    sortOrder: z.coerce.number().int().default(0),
  }),
});

export const updateCharacteristicSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(100).trim().optional(),
    value: z.string().min(1).max(500).trim().optional(),
    group: z.string().max(100).optional().nullable(),
    sortOrder: z.coerce.number().int().optional(),
  }),
  params: z.object({
    id: z.string().cuid('ID caractéristique invalide'),
  }),
}).refine(data => Object.keys(data.body).length > 0, {
  message: 'Au moins un champ doit être fourni',
});

export const batchCharacteristicsSchema = z.object({
  body: z.object({
    characteristics: z.array(z.object({
      productId: z.string().cuid('ID produit invalide'),
      name: z.string().min(1).max(100).trim(),
      value: z.string().min(1).max(500).trim(),
      group: z.string().max(100).optional(),
      sortOrder: z.coerce.number().int().default(0),
    })).min(1, 'Au moins une caractéristique requise').max(50, 'Maximum 50 caractéristiques'),
  }),
  params: z.object({
    productId: z.string().cuid('ID produit invalide'),
  }),
});

// ============================================
// Pagination pour historiques et export
// ============================================

export const paginationSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
  }),
});

/**
 * Export produits
 */
export const exportProductsSchema = z.object({
  query: z.object({
    format: z.enum(['csv', 'xlsx']).default('csv'),
    search: z.string().optional(),
    categoryId: z.string().cuid().optional(),
    supplierId: z.string().cuid().optional(),
    brand: z.string().optional(),
    status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
    isActive: z.coerce.boolean().optional(),
    isFeatured: z.coerce.boolean().optional(),
    isNew: z.coerce.boolean().optional(),
    isBestSeller: z.coerce.boolean().optional(),
    priceMin: z.coerce.number().positive().optional(),
    priceMax: z.coerce.number().positive().optional(),
    hasPromo: z.coerce.boolean().optional(),
    sortBy: z.enum(['name', 'reference', 'basePrice', 'createdAt', 'updatedAt']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  }),
});

/**
 * Actions groupées
 */
export const bulkActionSchema = z.object({
  body: z.object({
    action: z.enum(['updateStatus', 'updateCategory', 'updateSupplier', 'delete', 'toggleFeatured', 'toggleNew', 'toggleBestSeller']),
    productIds: z.array(z.string().cuid('ID produit invalide')).min(1, 'Au moins un produit requis').max(100, 'Maximum 100 produits par action groupée'),
    data: z.object({
      status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
      categoryId: z.string().cuid().optional(),
      supplierId: z.string().cuid().nullable().optional(),
      isFeatured: z.boolean().optional(),
      isNew: z.boolean().optional(),
      isBestSeller: z.boolean().optional(),
    }).optional(),
    confirm: z.boolean().default(false),
  }),
}).refine(data => {
  // Validation selon action
  if (data.body.action === 'updateStatus' && !data.body.data?.status) {
    return false;
  }
  if (data.body.action === 'updateCategory' && !data.body.data?.categoryId) {
    return false;
  }
  if (data.body.action === 'updateSupplier' && data.body.data?.supplierId === undefined) {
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
// Types d'inférence TypeScript
// ============================================

export type CategoryFiltersInput = z.infer<typeof categoryFiltersSchema>['query'];
export type CategoryIdParam = z.infer<typeof categoryIdParamSchema>['params'];
export type CreateCategoryInput = z.infer<typeof createCategorySchema>['body'];
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>['body'];

export type ProductFiltersInput = z.infer<typeof productFiltersSchema>['query'];
export type ProductIdParam = z.infer<typeof productIdParamSchema>['params'];
export type CreateProductInput = z.infer<typeof createProductSchema>['body'];
export type UpdateProductInput = z.infer<typeof updateProductSchema>['body'];
export type UpdateProductStatusInput = z.infer<typeof updateProductStatusSchema>['body'];

export type CreateImageInput = z.infer<typeof createImageSchema>['body'];
export type UpdateImageInput = z.infer<typeof updateImageSchema>['body'];
export type ImageIdParam = z.infer<typeof imageIdParamSchema>['params'];
export type ReorderImagesInput = z.infer<typeof reorderImagesSchema>['body'];
export type SetPrimaryImageInput = z.infer<typeof setPrimaryImageSchema>['body'];

export type CreateVariantInput = z.infer<typeof createVariantSchema>['body'];
export type UpdateVariantInput = z.infer<typeof updateVariantSchema>['body'];
export type VariantIdParam = z.infer<typeof variantIdParamSchema>['params'];

export type CreateCharacteristicInput = z.infer<typeof createCharacteristicSchema>['body'];
export type UpdateCharacteristicInput = z.infer<typeof updateCharacteristicSchema>['body'];
export type CharacteristicIdParam = z.infer<typeof characteristicIdParamSchema>['params'];

export type VariantSkuParam = z.infer<typeof variantSkuParamSchema>['params'];
export type BatchVariantsInput = z.infer<typeof batchVariantsSchema>['body'];
export type StockQuantityInput = z.infer<typeof stockQuantitySchema>['body'];
export type SetStockInput = z.infer<typeof setStockSchema>['body'];

export type BatchImagesInput = z.infer<typeof batchImagesSchema>['body'];

export type BatchCharacteristicsInput = z.infer<typeof batchCharacteristicsSchema>['body'];

export type PaginationInput = z.infer<typeof paginationSchema>['query'];
export type ExportProductsInput = z.infer<typeof exportProductsSchema>['query'];
export type BulkActionInput = z.infer<typeof bulkActionSchema>['body'];

export interface BulkActionResult {
  success: number;
  failed: number;
  errors: Array<{ productId: string; error: string }>;
}