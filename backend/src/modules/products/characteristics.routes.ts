import { Router } from 'express';
import { characteristicsController } from './characteristics.controller';
import { authenticate } from '../../middlewares/auth';
import { requirePermission } from '../../middlewares/rbac';
import { validateBody, validateParams } from '../../middlewares/validation';
import {
  productIdParamSchema,
  characteristicIdParamSchema,
  createCharacteristicSchema,
  updateCharacteristicSchema,
  batchCharacteristicsSchema,
} from './products.validators';

const router = Router({ mergeParams: true });

/**
 * @swagger
 * tags:
 *   name: Product Characteristics
 *   description: Gestion des caractéristiques des produits
 */

// Middleware d'authentification pour toutes les routes
router.use(authenticate);

// ============================================
// Lecture
// ============================================

/**
 * @swagger
 * /api/products/{productId}/characteristics:
 *   get:
 *     summary: Liste les caractéristiques d'un produit
 *     tags: [Product Characteristics]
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
 *         description: Liste des caractéristiques
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Produit non trouvé
 */
router.get(
  '/',
  requirePermission('products.characteristics.list'),
  validateParams(productIdParamSchema),
  characteristicsController.list
);

/**
 * @swagger
 * /api/products/{productId}/characteristics/grouped:
 *   get:
 *     summary: Caractéristiques groupées par groupe
 *     tags: [Product Characteristics]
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
 *         description: Caractéristiques groupées
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Produit non trouvé
 */
router.get(
  '/grouped',
  requirePermission('products.characteristics.list'),
  validateParams(productIdParamSchema),
  characteristicsController.grouped
);

/**
 * @swagger
 * /api/products/{productId}/characteristics/{id}:
 *   get:
 *     summary: Récupère une caractéristique par ID
 *     tags: [Product Characteristics]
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
 *         description: Détail de la caractéristique
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Caractéristique non trouvée
 */
router.get(
  '/:id',
  requirePermission('products.characteristics.list'),
  validateParams(characteristicIdParamSchema),
  characteristicsController.getById
);

// ============================================
// Création
// ============================================

/**
 * @swagger
 * /api/products/{productId}/characteristics:
 *   post:
 *     summary: Crée une nouvelle caractéristique
 *     tags: [Product Characteristics]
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
 *             required: [name, value]
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 100
 *               value:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 500
 *               group:
 *                 type: string
 *                 maxLength: 100
 *               sortOrder:
 *                 type: integer
 *                 default: 0
 *     responses:
 *       201:
 *         description: Caractéristique créée
 *       400:
 *         description: Données invalides
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Produit non trouvé
 */
router.post(
  '/',
  requirePermission('products.characteristics.create'),
  validateParams(productIdParamSchema),
  validateBody(createCharacteristicSchema),
  characteristicsController.create
);

/**
 * @swagger
 * /api/products/{productId}/characteristics/batch:
 *   post:
 *     summary: Crée plusieurs caractéristiques d'un coup
 *     tags: [Product Characteristics]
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
 *             required: [characteristics]
 *             properties:
 *               characteristics:
 *                 type: array
 *                 minItems: 1
 *                 maxItems: 50
 *                 items:
 *                   type: object
 *                   required: [name, value]
 *                   properties:
 *                     name:
 *                       type: string
 *                       minLength: 1
 *                       maxLength: 100
 *                     value:
 *                       type: string
 *                       minLength: 1
 *                       maxLength: 500
 *                     group:
 *                       type: string
 *                       maxLength: 100
 *                     sortOrder:
 *                       type: integer
 *                       default: 0
 *     responses:
 *       201:
 *         description: Caractéristiques créées
 *       400:
 *         description: Données invalides (max 50 caractéristiques)
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Produit non trouvé
 */
router.post(
  '/batch',
  requirePermission('products.characteristics.create'),
  validateParams(productIdParamSchema),
  validateBody(batchCharacteristicsSchema),
  characteristicsController.createBatch
);

// ============================================
// Mise à jour
// ============================================

/**
 * @swagger
 * /api/products/{productId}/characteristics/{id}:
 *   put:
 *     summary: Met à jour une caractéristique
 *     tags: [Product Characteristics]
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
 *                 maxLength: 500
 *               group:
 *                 type: string
 *                 maxLength: 100
 *               sortOrder:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Caractéristique mise à jour
 *       400:
 *         description: Données invalides ou aucun champ fourni
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Caractéristique non trouvée
 */
router.put(
  '/:id',
  requirePermission('products.characteristics.update'),
  validateParams(characteristicIdParamSchema),
  validateBody(updateCharacteristicSchema),
  characteristicsController.update
);

// ============================================
// Suppression
// ============================================

/**
 * @swagger
 * /api/products/{productId}/characteristics/{id}:
 *   delete:
 *     summary: Supprime une caractéristique
 *     tags: [Product Characteristics]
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
 *         description: Caractéristique supprimée
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Caractéristique non trouvée
 */
router.delete(
  '/:id',
  requirePermission('products.characteristics.delete'),
  validateParams(characteristicIdParamSchema),
  characteristicsController.delete
);

/**
 * @swagger
 * /api/products/{productId}/characteristics:
 *   delete:
 *     summary: Supprime toutes les caractéristiques d'un produit
 *     tags: [Product Characteristics]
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
 *         description: Caractéristiques supprimées
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Produit non trouvé
 */
router.delete(
  '/',
  requirePermission('products.characteristics.delete'),
  validateParams(productIdParamSchema),
  characteristicsController.deleteAll
);

export default router;