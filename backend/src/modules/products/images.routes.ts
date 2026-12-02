import { Router } from 'express';
import { imagesController } from './images.controller';
import { authenticate } from '../../middlewares/auth';
import { requirePermission } from '../../middlewares/rbac';
import { validateBody, validateParams } from '../../middlewares/validation';
import {
  productIdParamSchema,
  imageIdParamSchema,
  createImageSchema,
  updateImageSchema,
  reorderImagesSchema,
  setPrimaryImageSchema,
  batchImagesSchema,
} from './products.validators';

const router = Router({ mergeParams: true });

/**
 * @swagger
 * tags:
 *   name: Product Images
 *   description: Gestion des images des produits
 */

// Middleware d'authentification pour toutes les routes
router.use(authenticate);

// ============================================
// Lecture
// ============================================

/**
 * @swagger
 * /api/products/{productId}/images:
 *   get:
 *     summary: Liste les images d'un produit
 *     tags: [Product Images]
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
 *         description: Liste des images
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Produit non trouvé
 */
router.get(
  '/',
  requirePermission('products.images.list'),
  validateParams(productIdParamSchema),
  imagesController.list
);

/**
 * @swagger
 * /api/products/{productId}/images/primary:
 *   get:
 *     summary: Récupère l'image principale d'un produit
 *     tags: [Product Images]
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
 *         description: Image principale
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Produit non trouvé ou pas d'image principale
 */
router.get(
  '/primary',
  requirePermission('products.images.list'),
  validateParams(productIdParamSchema),
  imagesController.getPrimary
);

/**
 * @swagger
 * /api/products/{productId}/images/{id}:
 *   get:
 *     summary: Récupère une image par ID
 *     tags: [Product Images]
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
 *         description: Détail de l'image
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Image non trouvée
 */
router.get(
  '/:id',
  requirePermission('products.images.list'),
  validateParams(imageIdParamSchema),
  imagesController.getById
);

// ============================================
// Création
// ============================================

/**
 * @swagger
 * /api/products/{productId}/images:
 *   post:
 *     summary: Ajoute une image à un produit
 *     tags: [Product Images]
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
 *             required: [url]
 *             properties:
 *               url:
 *                 type: string
 *                 format: uri
 *                 maxLength: 500
 *               alt:
 *                 type: string
 *                 maxLength: 200
 *               sortOrder:
 *                 type: integer
 *                 default: 0
 *               isPrimary:
 *                 type: boolean
 *                 default: false
 *     responses:
 *       201:
 *         description: Image ajoutée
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
  requirePermission('products.images.create'),
  validateParams(productIdParamSchema),
  validateBody(createImageSchema),
  imagesController.create
);

/**
 * @swagger
 * /api/products/{productId}/images/batch:
 *   post:
 *     summary: Ajoute plusieurs images d'un coup
 *     tags: [Product Images]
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
 *             required: [images]
 *             properties:
 *               images:
 *                 type: array
 *                 minItems: 1
 *                 maxItems: 20
 *                 items:
 *                   type: object
 *                   required: [url]
 *                   properties:
 *                     url:
 *                       type: string
 *                       format: uri
 *                       maxLength: 500
 *                     alt:
 *                       type: string
 *                       maxLength: 200
 *                     sortOrder:
 *                       type: integer
 *                       default: 0
 *                     isPrimary:
 *                       type: boolean
 *                       default: false
 *     responses:
 *       201:
 *         description: Images ajoutées
 *       400:
 *         description: Données invalides (max 20 images)
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Produit non trouvé
 */
router.post(
  '/batch',
  requirePermission('products.images.create'),
  validateParams(productIdParamSchema),
  validateBody(batchImagesSchema),
  imagesController.createBatch
);

// ============================================
// Mise à jour
// ============================================

/**
 * @swagger
 * /api/products/{productId}/images/{id}:
 *   put:
 *     summary: Met à jour une image
 *     tags: [Product Images]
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
 *               url:
 *                 type: string
 *                 format: uri
 *                 maxLength: 500
 *               alt:
 *                 type: string
 *                 maxLength: 200
 *               sortOrder:
 *                 type: integer
 *               isPrimary:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Image mise à jour
 *       400:
 *         description: Données invalides ou aucun champ fourni
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Image non trouvée
 */
router.put(
  '/:id',
  requirePermission('products.images.update'),
  validateParams(imageIdParamSchema),
  validateBody(updateImageSchema),
  imagesController.update
);

/**
 * @swagger
 * /api/products/{productId}/images/reorder:
 *   patch:
 *     summary: Réorganise l'ordre des images
 *     tags: [Product Images]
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
 *             required: [images]
 *             properties:
 *               images:
 *                 type: array
 *                 minItems: 1
 *                 items:
 *                   type: object
 *                   required: [id, sortOrder]
 *                   properties:
 *                     id:
 *                       type: string
 *                       format: cuid
 *                     sortOrder:
 *                       type: integer
 *     responses:
 *       200:
 *         description: Ordre mis à jour
 *       400:
 *         description: Données invalides
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Produit non trouvé
 */
router.patch(
  '/reorder',
  requirePermission('products.images.update'),
  validateParams(productIdParamSchema),
  validateBody(reorderImagesSchema),
  imagesController.reorder
);

/**
 * @swagger
 * /api/products/{productId}/images/primary:
 *   patch:
 *     summary: Définit une image comme principale
 *     tags: [Product Images]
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
 *             required: [imageId]
 *             properties:
 *               imageId:
 *                 type: string
 *                 format: cuid
 *     responses:
 *       200:
 *         description: Image principale définie
 *       400:
 *         description: ID image requis
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Image non trouvée
 */
router.patch(
  '/primary',
  requirePermission('products.images.update'),
  validateParams(productIdParamSchema),
  validateBody(setPrimaryImageSchema),
  imagesController.setPrimary
);

// ============================================
// Suppression
// ============================================

/**
 * @swagger
 * /api/products/{productId}/images/{id}:
 *   delete:
 *     summary: Supprime une image
 *     tags: [Product Images]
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
 *         description: Image supprimée
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Image non trouvée
 */
router.delete(
  '/:id',
  requirePermission('products.images.delete'),
  validateParams(imageIdParamSchema),
  imagesController.delete
);

/**
 * @swagger
 * /api/products/{productId}/images:
 *   delete:
 *     summary: Supprime toutes les images d'un produit
 *     tags: [Product Images]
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
 *         description: Images supprimées
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Produit non trouvé
 */
router.delete(
  '/',
  requirePermission('products.images.delete'),
  validateParams(productIdParamSchema),
  imagesController.deleteAll
);

export default router;