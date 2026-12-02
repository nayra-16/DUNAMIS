import { Router } from 'express';
import {
  getOrderTrackingController,
  getOrderTrackingHistoryController,
  getPackageTrackingController,
  listPackagesTrackingController,
  createTrackingEventController,
  updateTrackingStatusController,
  createShipmentTrackingController,
  updateShipmentTrackingController,
  getShipmentTrackingController,
  getTrackingStatsController,
} from './tracking.controller';
import { authenticate } from '../../middlewares/auth';
import { requirePermission } from '../../middlewares/rbac';
import { validate } from '../../middlewares/validation';
import {
  trackingQuerySchema,
  trackingIdParamSchema,
  trackingByPackageIdParamSchema,
  createTrackingEventSchema,
  updateTrackingStatusSchema,
  createShipmentTrackingSchema,
  updateShipmentTrackingSchema,
} from './tracking.validators';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Tracking
 *   description: Suivi des commandes et colis
 */

/**
 * @swagger
 * /api/tracking/{orderId}:
 *   get:
 *     summary: Obtenir le suivi d'une commande (client)
 *     tags: [Tracking]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *     responses:
 *       200:
 *         description: Détails du suivi
 *       404:
 *         description: Suivi non trouvé
 */
router.get(
  '/:orderId',
  authenticate,
  validate(trackingIdParamSchema),
  getOrderTrackingController
);

/**
 * @swagger
 * /api/tracking/{orderId}/history:
 *   get:
 *     summary: Obtenir l'historique de suivi d'une commande (client)
 *     tags: [Tracking]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *     responses:
 *       200:
 *         description: Historique des événements
 *       404:
 *         description: Suivi non trouvé
 */
router.get(
  '/:orderId/history',
  authenticate,
  validate(trackingIdParamSchema),
  getOrderTrackingHistoryController
);

/**
 * @swagger
 * /api/tracking/{orderId}/shipment:
 *   get:
 *     summary: Obtenir le suivi d'expédition d'une commande
 *     tags: [Tracking]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *     responses:
 *       200:
 *         description: Détails du suivi d'expédition
 *       404:
 *         description: Suivi d'expédition non trouvé
 */
router.get(
  '/:orderId/shipment',
  authenticate,
  validate(trackingIdParamSchema),
  getShipmentTrackingController
);

/**
 * @swagger
 * /api/tracking/stats:
 *   get:
 *     summary: Statistiques de suivi (admin)
 *     tags: [Tracking]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Statistiques de suivi
 */
router.get(
  '/stats',
  authenticate,
  requirePermission('packages.view'),
  getTrackingStatsController
);

/**
 * @swagger
 * /api/tracking/admin:
 *   get:
 *     summary: Lister tous les colis avec suivi (admin)
 *     tags: [Tracking]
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
 *         name: status
 *         schema:
 *           type: string
 *           enum: [RECEIVED, REGISTERED, STORED, TRANSFERRED, AT_RELAY, READY_FOR_PICKUP, OUT_FOR_DELIVERY, DELIVERED, FAILED_DELIVERY, RETURNED_TO_SENDER, LOST, DAMAGED]
 *       - in: query
 *         name: orderId
 *         schema:
 *           type: string
 *           format: cuid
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
 *         name: sortBy
 *         schema:
 *           type: string
 *           enum: [createdAt, updatedAt, status]
 *           default: updatedAt
 *       - in: query
 *         name: sortOrder
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *     responses:
 *       200:
 *         description: Liste des colis paginée
 */
router.get(
  '/admin',
  authenticate,
  requirePermission('packages.list'),
  validate(trackingQuerySchema),
  listPackagesTrackingController
);

/**
 * @swagger
 * /api/tracking/packages/{packageId}:
 *   get:
 *     summary: Obtenir le suivi d'un colis par ID (admin/staff)
 *     tags: [Tracking]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: packageId
 *         required: true
 *         schema:
 *           type: string
 *           format: cuid
 *     responses:
 *       200:
 *         description: Détails du suivi du colis
 *       404:
 *         description: Colis non trouvé
 */
router.get(
  '/packages/:packageId',
  authenticate,
  requirePermission('packages.view'),
  validate(trackingByPackageIdParamSchema),
  getPackageTrackingController
);

/**
 * @swagger
 * /api/tracking/packages/{packageId}/events:
 *   post:
 *     summary: Créer un événement de suivi pour un colis (admin/staff)
 *     tags: [Tracking]
 *     security:
 *       - bearerAuth: []
 *     parameters:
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
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [RECEIVED, REGISTERED, STORED, TRANSFERRED, AT_RELAY, READY_FOR_PICKUP, OUT_FOR_DELIVERY, DELIVERED, FAILED_DELIVERY, RETURNED_TO_SENDER, LOST, DAMAGED]
 *               location:
 *                 type: string
 *                 maxLength: 200
 *               latitude:
 *                 type: number
 *                 minimum: -90
 *                 maximum: 90
 *               longitude:
 *                 type: number
 *                 minimum: -180
 *                 maximum: 180
 *               notes:
 *                 type: string
 *                 maxLength: 500
 *     responses:
 *       201:
 *         description: Événement créé
 *       404:
 *         description: Colis non trouvé
 *       409:
 *         description: Événement déjà existant pour ce statut
 */
router.post(
  '/packages/:packageId/events',
  authenticate,
  requirePermission('packages.update'),
  validate(createTrackingEventSchema),
  createTrackingEventController
);

/**
 * @swagger
 * /api/tracking/{orderId}/status:
 *   patch:
 *     summary: Mettre à jour le statut de suivi depuis une commande (admin)
 *     tags: [Tracking]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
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
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [RECEIVED, REGISTERED, STORED, TRANSFERRED, AT_RELAY, READY_FOR_PICKUP, OUT_FOR_DELIVERY, DELIVERED, FAILED_DELIVERY, RETURNED_TO_SENDER, LOST, DAMAGED]
 *               location:
 *                 type: string
 *                 maxLength: 200
 *               latitude:
 *                 type: number
 *                 minimum: -90
 *                 maximum: 90
 *               longitude:
 *                 type: number
 *                 minimum: -180
 *                 maximum: 180
 *               notes:
 *                 type: string
 *                 maxLength: 500
 *     responses:
 *       200:
 *         description: Statut mis à jour
 *       404:
 *         description: Commande non trouvée
 */
router.patch(
  '/:orderId/status',
  authenticate,
  requirePermission('packages.update'),
  validate(updateTrackingStatusSchema),
  updateTrackingStatusController
);

/**
 * @swagger
 * /api/tracking/{orderId}/shipment:
 *   post:
 *     summary: Créer un suivi d'expédition pour une commande (admin)
 *     tags: [Tracking]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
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
 *               - trackingNumber
 *               - carrier
 *             properties:
 *               trackingNumber:
 *                 type: string
 *                 minLength: 5
 *                 maxLength: 100
 *               carrier:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 100
 *               status:
 *                 type: string
 *                 default: SHIPPED
 *               shippedAt:
 *                 type: string
 *                 format: date-time
 *     responses:
 *       201:
 *         description: Suivi d'expédition créé
 *       404:
 *         description: Commande non trouvée
 *       409:
 *         description: Suivi d'expédition déjà existant
 */
router.post(
  '/:orderId/shipment',
  authenticate,
  requirePermission('orders.updateStatus'),
  validate(createShipmentTrackingSchema),
  createShipmentTrackingController
);

/**
 * @swagger
 * /api/tracking/{orderId}/shipment:
 *   patch:
 *     summary: Mettre à jour un suivi d'expédition (admin)
 *     tags: [Tracking]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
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
 *               trackingNumber:
 *                 type: string
 *                 minLength: 5
 *                 maxLength: 100
 *               carrier:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 100
 *               status:
 *                 type: string
 *               shippedAt:
 *                 type: string
 *                 format: date-time
 *               deliveredAt:
 *                 type: string
 *                 format: date-time
 *     responses:
 *       200:
 *         description: Suivi d'expédition mis à jour
 *       404:
 *         description: Suivi d'expédition non trouvé
 */
router.patch(
  '/:orderId/shipment',
  authenticate,
  requirePermission('orders.updateStatus'),
  validate(updateShipmentTrackingSchema),
  updateShipmentTrackingController
);

export { router as trackingRoutes };