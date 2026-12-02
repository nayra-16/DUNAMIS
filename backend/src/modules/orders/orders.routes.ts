import { Router } from 'express';
import {
  createOrderController,
  getOrderQuoteController,
  getMyOrdersController,
  getAllOrdersController,
  getOrderByIdController,
  updateOrderStatusController,
  cancelOrderController,
  getOrderStatsController,
} from './orders.controller';
import { authenticate } from '../../middlewares/auth';
import { requirePermission } from '../../middlewares/rbac';
import { validate } from '../../middlewares/validation';
import {
  createOrderFromCartSchema,
  updateOrderStatusSchema,
  orderListQuerySchema,
  orderIdParamSchema,
  cancelOrderSchema,
  orderQuoteSchema,
} from './orders.validators';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Orders
 *   description: Gestion des commandes
 */

/**
 * @swagger
 * /api/orders:
 *   post:
 *     summary: Créer une commande depuis le panier
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - deliveryType
 *             properties:
 *               deliveryType:
 *                 type: string
 *                 enum: [HOME_DELIVERY, RELAY_PICKUP]
 *               deliveryAddressId:
 *                 type: string
 *                 format: cuid
 *               relayPointId:
 *                 type: string
 *                 format: cuid
 *               notes:
 *                 type: string
 *                 maxLength: 500
 *               idempotencyKey:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       201:
 *         description: Commande créée
 *       400:
 *         description: Panier vide ou données invalides
 *       409:
 *         description: Stock insuffisant
 */
router.post(
  '/',
  authenticate,
  validate(createOrderFromCartSchema),
  createOrderController
);

/**
 * @swagger
 * /api/orders:
 *   get:
 *     summary: Lister mes commandes
 *     tags: [Orders]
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
 *           enum: [PENDING, CONFIRMED, PAID, PREPARING, SHIPPED, IN_TRANSIT, AT_RELAY, OUT_FOR_DELIVERY, DELIVERED, CANCELLED, REFUNDED, PARTIALLY_REFUNDED, FAILED_DELIVERY, RETURNED]
 *       - in: query
 *         name: paymentStatus
 *         schema:
 *           type: string
 *           enum: [PENDING, AUTHORIZED, PAID, FAILED, EXPIRED, CANCELLED, REFUNDED, PARTIALLY_REFUNDED, DISPUTED]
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
 *           enum: [createdAt, total, status]
 *           default: createdAt
 *       - in: query
 *         name: sortOrder
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *     responses:
 *       200:
 *         description: Liste des commandes paginée
 */
router.get(
  '/',
  authenticate,
  validate(orderListQuerySchema),
  getMyOrdersController
);

/**
 * @swagger
 * /api/orders/stats:
 *   get:
 *     summary: Statistiques des commandes (admin)
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *           format: cuid
 *     responses:
 *       200:
 *         description: Statistiques des commandes
 */
router.get(
  '/stats',
  authenticate,
  requirePermission('orders.view'),
  getOrderStatsController
);

/**
 * @swagger
 * /api/orders/admin:
 *   get:
 *     summary: Lister toutes les commandes (admin)
 *     tags: [Orders]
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
 *           enum: [PENDING, CONFIRMED, PAID, PREPARING, SHIPPED, IN_TRANSIT, AT_RELAY, OUT_FOR_DELIVERY, DELIVERED, CANCELLED, REFUNDED, PARTIALLY_REFUNDED, FAILED_DELIVERY, RETURNED]
 *       - in: query
 *         name: paymentStatus
 *         schema:
 *           type: string
 *           enum: [PENDING, AUTHORIZED, PAID, FAILED, EXPIRED, CANCELLED, REFUNDED, PARTIALLY_REFUNDED, DISPUTED]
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
 *           enum: [createdAt, total, status]
 *           default: createdAt
 *       - in: query
 *         name: sortOrder
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *     responses:
 *       200:
 *         description: Liste de toutes les commandes paginée
 */
router.get(
  '/admin',
  authenticate,
  requirePermission('orders.list'),
  validate(orderListQuerySchema),
  getAllOrdersController
);

/**
 * @swagger
 * /api/orders/quote:
 *   get:
 *     summary: Calculer le récapitulatif du panier
 *     description: Retourne les montants calculés selon les prix, taxes et frais de livraison du backend.
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: deliveryType
 *         required: true
 *         schema:
 *           type: string
 *           enum: [HOME_DELIVERY, RELAY_PICKUP]
 *     responses:
 *       200:
 *         description: Récapitulatif du panier
 *       401:
 *         description: Non authentifié
 */
router.get('/quote', authenticate, validate(orderQuoteSchema), getOrderQuoteController);

/**
 * @swagger
 * /api/orders/{id}:
 *   get:
 *     summary: Obtenir une commande par ID
 *     tags: [Orders]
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
 *         description: Détails de la commande
 *       404:
 *         description: Commande non trouvée
 */
router.get(
  '/:id',
  authenticate,
  validate(orderIdParamSchema),
  getOrderByIdController
);

/**
 * @swagger
 * /api/orders/{id}/status:
 *   patch:
 *     summary: Mettre à jour le statut d'une commande (admin/staff)
 *     tags: [Orders]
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
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [PENDING, CONFIRMED, PAID, PREPARING, SHIPPED, IN_TRANSIT, AT_RELAY, OUT_FOR_DELIVERY, DELIVERED, CANCELLED, REFUNDED, PARTIALLY_REFUNDED, FAILED_DELIVERY, RETURNED]
 *               notes:
 *                 type: string
 *                 maxLength: 500
 *     responses:
 *       200:
 *         description: Statut mis à jour
 *       400:
 *         description: Transition de statut invalide
 *       404:
 *         description: Commande non trouvée
 */
router.patch(
  '/:id/status',
  authenticate,
  requirePermission('orders.updateStatus'),
  validate(updateOrderStatusSchema),
  updateOrderStatusController
);

/**
 * @swagger
 * /api/orders/{id}/cancel:
 *   post:
 *     summary: Annuler une commande
 *     tags: [Orders]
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
 *               - cancelReason
 *             properties:
 *               cancelReason:
 *                 type: string
 *                 minLength: 5
 *                 maxLength: 500
 *     responses:
 *       200:
 *         description: Commande annulée
 *       400:
 *         description: Commande non annulable
 *       403:
 *         description: Non autorisé
 *       404:
 *         description: Commande non trouvée
 */
router.post(
  '/:id/cancel',
  authenticate,
  validate(cancelOrderSchema),
  cancelOrderController
);

export { router as orderRoutes };