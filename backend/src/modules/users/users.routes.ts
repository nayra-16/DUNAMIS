import { Router } from 'express';
import { usersController } from './users.controller';
import { addressesController } from './addresses.controller';
import { authenticate } from '../../middlewares/auth';
import { requirePermission, requireRole } from '../../middlewares/rbac';
import { validateBody, validateParams, validateQuery } from '../../middlewares/validation';
import {
  userIdParamSchema,
  userFiltersSchema,
  paginationSchema,
  createUserSchema,
  updateUserSchema,
  updateUserStatusSchema,
  updateUserRoleSchema,
  deleteUserSchema,
  exportUsersSchema,
  bulkActionSchema,
  userHistoryQuerySchema,
} from './users.validators';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Users (Back-Office)
 *   description: Gestion des utilisateurs - Administration
 */

// ============================================
// Middlewares d'authentification pour toutes les routes back-office
// ============================================
router.use(authenticate);

// ============================================
// Export CSV (ADMIN, DIRECTION, COMPTABLE)
// ============================================

/**
 * @swagger
 * /api/users/export:
 *   get:
 *     summary: Export CSV des utilisateurs
 *     tags: [Users (Back-Office)]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *           enum: [ADMIN, DIRECTION, RESPONSABLE_COMMERCIAL, GESTIONNAIRE_STOCK, RESPONSABLE_LOGISTIQUE, SERVICE_CLIENT, COMPTABLE, LIVREUR, CLIENT]
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [ACTIVE, SUSPENDED, PENDING_VERIFICATION, DELETED]
 *       - in: query
 *         name: emailVerified
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: phoneVerified
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: dateFrom
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: dateTo
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: hasOrders
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: sortBy
 *         schema:
 *           type: string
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
 *         content:
 *           text/csv:
 *             schema:
 *               type: string
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 */
router.get(
  '/export',
  requirePermission('users.export'),
  validateQuery(exportUsersSchema),
  usersController.export
);

// ============================================
// Actions Groupées (ADMIN seulement)
// ============================================

/**
 * @swagger
 * /api/users/bulk:
 *   post:
 *     summary: Actions groupées sur plusieurs utilisateurs
 *     tags: [Users (Back-Office)]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userIds, action, confirm]
 *             properties:
 *               userIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                 minItems: 1
 *                 maxItems: 100
 *               action:
 *                 type: string
 *                 enum: [updateStatus, updateRole, delete, sendNotification]
 *               data:
 *                 type: object
 *                 properties:
 *                   status:
 *                     type: string
 *                     enum: [ACTIVE, SUSPENDED, DELETED]
 *                   role:
 *                     type: string
 *                     enum: [ADMIN, DIRECTION, RESPONSABLE_COMMERCIAL, GESTIONNAIRE_STOCK, RESPONSABLE_LOGISTIQUE, SERVICE_CLIENT, COMPTABLE, LIVREUR, CLIENT]
 *                   reason:
 *                     type: string
 *                   notificationTemplate:
 *                     type: string
 *               confirm:
 *                 type: boolean
 *                 enum: [true]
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
  requirePermission('users.bulk'),
  validateBody(bulkActionSchema),
  usersController.bulkAction
);

// ============================================
// Liste et Recherche (Permissions variables selon rôle)
// ============================================

/**
 * @swagger
 * /api/users:
 *   get:
 *     summary: Liste paginée des utilisateurs avec filtres
 *     tags: [Users (Back-Office)]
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
 *         name: role
 *         schema:
 *           type: string
 *           enum: [ADMIN, DIRECTION, RESPONSABLE_COMMERCIAL, GESTIONNAIRE_STOCK, RESPONSABLE_LOGISTIQUE, SERVICE_CLIENT, COMPTABLE, LIVREUR, CLIENT]
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [ACTIVE, SUSPENDED, PENDING_VERIFICATION, DELETED]
 *       - in: query
 *         name: emailVerified
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: phoneVerified
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: dateFrom
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: dateTo
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: hasOrders
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: sortBy
 *         schema:
 *           type: string
 *           default: createdAt
 *       - in: query
 *         name: sortOrder
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *     responses:
 *       200:
 *         description: Liste paginée des utilisateurs
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 */
router.get(
  '/',
  requirePermission('users.list'),
  validateQuery(userFiltersSchema.merge(paginationSchema)),
  usersController.list
);

// ============================================
// Détail utilisateur
// ============================================

/**
 * @swagger
 * /api/users/{id}:
 *   get:
 *     summary: Détail d'un utilisateur
 *     tags: [Users (Back-Office)]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Détail utilisateur
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Accès non autorisé à cet utilisateur
 *       404:
 *         description: Utilisateur non trouvé
 */
router.get(
  '/:id',
  requirePermission('users.view'),
  validateParams(userIdParamSchema),
  usersController.getById
);

// ============================================
// Création utilisateur staff (ADMIN, DIRECTION)
// ============================================

/**
 * @swagger
 * /api/users:
 *   post:
 *     summary: Crée un utilisateur staff
 *     tags: [Users (Back-Office)]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password, firstName, lastName, role]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *                 minLength: 8
 *                 maxLength: 128
 *               firstName:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 50
 *               lastName:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 50
 *               phone:
 *                 type: string
 *                 pattern: '^(\+228|00228)?[0-9]{8}$'
 *               role:
 *                 type: string
 *                 enum: [ADMIN, DIRECTION, RESPONSABLE_COMMERCIAL, GESTIONNAIRE_STOCK, RESPONSABLE_LOGISTIQUE, SERVICE_CLIENT, COMPTABLE, LIVREUR, CLIENT]
 *               status:
 *                 type: string
 *                 enum: [ACTIVE, SUSPENDED, PENDING_VERIFICATION]
 *                 default: ACTIVE
 *     responses:
 *       201:
 *         description: Utilisateur créé
 *       400:
 *         description: Données invalides
 *       403:
 *         description: Permission insuffisante ou hiérarchie violée
 *       409:
 *         description: Email ou téléphone déjà utilisé
 *       401:
 *         description: Non authentifié
 */
router.post(
  '/',
  requirePermission('users.create'),
  validateBody(createUserSchema),
  usersController.create
);

// ============================================
// Mise à jour informations de base
// ============================================

/**
 * @swagger
 * /api/users/{id}:
 *   put:
 *     summary: Met à jour les informations de base d'un utilisateur
 *     tags: [Users (Back-Office)]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firstName:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 50
 *               lastName:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 50
 *               phone:
 *                 type: string
 *                 pattern: '^(\+228|00228)?[0-9]{8}$'
 *               avatar:
 *                 type: string
 *                 format: uri
 *     responses:
 *       200:
 *         description: Utilisateur mis à jour
 *       400:
 *         description: Données invalides ou aucun champ fourni
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Utilisateur non trouvé
 *       409:
 *         description: Téléphone déjà utilisé
 *       401:
 *         description: Non authentifié
 */
router.put(
  '/:id',
  requirePermission('users.update'),
  validateParams(userIdParamSchema),
  validateBody(updateUserSchema),
  usersController.update
);

// ============================================
// Changement Statut
// ============================================

/**
 * @swagger
 * /api/users/{id}/status:
 *   patch:
 *     summary: Change le statut d'un utilisateur
 *     tags: [Users (Back-Office)]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status, reason]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [ACTIVE, SUSPENDED, DELETED]
 *               reason:
 *                 type: string
 *                 minLength: 5
 *                 maxLength: 500
 *                 description: Motif obligatoire pour toute modification de statut
 *     responses:
 *       200:
 *         description: Statut changé
 *       400:
 *         description: Transition invalide, raison trop courte, ou même statut
 *       403:
 *         description: Permission insuffisante ou auto-modification interdite
 *       404:
 *         description: Utilisateur non trouvé
 *       401:
 *         description: Non authentifié
 */
router.patch(
  '/:id/status',
  requirePermission('users.updateStatus'),
  validateParams(userIdParamSchema),
  validateBody(updateUserStatusSchema),
  usersController.updateStatus
);

// ============================================
// Changement Rôle (ADMIN seulement)
// ============================================

/**
 * @swagger
 * /api/users/{id}/role:
 *   patch:
 *     summary: Change le rôle d'un utilisateur (ADMIN seulement)
 *     tags: [Users (Back-Office)]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [role, reason]
 *             properties:
 *               role:
 *                 type: string
 *                 enum: [ADMIN, DIRECTION, RESPONSABLE_COMMERCIAL, GESTIONNAIRE_STOCK, RESPONSABLE_LOGISTIQUE, SERVICE_CLIENT, COMPTABLE, LIVREUR, CLIENT]
 *               reason:
 *                 type: string
 *                 minLength: 5
 *                 maxLength: 500
 *                 description: Motif obligatoire pour changement de rôle
 *     responses:
 *       200:
 *         description: Rôle changé
 *       400:
 *         description: Hiérarchie violée, même rôle, ou auto-modification
 *       403:
 *         description: Réservé aux administrateurs
 *       404:
 *         description: Utilisateur non trouvé
 *       401:
 *         description: Non authentifié
 */
router.patch(
  '/:id/role',
  requirePermission('users.updateRole'),
  validateParams(userIdParamSchema),
  validateBody(updateUserRoleSchema),
  usersController.updateRole
);

// ============================================
// Suppression (Soft Delete - ADMIN seulement)
// ============================================

/**
 * @swagger
 * /api/users/{id}:
 *   delete:
 *     summary: Supprime un utilisateur (soft delete - ADMIN seulement)
 *     tags: [Users (Back-Office)]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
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
 *                 description: Doit être true pour confirmer la suppression
 *               reason:
 *                 type: string
 *                 maxLength: 500
 *     responses:
 *       200:
 *         description: Utilisateur supprimé (soft delete)
 *       400:
 *         description: Confirmation manquante ou déjà supprimé
 *       403:
 *         description: Réservé aux administrateurs ou auto-suppression interdite
 *       404:
 *         description: Utilisateur non trouvé
 *       401:
 *         description: Non authentifié
 */
router.delete(
  '/:id',
  requirePermission('users.delete'),
  validateParams(userIdParamSchema),
  validateBody(deleteUserSchema),
  usersController.delete
);

// ============================================
// Historiques
// ============================================

/**
 * @swagger
 * /api/users/{id}/history/status:
 *   get:
 *     summary: Historique des changements de statut
 *     tags: [Users (Back-Office)]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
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
 *         description: Historique des statuts
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Utilisateur non trouvé
 */
router.get(
  '/:id/history/status',
  requirePermission('users.view'),
  validateParams(userIdParamSchema),
  validateQuery(userHistoryQuerySchema),
  usersController.getStatusHistory
);

/**
 * @swagger
 * /api/users/{id}/history/role:
 *   get:
 *     summary: Historique des changements de rôle
 *     tags: [Users (Back-Office)]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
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
 *         description: Historique des rôles
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Utilisateur non trouvé
 */
router.get(
  '/:id/history/role',
  requirePermission('users.view'),
  validateParams(userIdParamSchema),
  validateQuery(userHistoryQuerySchema),
  usersController.getRoleHistory
);

/**
 * @swagger
 * /api/users/{id}/history/audit:
 *   get:
 *     summary: Audit logs d'un utilisateur
 *     tags: [Users (Back-Office)]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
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
 *         description: Audit logs
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Permission insuffisante
 *       404:
 *         description: Utilisateur non trouvé
 */
router.get(
  '/:id/history/audit',
  requirePermission('users.view'),
  validateParams(userIdParamSchema),
  validateQuery(userHistoryQuerySchema),
  usersController.getAuditLogs
);

// ============================================
// Routes Adresses (Client - /api/users/me/addresses)
// ============================================
// Ces routes sont gérées par addresses.routes.ts et montées séparément

export default router;