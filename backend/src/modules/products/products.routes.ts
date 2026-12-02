import { NextFunction, Request, Response, Router } from 'express';
import { productsController } from './products.controller';
import { optionalAuth } from '../../middlewares/auth';
import { requirePermission } from '../../middlewares/rbac';
import { validateBody, validateParams, validateQuery } from '../../middlewares/validation';
import { AuthenticatedRequest } from '../../types/auth';
import {
  productFiltersSchema,
  productIdParamSchema,
  createProductSchema,
  updateProductSchema,
  updateProductStatusSchema,
  paginationSchema,
  exportProductsSchema,
  bulkActionSchema,
} from './products.validators';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Products
 *   description: Gestion des produits
 */

router.use(optionalAuth);

const requireCatalogPermission = (permission: string) => (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const user = (req as AuthenticatedRequest).user;
  if (!user || user.role === 'CLIENT') {
    return next();
  }
  return requirePermission(permission)(req, res, next);
};

// ============================================
// Listes spéciales (avant /:id pour éviter conflit)
// ============================================

/**
 * @swagger
 * /api/products/promotions:
 *   get:
 *     summary: Produits en promotion actifs
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 20
 *     responses:
 *       200:
 *         description: Produits en promotion
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 */
router.get(
  '/promotions',
  requireCatalogPermission('products.list'),
  validateQuery(paginationSchema),
  productsController.promotions
);

/**
 * @swagger
 * /api/products/featured:
 *   get:
 *     summary: Produits vedettes
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 10
 *     responses:
 *       200:
 *         description: Produits vedettes
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 */
router.get(
  '/featured',
  requireCatalogPermission('products.list'),
  productsController.featured
);

/**
 * @swagger
 * /api/products/new:
 *   get:
 *     summary: Nouveaux produits
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 10
 *     responses:
 *       200:
 *         description: Nouveaux produits
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 */
router.get(
  '/new',
  requireCatalogPermission('products.list'),
  productsController.new
);

/**
 * @swagger
 * /api/products/best-sellers:
 *   get:
 *     summary: Meilleurs ventes
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 10
 *     responses:
 *       200:
 *         description: Meilleurs ventes
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 */
router.get(
  '/best-sellers',
  requireCatalogPermission('products.list'),
  productsController.bestSellers
);

// ============================================
// Export / Bulk
// ============================================

/**
 * @swagger
 * /api/products/export:
 *   get:
 *     summary: Export CSV des produits
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: format
 *         schema:
 *           type: string
 *           enum: [csv, xlsx]
 *           default: csv
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: categoryId
 *         schema:
 *           type: string
 *           format: cuid
 *       - in: query
 *         name: supplierId
 *         schema:
 *           type: string
 *           format: cuid
 *       - in: query
 *         name: brand
 *         schema:
 *           type: string
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [DRAFT, PUBLISHED, ARCHIVED]
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: isFeatured
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: isNew
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: isBestSeller
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: priceMin
 *         schema:
 *           type: number
 *       - in: query
 *         name: priceMax
 *         schema:
 *           type: number
 *       - in: query
 *         name: hasPromo
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: sortBy
 *         schema:
 *           type: string
 *           enum: [name, reference, basePrice, createdAt, updatedAt]
 *           default: createdAt
 *       - in: query
 *         name: sortOrder
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *     responses:
 *       200:
 *         description: Fichier CSV
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 */
router.get(
  '/export',
  requirePermission('products.export'),
  validateQuery(exportProductsSchema),
  productsController.export
);

/**
 * @swagger
 * /api/products/bulk:
 *   post:
 *     summary: Actions groupées sur plusieurs produits
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [productIds, action, confirm]
 *             properties:
 *               productIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: cuid
 *                 minItems: 1
 *                 maxItems: 100
 *               action:
 *                 type: string
 *                 enum: [updateStatus, updateCategory, updateSupplier, delete, toggleFeatured, toggleNew, toggleBestSeller]
 *               data:
 *                 type: object
 *                 properties:
 *                   status:
 *                     type: string
 *                     enum: [DRAFT, PUBLISHED, ARCHIVED]
 *                   categoryId:
 *                     type: string
 *                     format: cuid
 *                   supplierId:
 *                     type: string
 *                     format: cuid
 *                     nullable: true
 *                   isFeatured:
 *                     type: boolean
 *                   isNew:
 *                     type: boolean
 *                   isBestSeller:
 *                     type: boolean
 *               confirm:
 *                 type: boolean
 *                 default: false
 *     responses:
 *       200:
 *         description: Résultat de l'action groupée
 *       400:
 *         description: Données invalides ou confirmation manquante
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 */
router.post(
  '/bulk',
  requirePermission('products.list'), // permissions appropriées selon action
  validateBody(bulkActionSchema),
  productsController.bulkAction
);

// ============================================
// Liste et Recherche
// ============================================

/**
 * @swagger
 * /api/products:
 *   get:
 *     summary: Liste paginée des produits avec filtres
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 20
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: categoryId
 *         schema:
 *           type: string
 *           format: cuid
 *       - in: query
 *         name: supplierId
 *         schema:
 *           type: string
 *           format: cuid
 *       - in: query
 *         name: brand
 *         schema:
 *           type: string
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [DRAFT, PUBLISHED, ARCHIVED]
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: isFeatured
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: isNew
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: isBestSeller
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: priceMin
 *         schema:
 *           type: number
 *       - in: query
 *         name: priceMax
 *         schema:
 *           type: number
 *       - in: query
 *         name: hasPromo
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: sortBy
 *         schema:
 *           type: string
 *           enum: [name, reference, basePrice, createdAt, updatedAt]
 *           default: createdAt
 *       - in: query
 *         name: sortOrder
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *     responses:
 *       200:
 *         description: Liste paginée des produits
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 */
router.get(
  '/',
  requireCatalogPermission('products.list'),
  validateQuery(productFiltersSchema),
  productsController.list
);

// ============================================
// Détail par slug (avant /:id pour éviter conflit)
// ============================================

/**
 * @swagger
 * /api/products/slug/{slug}:
 *   get:
 *     summary: Détail d'un produit par slug (pour front-office)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Détail produit
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Produit non trouvé
 */
router.get(
  '/slug/:slug',
  requireCatalogPermission('products.view'),
  productsController.getBySlug
);

// ============================================
// Détail par ID
// ============================================

/**
 * @swagger
 * /api/products/{id}:
 *   get:
 *     summary: Détail d'un produit
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *     responses:
 *       200:
 *         description: Détail produit
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Produit non trouvé
 */
router.get(
  '/:id',
  requirePermission('products.view'),
  validateParams(productIdParamSchema),
  productsController.getById
);

// ============================================
// Création
// ============================================

/**
 * @swagger
 * /api/products:
 *   post:
 *     summary: Crée un nouveau produit
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [reference, name, description, basePrice, categoryId, sku]
 *             properties:
 *               reference:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 50
 *               name:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 200
 *               slug:
 *                 type: string
 *                 maxLength: 220
 *                 pattern: '^[a-z0-9-]+$'
 *               description:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 10000
 *               shortDescription:
 *                 type: string
 *                 maxLength: 500
 *               basePrice:
 *                 type: number
 *                 minimum: 0.01
 *                 maximum: 999999.99
 *               promoPrice:
 *                 type: number
 *                 minimum: 0.01
 *                 maximum: 999999.99
 *               promoStartAt:
 *                 type: string
 *                 format: date-time
 *               promoEndAt:
 *                 type: string
 *                 format: date-time
 *               categoryId:
 *                 type: string
 *                 format: cuid
 *               supplierId:
 *                 type: string
 *                 format: cuid
 *               brand:
 *                 type: string
 *                 maxLength: 100
 *               model:
 *                 type: string
 *                 maxLength: 100
 *               sku:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 100
 *               barcode:
 *                 type: string
 *                 maxLength: 50
 *               weight:
 *                 type: number
 *                 minimum: 0
 *               dimensions:
 *                 type: object
 *               warrantyMonths:
 *                 type: integer
 *                 minimum: 1
 *               status:
 *                 type: string
 *                 enum: [DRAFT, PUBLISHED, ARCHIVED]
 *                 default: DRAFT
 *               isActive:
 *                 type: boolean
 *                 default: true
 *               isFeatured:
 *                 type: boolean
 *                 default: false
 *               isNew:
 *                 type: boolean
 *                 default: false
 *               isBestSeller:
 *                 type: boolean
 *                 default: false
 *               metaTitle:
 *                 type: string
 *                 maxLength: 60
 *               metaDescription:
 *                 type: string
 *                 maxLength: 160
 *     responses:
 *       201:
 *         description: Produit créé
 *       400:
 *         description: Données invalides
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       409:
 *         description: Référence/SKU/Code-barres déjà utilisé
 */
router.post(
  '/',
  requirePermission('products.create'),
  validateBody(createProductSchema),
  productsController.create
);

// ============================================
// Mise à jour
// ============================================

/**
 * @swagger
 * /api/products/{id}:
 *   put:
 *     summary: Met à jour un produit
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               reference:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 50
 *               name:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 200
 *               slug:
 *                 type: string
 *                 maxLength: 220
 *                 pattern: '^[a-z0-9-]+$'
 *               description:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 10000
 *               shortDescription:
 *                 type: string
 *                 maxLength: 500
 *               basePrice:
 *                 type: number
 *                 minimum: 0.01
 *                 maximum: 999999.99
 *               promoPrice:
 *                 type: number
 *                 minimum: 0.01
 *                 maximum: 999999.99
 *               promoStartAt:
 *                 type: string
 *                 format: date-time
 *               promoEndAt:
 *                 type: string
 *                 format: date-time
 *               categoryId:
 *                 type: string
 *                 format: cuid
 *               supplierId:
 *                 type: string
 *                 format: cuid
 *               brand:
 *                 type: string
 *                 maxLength: 100
 *               model:
 *                 type: string
 *                 maxLength: 100
 *               sku:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 100
 *               barcode:
 *                 type: string
 *                 maxLength: 50
 *               weight:
 *                 type: number
 *                 minimum: 0
 *               dimensions:
 *                 type: object
 *               warrantyMonths:
 *                 type: integer
 *                 minimum: 1
 *               status:
 *                 type: string
 *                 enum: [DRAFT, PUBLISHED, ARCHIVED]
 *               isActive:
 *                 type: boolean
 *               isFeatured:
 *                 type: boolean
 *               isNew:
 *                 type: boolean
 *               isBestSeller:
 *                 type: boolean
 *               metaTitle:
 *                 type: string
 *                 maxLength: 60
 *               metaDescription:
 *                 type: string
 *                 maxLength: 160
 *     responses:
 *       200:
 *         description: Produit mis à jour
 *       400:
 *         description: Données invalides ou aucun champ fourni
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Produit non trouvé
 *       409:
 *         description: Référence/SKU/Code-barres déjà utilisé
 */
router.put(
  '/:id',
  requirePermission('products.update'),
  validateParams(productIdParamSchema),
  validateBody(updateProductSchema),
  productsController.update
);

// ============================================
// Changement de statut
// ============================================

/**
 * @swagger
 * /api/products/{id}/status:
 *   patch:
 *     summary: Change le statut d'un produit
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [DRAFT, PUBLISHED, ARCHIVED]
 *               reason:
 *                 type: string
 *                 minLength: 5
 *                 maxLength: 500
 *     responses:
 *       200:
 *         description: Statut changé
 *       400:
 *         description: Transition invalide
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Produit non trouvé
 */
router.patch(
  '/:id/status',
  requirePermission('products.update'),
  validateParams(productIdParamSchema),
  validateBody(updateProductStatusSchema),
  productsController.updateStatus
);

// ============================================
// Suppression
// ============================================

/**
 * @swagger
 * /api/products/{id}:
 *   delete:
 *     summary: Supprime un produit (archive si commandes liées)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [confirm]
 *             properties:
 *               confirm:
 *                 type: boolean
 *                 enum: [true]
 *                 description: Doit être true pour confirmer
 *     responses:
 *       200:
 *         description: Produit supprimé/archivé
 *       400:
 *         description: Confirmation manquante
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Produit non trouvé
 */
router.delete(
  '/:id',
  requirePermission('products.delete'),
  validateParams(productIdParamSchema),
  productsController.delete
);

export default router;