import { Router } from 'express';
import { variantsController } from './variants.controller';
import { authenticate } from '../../middlewares/auth';
import { requirePermission } from '../../middlewares/rbac';
import { validateBody, validateParams } from '../../middlewares/validation';
import {
  productIdParamSchema,
  variantIdParamSchema,
  variantSkuParamSchema,
  createVariantSchema,
  updateVariantSchema,
  batchVariantsSchema,
  stockQuantitySchema,
  setStockSchema,
} from './products.validators';

const router = Router({ mergeParams: true });

/**
 * @swagger
 * tags:
 *   name: Product Variants
 *   description: Gestion des variantes des produits
 */

// Middleware d'authentification pour toutes les routes
router.use(authenticate);

// ============================================
// Lecture
// ============================================

/**
 * @swagger
 * /api/products/{productId}/variants:
 *   get:
 *     summary: Liste les variantes d'un produit
 *     tags: [Product Variants]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *       - in: query
 *         name: activeOnly
 *         schema:
 *           type: boolean
 *           default: false
 *     responses:
 *       200:
 *         description: Liste des variantes
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Produit non trouvé
 */
router.get(
  '/',
  requirePermission('products.variants.list'),
  validateParams(productIdParamSchema),
  variantsController.list
);

/**
 * @swagger
 * /api/products/{productId}/variants/{id}:
 *   get:
 *     summary: Récupère une variante par ID
 *     tags: [Product Variants]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *     responses:
 *       200:
 *         description: Détail de la variante
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Variante non trouvée
 */
router.get(
  '/:id',
  requirePermission('products.variants.list'),
  validateParams(variantIdParamSchema),
  variantsController.getById
);

/**
 * @swagger
 * /api/products/{productId}/variants/sku/{sku}:
 *   get:
 *     summary: Récupère une variante par SKU
 *     tags: [Product Variants]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *       - in: path
 *         name: sku
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Détail de la variante
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Variante non trouvée
 */
router.get(
  '/sku/:sku',
  requirePermission('products.variants.list'),
  validateParams(variantSkuParamSchema),
  variantsController.getBySku
);

// ============================================
// Création
// ============================================

/**
 * @swagger
 * /api/products/{productId}/variants:
 *   post:
 *     summary: Crée une nouvelle variante
 *     tags: [Product Variants]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: productId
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
 *             required: [name, value, sku]
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 100
 *               value:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 100
 *               sku:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 100
 *               priceAdjustment:
 *                 type: number
 *                 default: 0
 *               stock:
 *                 type: integer
 *                 minimum: 0
 *                 default: 0
 *               isActive:
 *                 type: boolean
 *                 default: true
 *     responses:
 *       201:
 *         description: Variante créée
 *       400:
 *         description: Données invalides
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Produit non trouvé
 *       409:
 *         description: SKU déjà utilisé
 */
router.post(
  '/',
  requirePermission('products.variants.create'),
  validateParams(productIdParamSchema),
  validateBody(createVariantSchema),
  variantsController.create
);

/**
 * @swagger
 * /api/products/{productId}/variants/batch:
 *   post:
 *     summary: Crée plusieurs variantes d'un coup
 *     tags: [Product Variants]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: productId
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
 *             required: [variants]
 *             properties:
 *               variants:
 *                 type: array
 *                 minItems: 1
 *                 maxItems: 50
 *                 items:
 *                   type: object
 *                   required: [name, value, sku]
 *                   properties:
 *                     name:
 *                       type: string
 *                       minLength: 1
 *                       maxLength: 100
 *                     value:
 *                       type: string
 *                       minLength: 1
 *                       maxLength: 100
 *                     sku:
 *                       type: string
 *                       minLength: 1
 *                       maxLength: 100
 *                     priceAdjustment:
 *                       type: number
 *                       default: 0
 *                     stock:
 *                       type: integer
 *                       minimum: 0
 *                       default: 0
 *                     isActive:
 *                       type: boolean
 *                       default: true
 *     responses:
 *       201:
 *         description: Variantes créées
 *       400:
 *         description: Données invalides (max 50 variantes)
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Produit non trouvé
 *       409:
 *         description: SKU déjà utilisé
 */
router.post(
  '/batch',
  requirePermission('products.variants.create'),
  validateParams(productIdParamSchema),
  validateBody(batchVariantsSchema),
  variantsController.createBatch
);

// ============================================
// Mise à jour
// ============================================

/**
 * @swagger
 * /api/products/{productId}/variants/{id}:
 *   put:
 *     summary: Met à jour une variante
 *     tags: [Product Variants]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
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
 *               name:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 100
 *               value:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 100
 *               sku:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 100
 *               priceAdjustment:
 *                 type: number
 *               stock:
 *                 type: integer
 *                 minimum: 0
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Variante mise à jour
 *       400:
 *         description: Données invalides ou aucun champ fourni
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Variante non trouvée
 *       409:
 *         description: SKU déjà utilisé
 */
router.put(
  '/:id',
  requirePermission('products.variants.update'),
  validateParams(variantIdParamSchema),
  validateBody(updateVariantSchema),
  variantsController.update
);

// ============================================
// Gestion du stock
// ============================================

/**
 * @swagger
 * /api/products/{productId}/variants/{id}/stock/increment:
 *   patch:
 *     summary: Incrémente le stock d'une variante
 *     tags: [Product Variants]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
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
 *             required: [quantity]
 *             properties:
 *               quantity:
 *                 type: integer
 *                 minimum: 1
 *     responses:
 *       200:
 *         description: Stock incrémenté
 *       400:
 *         description: Quantité invalide
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Variante non trouvée
 */
router.patch(
  '/:id/stock/increment',
  requirePermission('products.variants.update'),
  validateParams(variantIdParamSchema),
  validateBody(stockQuantitySchema),
  variantsController.incrementStock
);

/**
 * @swagger
 * /api/products/{productId}/variants/{id}/stock/decrement:
 *   patch:
 *     summary: Décrémente le stock d'une variante
 *     tags: [Product Variants]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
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
 *             required: [quantity]
 *             properties:
 *               quantity:
 *                 type: integer
 *                 minimum: 1
 *     responses:
 *       200:
 *         description: Stock décrémenté
 *       400:
 *         description: Quantité invalide ou stock insuffisant
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Variante non trouvée
 */
router.patch(
  '/:id/stock/decrement',
  requirePermission('products.variants.update'),
  validateParams(variantIdParamSchema),
  validateBody(stockQuantitySchema),
  variantsController.decrementStock
);

/**
 * @swagger
 * /api/products/{productId}/variants/{id}/stock:
 *   patch:
 *     summary: Définit le stock d'une variante
 *     tags: [Product Variants]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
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
 *             required: [stock]
 *             properties:
 *               stock:
 *                 type: integer
 *                 minimum: 0
 *     responses:
 *       200:
 *         description: Stock défini
 *       400:
 *         description: Stock invalide
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Variante non trouvée
 */
router.patch(
  '/:id/stock',
  requirePermission('products.variants.update'),
  validateParams(variantIdParamSchema),
  validateBody(setStockSchema),
  variantsController.setStock
);

// ============================================
// Suppression
// ============================================

/**
 * @swagger
 * /api/products/{productId}/variants/{id}:
 *   delete:
 *     summary: Supprime une variante (désactive si commandes liées)
 *     tags: [Product Variants]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *     responses:
 *       200:
 *         description: Variante supprimée/désactivée
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Variante non trouvée
 */
router.delete(
  '/:id',
  requirePermission('products.variants.delete'),
  validateParams(variantIdParamSchema),
  variantsController.delete
);

/**
 * @swagger
 * /api/products/{productId}/variants:
 *   delete:
 *     summary: Supprime toutes les variantes d'un produit
 *     tags: [Product Variants]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *     responses:
 *       200:
 *         description: Variantes supprimées, les autres désactivées
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Produit non trouvé
 */
router.delete(
  '/',
  requirePermission('products.variants.delete'),
  validateParams(productIdParamSchema),
  variantsController.deleteAll
);

export default router;