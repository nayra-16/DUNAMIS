import { Router } from 'express';
import { z } from 'zod';
import {
  getRelayPointController,
  getRelayPointByCodeController,
  listRelayPointsController,
  createRelayPointController,
  updateRelayPointController,
  deleteRelayPointController,
  activateRelayPointController,
  deactivateRelayPointController,
  getRelayPackagesController,
  receivePackageAtRelayController,
  pickupPackageFromRelayController,
  returnPackageFromRelayController,
  getRelayHistoryController,
  searchNearbyRelaysController,
  getRelayStatsController,
  getMyRelayPointController,
  assignAgentToRelayController,
  removeAgentFromRelayController,
} from './relays.controller';
import { authenticate } from '../../middlewares/auth';
import { requirePermission } from '../../middlewares/rbac';
import { validate } from '../../middlewares/validation';
import {
  relayQuerySchema,
  relayIdParamSchema,
  createRelayPointSchema,
  updateRelayPointSchema,
  receivePackageSchema,
  pickupPackageSchema,
  relayPackageQuerySchema,
  relaySearchSchema,
  relayHistoryQuerySchema,
} from './relays.validators';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Relays
 *   description: Gestion des points relais
 */

/**
 * @swagger
 * /api/relays:
 *   get:
 *     summary: Lister les points relais (admin/staff)
 *     tags: [Relays]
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
 *           maxLength: 100
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [PENDING_SETUP, ACTIVE, INACTIVE, MAINTENANCE, FULL]
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: city
 *         schema:
 *           type: string
 *           maxLength: 100
 *       - in: query
 *         name: commune
 *         schema:
 *           type: string
 *           maxLength: 100
 *       - in: query
 *         name: sortBy
 *         schema:
 *           type: string
 *           enum: [name, code, city, commune, createdAt, currentLoad, status]
 *           default: createdAt
 *       - in: query
 *         name: sortOrder
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *     responses:
 *       200:
 *         description: Liste des points relais paginée
 */
router.get(
  '/',
  authenticate,
  requirePermission('relays.list'),
  validate(relayQuerySchema),
  listRelayPointsController
);

/**
 * @swagger
 * /api/relays/search:
 *   get:
 *     summary: Rechercher des points relais disponibles (public/client)
 *     tags: [Relays]
 *     parameters:
 *       - in: query
 *         name: city
 *         schema:
 *           type: string
 *           maxLength: 100
 *       - in: query
 *         name: commune
 *         schema:
 *           type: string
 *           maxLength: 100
 *       - in: query
 *         name: address
 *         schema:
 *           type: string
 *           maxLength: 200
 *       - in: query
 *         name: name
 *         schema:
 *           type: string
 *           maxLength: 100
 *       - in: query
 *         name: hasCapacity
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: latitude
 *         schema:
 *           type: number
 *           minimum: -90
 *           maximum: 90
 *       - in: query
 *         name: longitude
 *         schema:
 *           type: number
 *           minimum: -180
 *           maximum: 180
 *       - in: query
 *         name: radiusKm
 *         schema:
 *           type: number
 *           minimum: 1
 *           maximum: 100
 *           default: 10
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 20
 *     responses:
 *       200:
 *         description: Liste des points relais à proximité
 */
router.get(
  '/search',
  validate(relaySearchSchema),
  searchNearbyRelaysController
);

/**
 * @swagger
 * /api/relays/stats:
 *   get:
 *     summary: Statistiques des points relais (admin)
 *     tags: [Relays]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Statistiques des points relais
 */
router.get(
  '/stats',
  authenticate,
  requirePermission('relays.list'),
  getRelayStatsController
);

/**
 * @swagger
 * /api/relays/me:
 *   get:
 *     summary: Obtenir mon point relais assigné (agent relais)
 *     tags: [Relays]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Détails du point relais assigné
 *       404:
 *         description: Aucun point relais assigné
 */
router.get(
  '/me',
  authenticate,
  requirePermission('relays.view'),
  getMyRelayPointController
);

/**
 * @swagger
 * /api/relays/code/{code}:
 *   get:
 *     summary: Obtenir un point relais par son code (public)
 *     tags: [Relays]
 *     parameters:
 *       - in: path
 *         name: code
 *         required: true
 *         schema:
 *           type: string
 *           maxLength: 20
 *     responses:
 *       200:
 *         description: Détails du point relais
 *       404:
 *         description: Point relais non trouvé
 */
router.get(
  '/code/:code',
  getRelayPointByCodeController
);

/**
 * @swagger
 * /api/relays/{id}:
 *   get:
 *     summary: Obtenir un point relais par ID (admin/staff)
 *     tags: [Relays]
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
 *         description: Détails du point relais
 *       404:
 *         description: Point relais non trouvé
 */
router.get(
  '/:id',
  authenticate,
  requirePermission('relays.view'),
  validate(relayIdParamSchema),
  getRelayPointController
);

/**
 * @swagger
 * /api/relays:
 *   post:
 *     summary: Créer un point relais (admin)
 *     tags: [Relays]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - code
 *               - address
 *               - commune
 *               - city
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 100
 *               code:
 *                 type: string
 *                 minLength: 3
 *                 maxLength: 20
 *                 pattern: '^[A-Z0-9_-]+$'
 *               address:
 *                 type: string
 *                 minLength: 5
 *                 maxLength: 200
 *               commune:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 100
 *               city:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 100
 *               latitude:
 *                 type: number
 *                 minimum: -90
 *                 maximum: 90
 *               longitude:
 *                 type: number
 *                 minimum: -180
 *                 maximum: 180
 *               phone:
 *                 type: string
 *                 maxLength: 20
 *               email:
 *                 type: string
 *                 format: email
 *                 maxLength: 100
 *               openingHours:
 *                 type: object
 *               capacity:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 10000
 *                 default: 100
 *               managerName:
 *                 type: string
 *                 maxLength: 100
 *               managerPhone:
 *                 type: string
 *                 maxLength: 20
 *     responses:
 *       201:
 *         description: Point relais créé
 *       409:
 *         description: Code déjà utilisé
 */
router.post(
  '/',
  authenticate,
  requirePermission('relays.create'),
  validate(createRelayPointSchema),
  createRelayPointController
);

/**
 * @swagger
 * /api/relays/{id}:
 *   patch:
 *     summary: Modifier un point relais (admin)
 *     tags: [Relays]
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
 *                 minLength: 2
 *                 maxLength: 100
 *               address:
 *                 type: string
 *                 minLength: 5
 *                 maxLength: 200
 *               commune:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 100
 *               city:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 100
 *               latitude:
 *                 type: number
 *                 minimum: -90
 *                 maximum: 90
 *               longitude:
 *                 type: number
 *                 minimum: -180
 *                 maximum: 180
 *               phone:
 *                 type: string
 *                 maxLength: 20
 *               email:
 *                 type: string
 *                 format: email
 *                 maxLength: 100
 *               openingHours:
 *                 type: object
 *               capacity:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 10000
 *               managerName:
 *                 type: string
 *                 maxLength: 100
 *               managerPhone:
 *                 type: string
 *                 maxLength: 20
 *               status:
 *                 type: string
 *                 enum: [PENDING_SETUP, ACTIVE, INACTIVE, MAINTENANCE, FULL]
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Point relais mis à jour
 *       404:
 *         description: Point relais non trouvé
 *       409:
 *         description: Code déjà utilisé
 */
router.patch(
  '/:id',
  authenticate,
  requirePermission('relays.update'),
  validate(updateRelayPointSchema),
  updateRelayPointController
);

/**
 * @swagger
 * /api/relays/{id}:
 *   delete:
 *     summary: Supprimer un point relais (admin)
 *     tags: [Relays]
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
 *         name: force
 *         schema:
 *           type: boolean
 *           default: false
 *     responses:
 *       200:
 *         description: Point relais supprimé
 *       404:
 *         description: Point relais non trouvé
 *       409:
 *         description: Impossible de supprimer (colis/transferts actifs)
 */
router.delete(
  '/:id',
  authenticate,
  requirePermission('relays.delete'),
  validate(relayIdParamSchema),
  deleteRelayPointController
);

/**
 * @swagger
 * /api/relays/{id}/activate:
 *   post:
 *     summary: Activer un point relais (admin)
 *     tags: [Relays]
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
 *         description: Point relais activé
 *       404:
 *         description: Point relais non trouvé
 */
router.post(
  '/:id/activate',
  authenticate,
  requirePermission('relays.update'),
  validate(relayIdParamSchema),
  activateRelayPointController
);

/**
 * @swagger
 * /api/relays/{id}/deactivate:
 *   post:
 *     summary: Désactiver un point relais (admin)
 *     tags: [Relays]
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
 *         description: Point relais désactivé
 *       404:
 *         description: Point relais non trouvé
 */
router.post(
  '/:id/deactivate',
  authenticate,
  requirePermission('relays.update'),
  validate(relayIdParamSchema),
  deactivateRelayPointController
);

/**
 * @swagger
 * /api/relays/{id}/packages:
 *   get:
 *     summary: Lister les colis d'un point relais (admin/agent relais)
 *     tags: [Relays]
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
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Liste des colis paginée
 *       403:
 *         description: Accès non autorisé (agent relais non assigné)
 *       404:
 *         description: Point relais non trouvé
 */
router.get(
  '/:id/packages',
  authenticate,
  requirePermission('relays.view'),
  validate(relayPackageQuerySchema),
  getRelayPackagesController
);

/**
 * @swagger
 * /api/relays/{id}/packages/{packageId}/receive:
 *   post:
 *     summary: Réceptionner un colis au point relais (agent relais)
 *     tags: [Relays]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *       - in: path
 *         name: packageId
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
 *               notes:
 *                 type: string
 *                 maxLength: 500
 *     responses:
 *       201:
 *         description: Colis réceptionné
 *       400:
 *         description: Erreur de validation (capacité, statut invalide, etc.)
 *       403:
 *         description: Accès non autorisé
 *       404:
 *         description: Point relais ou colis non trouvé
 *       409:
 *         description: Point relais inactif ou colis déjà assigné
 */
router.post(
  '/:id/packages/:packageId/receive',
  authenticate,
  requirePermission('relays.packages.receive'),
  validate(receivePackageSchema),
  receivePackageAtRelayController
);

/**
 * @swagger
 * /api/relays/{id}/packages/{packageId}/pickup:
 *   post:
 *     summary: Remettre un colis au client (agent relais)
 *     tags: [Relays]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *       - in: path
 *         name: packageId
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
 *             required:
 *               - pickupCode
 *             properties:
 *               pickupCode:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 20
 *               notes:
 *                 type: string
 *                 maxLength: 500
 *     responses:
 *       200:
 *         description: Colis remis au client
 *       400:
 *         description: Code invalide ou expiré
 *       403:
 *         description: Accès non autorisé
 *       404:
 *         description: Point relais ou colis non trouvé
 *       409:
 *         description: Colis non présent au point relais
 */
router.post(
  '/:id/packages/:packageId/pickup',
  authenticate,
  requirePermission('relays.packages.pickup'),
  validate(pickupPackageSchema),
  pickupPackageFromRelayController
);

/**
 * @swagger
 * /api/relays/{id}/packages/{packageId}/return:
 *   post:
 *     summary: Marquer un colis comme retourné (agent relais/admin)
 *     tags: [Relays]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *       - in: path
 *         name: packageId
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               reason:
 *                 type: string
 *                 maxLength: 500
 *     responses:
 *       200:
 *         description: Colis marqué comme retourné
 *       403:
 *         description: Accès non autorisé
 *       404:
 *         description: Point relais ou colis non trouvé
 *       409:
 *         description: Colis non présent au point relais
 */
// Create a simple schema for return package (just notes in body)
const returnPackageSchema = z.object({
  params: z.object({
    id: z.string().cuid({ message: 'ID de point relais invalide' }),
    packageId: z.string().cuid({ message: 'ID de colis invalide' }),
  }),
  body: z.object({
    reason: z.string().max(500).optional(),
  }),
});

router.post(
  '/:id/packages/:packageId/return',
  authenticate,
  requirePermission('relays.packages.return'),
  validate(returnPackageSchema),
  returnPackageFromRelayController
);

/**
 * @swagger
 * /api/relays/{id}/history:
 *   get:
 *     summary: Obtenir l'historique d'un point relais (admin/agent relais)
 *     tags: [Relays]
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
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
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
 *     responses:
 *       200:
 *         description: Historique paginé
 *       403:
 *         description: Accès non autorisé
 *       404:
 *         description: Point relais non trouvé
 */
router.get(
  '/:id/history',
  authenticate,
  requirePermission('relays.view'),
  validate(relayHistoryQuerySchema),
  getRelayHistoryController
);

/**
 * @swagger
 * /api/relays/{id}/agent:
 *   post:
 *     summary: Assigner un agent à un point relais (admin)
 *     tags: [Relays]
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
 *             required:
 *               - userId
 *             properties:
 *               userId:
 *                 type: string
 *                 format: cuid
 *     responses:
 *       201:
 *         description: Agent assigné
 *       400:
 *         description: Erreur de validation (rôle invalide, déjà assigné)
 *       404:
 *         description: Point relais ou utilisateur non trouvé
 */
router.post(
  '/:id/agent',
  authenticate,
  requirePermission('relays.agent.assign'),
  validate(relayIdParamSchema),
  assignAgentToRelayController
);

/**
 * @swagger
 * /api/relays/{id}/agent/{userId}:
 *   delete:
 *     summary: Retirer un agent d'un point relais (admin)
 *     tags: [Relays]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *     responses:
 *       200:
 *         description: Agent retiré
 *       404:
 *         description: Point relais ou agent non trouvé
 */
router.delete(
  '/:id/agent/:userId',
  authenticate,
  requirePermission('relays.agent.remove'),
  validate(relayIdParamSchema),
  removeAgentFromRelayController
);

export { router as relayRoutes };