import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  getDeliveryByIdHandler,
  listDeliveriesHandler,
  createDeliveryHandler,
  updateDeliveryHandler,
  assignAgentHandler,
  updateDeliveryStatusHandler,
  createAttemptHandler,
  confirmDeliveryHandler,
  rescheduleDeliveryHandler,
  getDeliveryHistoryHandler,
  getDeliveryStatsHandler,
  getMyDeliveriesHandler,
  createDeliveryFromOrderHandler,
} from './deliveries.controller';
import {
  deliveryQuerySchema,
  deliveryIdParamSchema,
  createDeliveryFromOrderSchema,
  createDeliverySchema,
  updateDeliverySchema,
  assignAgentSchema,
  updateDeliveryStatusSchema,
  createAttemptSchema,
  confirmDeliverySchema,
  rescheduleDeliverySchema,
  deliveryHistoryQuerySchema,
} from './deliveries.validators';
import { validate } from '../../middlewares/validation';
import { authenticate } from '../../middlewares/auth';
import { requireRole } from '../../middlewares/rbac';
import { auditLogger } from '../../middlewares/audit-logger';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Deliveries
 *   description: Gestion des livraisons et tournées des livreurs
 */

/**
 * @swagger
 * /api/deliveries:
 *   get:
 *     summary: Liste toutes les livraisons avec pagination et filtres
 *     tags: [Deliveries]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Numéro de page
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *         description: Nombre d'éléments par page
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [ASSIGNED, IN_PROGRESS, DELIVERED, FAILED, RETURNED_TO_RELAY, CANCELLED, RESCHEDULED]
 *         description: Filtrer par statut
 *       - in: query
 *         name: agentId
 *         schema:
 *           type: string
 *           format: cuid
 *         description: Filtrer par livreur
 *       - in: query
 *         name: dateFrom
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Date de début (ISO 8601)
 *       - in: query
 *         name: dateTo
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Date de fin (ISO 8601)
 *       - in: query
 *         name: sortBy
 *         schema:
 *           type: string
 *           enum: [createdAt, updatedAt, scheduledAt, status]
 *           default: createdAt
 *         description: Champ de tri
 *       - in: query
 *         name: sortOrder
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *         description: Ordre de tri
 *     responses:
 *       200:
 *         description: Liste paginée des livraisons
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/DeliveryListOutput'
 *                 meta:
 *                   type: object
 *                   properties:
 *                     total:
 *                       type: integer
 *                     page:
 *                       type: integer
 *                     limit:
 *                       type: integer
 *                     totalPages:
 *                       type: integer
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Accès refusé
 */
router.get(
  '/',
  authenticate,
  requireRole(Role.ADMIN, Role.DIRECTION, Role.LOGISTICS_MANAGER, Role.STOCK_MANAGER, Role.TECH_LEAD),
  auditLogger,
  validate(deliveryQuerySchema),
  listDeliveriesHandler
);

/**
 * @swagger
 * /api/deliveries/stats:
 *   get:
 *     summary: Statistiques globales des livraisons (admin)
 *     tags: [Deliveries]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Statistiques des livraisons
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/DeliveryStatsOutput'
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Accès refusé
 */
router.get(
  '/stats',
  authenticate,
  requireRole(Role.ADMIN, Role.DIRECTION, Role.LOGISTICS_MANAGER),
  auditLogger,
  getDeliveryStatsHandler
);

/**
 * @swagger
 * /api/deliveries/my-deliveries:
 *   get:
 *     summary: Mes livraisons assignées (espace livreur)
 *     tags: [Deliveries]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Numéro de page
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *         description: Nombre d'éléments par page
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [ASSIGNED, IN_PROGRESS, DELIVERED, FAILED, RETURNED_TO_RELAY, CANCELLED, RESCHEDULED]
 *         description: Filtrer par statut
 *       - in: query
 *         name: dateFrom
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Date de début (ISO 8601)
 *       - in: query
 *         name: dateTo
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Date de fin (ISO 8601)
 *       - in: query
 *         name: sortBy
 *         schema:
 *           type: string
 *           enum: [createdAt, updatedAt, scheduledAt, status]
 *           default: createdAt
 *         description: Champ de tri
 *       - in: query
 *         name: sortOrder
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *         description: Ordre de tri
 *     responses:
 *       200:
 *         description: Liste paginée des livraisons du livreur connecté
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/DeliveryListOutput'
 *                 meta:
 *                   type: object
 *                   properties:
 *                     total:
 *                       type: integer
 *                     page:
 *                       type: integer
 *                     limit:
 *                       type: integer
 *                     totalPages:
 *                       type: integer
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Accès refusé - rôle DELIVERY_AGENT requis
 */
router.get(
  '/my-deliveries',
  authenticate,
  requireRole(Role.ADMIN, Role.DELIVERY_AGENT),
  auditLogger,
  validate(deliveryQuerySchema),
  getMyDeliveriesHandler
);

/**
 * @swagger
 * /api/deliveries/{id}:
 *   get:
 *     summary: Récupère une livraison par ID
 *     tags: [Deliveries]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *         description: ID de la livraison
 *     responses:
 *       200:
 *         description: Détails de la livraison
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/DeliveryOutput'
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Accès refusé
 *       404:
 *         description: Livraison non trouvée
 */
router.get(
  '/:id',
  authenticate,
  requireRole(Role.ADMIN, Role.DIRECTION, Role.LOGISTICS_MANAGER, Role.STOCK_MANAGER, Role.TECH_LEAD, Role.DELIVERY_AGENT),
  auditLogger,
  validate(deliveryIdParamSchema),
  getDeliveryByIdHandler
);

/**
 * @swagger
 * /api/deliveries:
 *   post:
 *     summary: Crée une nouvelle livraison
 *     tags: [Deliveries]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - packageId
 *               - agentId
 *               - addressId
 *             properties:
 *               packageId:
 *                 type: string
 *                 format: cuid
 *                 description: ID du colis
 *               agentId:
 *                 type: string
 *                 format: cuid
 *                 description: ID du livreur (doit avoir le rôle DELIVERY_AGENT)
 *               addressId:
 *                 type: string
 *                 format: cuid
 *                 description: ID de l'adresse de livraison
 *               scheduledAt:
 *                 type: string
 *                 format: date-time
 *                 description: Date/heure planifiée (optionnel)
 *               notes:
 *                 type: string
 *                 maxLength: 500
 *                 description: Notes additionnelles
 *     responses:
 *       201:
 *         description: Livraison créée
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/DeliveryOutput'
 *       400:
 *         description: Données invalides
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Accès refusé
 *       404:
 *         description: Colis, livreur ou adresse non trouvé
 *       409:
 *         description: Une livraison existe déjà pour ce colis
 */
router.post(
  '/',
  authenticate,
  requireRole(Role.ADMIN, Role.DIRECTION, Role.LOGISTICS_MANAGER),
  auditLogger,
  validate(createDeliverySchema),
  createDeliveryHandler
);

/**
 * @swagger
 * /api/deliveries/from-order/{orderId}:
 *   post:
 *     summary: Crée une livraison à partir d'une commande
 *     tags: [Deliveries]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *         description: ID de la commande
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - agentId
 *             properties:
 *               agentId:
 *                 type: string
 *                 format: cuid
 *                 description: ID du livreur (doit avoir le rôle DELIVERY_AGENT)
 *     responses:
 *       201:
 *         description: Livraison créée
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/DeliveryOutput'
 *       400:
 *         description: Données invalides ou commande sans colis/adresse
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Accès refusé
 *       404:
 *         description: Commande ou colis non trouvé
 *       409:
 *         description: Une livraison existe déjà pour ce colis
 */
router.post(
  '/from-order/:orderId',
  authenticate,
  requireRole(Role.ADMIN, Role.DIRECTION, Role.LOGISTICS_MANAGER),
  auditLogger,
  validate(createDeliveryFromOrderSchema),
  createDeliveryFromOrderHandler
);

/**
 * @swagger
 * /api/deliveries/{id}:
 *   patch:
 *     summary: Met à jour une livraison (admin)
 *     tags: [Deliveries]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *         description: ID de la livraison
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               agentId:
 *                 type: string
 *                 format: cuid
 *                 description: Nouvel ID de livreur
 *               addressId:
 *                 type: string
 *                 format: cuid
 *                 description: Nouvel ID d'adresse
 *               scheduledAt:
 *                 type: string
 *                 format: date-time
 *                 nullable: true
 *                 description: Nouvelle date/heure planifiée (null pour supprimer)
 *               notes:
 *                 type: string
 *                 maxLength: 500
 *                 description: Notes additionnelles
 *     responses:
 *       200:
 *         description: Livraison mise à jour
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/DeliveryOutput'
 *       400:
 *         description: Données invalides ou aucun champ fourni
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Accès refusé
 *       404:
 *         description: Livraison non trouvée
 */
router.patch(
  '/:id',
  authenticate,
  requireRole(Role.ADMIN, Role.DIRECTION, Role.LOGISTICS_MANAGER),
  auditLogger,
  validate(updateDeliverySchema),
  updateDeliveryHandler
);

/**
 * @swagger
 * /api/deliveries/{id}/assign:
 *   patch:
 *     summary: Assigne ou réassigne un livreur à une livraison
 *     tags: [Deliveries]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *         description: ID de la livraison
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - agentId
 *             properties:
 *               agentId:
 *                 type: string
 *                 format: cuid
 *                 description: ID du nouveau livreur (doit avoir le rôle DELIVERY_AGENT)
 *     responses:
 *       200:
 *         description: Livreur assigné
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/DeliveryOutput'
 *       400:
 *         description: Données invalides
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Accès refusé
 *       404:
 *         description: Livraison ou livreur non trouvé
 */
router.patch(
  '/:id/assign',
  authenticate,
  requireRole(Role.ADMIN, Role.DIRECTION, Role.LOGISTICS_MANAGER),
  auditLogger,
  validate(assignAgentSchema),
  assignAgentHandler
);

/**
 * @swagger
 * /api/deliveries/{id}/status:
 *   patch:
 *     summary: Met à jour le statut d'une livraison (livreur ou admin)
 *     tags: [Deliveries]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *         description: ID de la livraison
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [ASSIGNED, IN_PROGRESS, DELIVERED, FAILED, RETURNED_TO_RELAY, CANCELLED, RESCHEDULED]
 *                 description: Nouveau statut
 *               gpsLatitude:
 *                 type: number
 *                 minimum: -90
 *                 maximum: 90
 *                 description: Latitude GPS
 *               gpsLongitude:
 *                 type: number
 *                 minimum: -180
 *                 maximum: 180
 *                 description: Longitude GPS
 *               notes:
 *                 type: string
 *                 maxLength: 500
 *                 description: Notes
 *               failureReason:
 *                 type: string
 *                 maxLength: 500
 *                 description: Raison d'échec (requis si status=FAILED)
 *               proofPhoto:
 *                 type: string
 *                 format: uri
 *                 description: Photo de preuve (requis si status=DELIVERED)
 *               proofSignature:
 *                 type: string
 *                 description: Signature de preuve (optionnel)
 *     responses:
 *       200:
 *         description: Statut mis à jour
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/DeliveryOutput'
 *       400:
 *         description: Données invalides ou transition de statut interdite
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Accès refusé (le livreur ne peut modifier que ses propres livraisons)
 *       404:
 *         description: Livraison non trouvée
 */
router.patch(
  '/:id/status',
  authenticate,
  requireRole(Role.ADMIN, Role.DIRECTION, Role.LOGISTICS_MANAGER, Role.DELIVERY_AGENT),
  auditLogger,
  validate(updateDeliveryStatusSchema),
  updateDeliveryStatusHandler
);

/**
 * @swagger
 * /api/deliveries/{id}/attempts:
 *   post:
 *     summary: Enregistre une tentative de livraison
 *     tags: [Deliveries]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *         description: ID de la livraison
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [SUCCESS, FAILED_NO_ONE, FAILED_WRONG_ADDRESS, FAILED_REFUSED, FAILED_ACCESS, FAILED_OTHER]
 *                 description: Résultat de la tentative
 *               notes:
 *                 type: string
 *                 maxLength: 500
 *                 description: Notes
 *               gpsLatitude:
 *                 type: number
 *                 minimum: -90
 *                 maximum: 90
 *                 description: Latitude GPS
 *               gpsLongitude:
 *                 type: number
 *                 minimum: -180
 *                 maximum: 180
 *                 description: Longitude GPS
 *     responses:
 *       201:
 *         description: Tentative enregistrée
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/DeliveryAttemptOutput'
 *       400:
 *         description: Données invalides
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Accès refusé
 *       404:
 *         description: Livraison non trouvée
 */
router.post(
  '/:id/attempts',
  authenticate,
  requireRole(Role.ADMIN, Role.DIRECTION, Role.LOGISTICS_MANAGER, Role.DELIVERY_AGENT),
  auditLogger,
  validate(createAttemptSchema),
  createAttemptHandler
);

/**
 * @swagger
 * /api/deliveries/{id}/confirm:
 *   post:
 *     summary: Confirme la livraison avec preuve (livreur)
 *     tags: [Deliveries]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *         description: ID de la livraison
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               proofPhoto:
 *                 type: string
 *                 format: uri
 *                 description: URL de la photo de preuve (obligatoire pour confirmer)
 *               proofSignature:
 *                 type: string
 *                 description: Signature (base64 ou texte)
 *               gpsLatitude:
 *                 type: number
 *                 minimum: -90
 *                 maximum: 90
 *                 description: Latitude GPS au moment de la livraison
 *               gpsLongitude:
 *                 type: number
 *                 minimum: -180
 *                 maximum: 180
 *                 description: Longitude GPS au moment de la livraison
 *               notes:
 *                 type: string
 *                 maxLength: 500
 *                 description: Notes
 *     responses:
 *       200:
 *         description: Livraison confirmée
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/DeliveryOutput'
 *       400:
 *         description: Livraison déjà confirmée ou données invalides
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Accès refusé
 *       404:
 *         description: Livraison non trouvée
 */
router.post(
  '/:id/confirm',
  authenticate,
  requireRole(Role.ADMIN, Role.DIRECTION, Role.LOGISTICS_MANAGER, Role.DELIVERY_AGENT),
  auditLogger,
  validate(confirmDeliverySchema),
  confirmDeliveryHandler
);

/**
 * @swagger
 * /api/deliveries/{id}/reschedule:
 *   post:
 *     summary: Reprogramme une livraison
 *     tags: [Deliveries]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *         description: ID de la livraison
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - scheduledAt
 *             properties:
 *               scheduledAt:
 *                 type: string
 *                 format: date-time
 *                 description: Nouvelle date/heure planifiée (doit être dans le futur)
 *               reason:
 *                 type: string
 *                 maxLength: 500
 *                 description: Raison de la reprogrammation
 *     responses:
 *       200:
 *         description: Livraison reprogrammée
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/DeliveryOutput'
 *       400:
 *         description: Données invalides ou date dans le passé
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Accès refusé
 *       404:
 *         description: Livraison non trouvée
 */
router.post(
  '/:id/reschedule',
  authenticate,
  requireRole(Role.ADMIN, Role.DIRECTION, Role.LOGISTICS_MANAGER, Role.DELIVERY_AGENT),
  auditLogger,
  validate(rescheduleDeliverySchema),
  rescheduleDeliveryHandler
);

/**
 * @swagger
 * /api/deliveries/{id}/history:
 *   get:
 *     summary: Historique d'une livraison (tentatives + événements colis)
 *     tags: [Deliveries]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *         description: ID de la livraison
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Numéro de page
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *         description: Nombre d'éléments par page
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           description: Type d'événement à filtrer
 *       - in: query
 *         name: dateFrom
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Date de début (ISO 8601)
 *       - in: query
 *         name: dateTo
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Date de fin (ISO 8601)
 *     responses:
 *       200:
 *         description: Historique paginé
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/DeliveryHistoryOutput'
 *                 meta:
 *                   type: object
 *                   properties:
 *                     total:
 *                       type: integer
 *                     page:
 *                       type: integer
 *                     limit:
 *                       type: integer
 *                     totalPages:
 *                       type: integer
 *       401:
 *         description: Non authentifié
 *       403:
 *         description: Accès refusé
 *       404:
 *         description: Livraison non trouvée
 */
router.get(
  '/:id/history',
  authenticate,
  requireRole(Role.ADMIN, Role.DIRECTION, Role.LOGISTICS_MANAGER, Role.STOCK_MANAGER, Role.TECH_LEAD, Role.DELIVERY_AGENT),
  auditLogger,
  validate(deliveryHistoryQuerySchema),
  getDeliveryHistoryHandler
);

export default router;