import { NextFunction, Request, Response, Router } from 'express';
import { categoriesController } from './categories.controller';
import { optionalAuth } from '../../middlewares/auth';
import { requirePermission } from '../../middlewares/rbac';
import { validateBody, validateParams, validateQuery } from '../../middlewares/validation';
import { AuthenticatedRequest } from '../../types/auth';
import {
  categoryFiltersSchema,
  categoryIdParamSchema,
  createCategorySchema,
  updateCategorySchema,
  paginationSchema,
} from './products.validators';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Categories
 *   description: Gestion des catégories produits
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
// Lecture
// ============================================

/**
 * @swagger
 * /api/categories:
 *   get:
 *     summary: Liste paginée des catégories avec filtres
 *     tags: [Categories]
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
 *         name: parentId
 *         schema:
 *           type: string
 *           format: cuid
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: sortBy
 *         schema:
 *           type: string
 *           enum: [name, sortOrder, createdAt, updatedAt]
 *           default: sortOrder
 *       - in: query
 *         name: sortOrder
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: asc
 *     responses:
 *       200:
 *         description: Liste paginée des catégories
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 */
router.get(
  '/',
  requireCatalogPermission('categories.list'),
  validateQuery(categoryFiltersSchema),
  categoriesController.list
);

/**
 * @swagger
 * /api/categories/tree:
 *   get:
 *     summary: Arborescence des catégories (pour menus)
 *     tags: [Categories]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: includeInactive
 *         schema:
 *           type: boolean
 *           default: false
 *     responses:
 *       200:
 *         description: Arborescence des catégories
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 */
router.get(
  '/tree',
  requireCatalogPermission('categories.list'),
  categoriesController.tree
);

/**
 * @swagger
 * /api/categories/:id:
 *   get:
 *     summary: Détail d'une catégorie
 *     tags: [Categories]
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
 *         description: Détail catégorie
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Catégorie non trouvée
 */
router.get(
  '/:id',
  requirePermission('categories.view'),
  validateParams(categoryIdParamSchema),
  categoriesController.getById
);

/**
 * @swagger
 * /api/categories/slug/:slug:
 *   get:
 *     summary: Détail d'une catégorie par slug
 *     tags: [Categories]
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
 *         description: Détail catégorie
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Catégorie non trouvée
 */
router.get(
  '/slug/:slug',
  requireCatalogPermission('categories.view'),
  categoriesController.getBySlug
);

/**
 * @swagger
 * /api/categories/:id/products:
 *   get:
 *     summary: Catégorie avec ses produits
 *     tags: [Categories]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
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
 *         description: Catégorie avec produits paginés
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Catégorie non trouvée
 */
router.get(
  '/:id/products',
  requirePermission('categories.view'),
  validateParams(categoryIdParamSchema),
  validateQuery(paginationSchema),
  categoriesController.getWithProducts
);

// ============================================
// Création
// ============================================

/**
 * @swagger
 * /api/categories:
 *   post:
 *     summary: Crée une nouvelle catégorie
 *     tags: [Categories]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 100
 *               slug:
 *                 type: string
 *                 maxLength: 120
 *                 pattern: '^[a-z0-9-]+$'
 *               description:
 *                 type: string
 *                 maxLength: 2000
 *               image:
 *                 type: string
 *                 format: uri
 *               icon:
 *                 type: string
 *                 maxLength: 100
 *               parentId:
 *                 type: string
 *                 format: cuid
 *               sortOrder:
 *                 type: integer
 *                 default: 0
 *               isActive:
 *                 type: boolean
 *                 default: true
 *     responses:
 *       201:
 *         description: Catégorie créée
 *       400:
 *         description: Données invalides
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       409:
 *         description: Slug déjà utilisé
 */
router.post(
  '/',
  requirePermission('categories.create'),
  validateBody(createCategorySchema),
  categoriesController.create
);

// ============================================
// Mise à jour
// ============================================

/**
 * @swagger
 * /api/categories/:id:
 *   put:
 *     summary: Met à jour une catégorie
 *     tags: [Categories]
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
 *               name:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 100
 *               slug:
 *                 type: string
 *                 maxLength: 120
 *                 pattern: '^[a-z0-9-]+$'
 *               description:
 *                 type: string
 *                 maxLength: 2000
 *               image:
 *                 type: string
 *                 format: uri
 *               icon:
 *                 type: string
 *                 maxLength: 100
 *               parentId:
 *                 type: string
 *                 format: cuid
 *               sortOrder:
 *                 type: integer
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Catégorie mise à jour
 *       400:
 *         description: Données invalides ou aucun champ fourni
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Catégorie non trouvée
 *       409:
 *         description: Slug déjà utilisé
 */
router.put(
  '/:id',
  requirePermission('categories.update'),
  validateParams(categoryIdParamSchema),
  validateBody(updateCategorySchema),
  categoriesController.update
);

// ============================================
// Activation / Désactivation
// ============================================

/**
 * @swagger
 * /api/categories/:id/activate:
 *   patch:
 *     summary: Active une catégorie
 *     tags: [Categories]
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
 *         description: Catégorie activée
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Catégorie non trouvée
 */
router.patch(
  '/:id/activate',
  requirePermission('categories.update'),
  validateParams(categoryIdParamSchema),
  categoriesController.activate
);

/**
 * @swagger
 * /api/categories/:id/deactivate:
 *   patch:
 *     summary: Désactive une catégorie
 *     tags: [Categories]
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
 *         description: Catégorie désactivée
 *       400:
 *         description: Impossible (produits/sous-catégories actifs)
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Catégorie non trouvée
 */
router.patch(
  '/:id/deactivate',
  requirePermission('categories.update'),
  validateParams(categoryIdParamSchema),
  categoriesController.deactivate
);

// ============================================
// Suppression
// ============================================

/**
 * @swagger
 * /api/categories/:id:
 *   delete:
 *     summary: Supprime une catégorie (seulement si vide)
 *     tags: [Categories]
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
 *         description: Catégorie supprimée
 *       400:
 *         description: Impossible (contient produits/sous-catégories)
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Catégorie non trouvée
 */
router.delete(
  '/:id',
  requirePermission('categories.delete'),
  validateParams(categoryIdParamSchema),
  categoriesController.delete
);

export default router;