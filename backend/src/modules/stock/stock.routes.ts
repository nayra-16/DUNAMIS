import { Router } from 'express';
import { stockController } from './stock.controller';
import { authenticate } from '../../middlewares/auth';
import { requirePermission } from '../../middlewares/rbac';
import {
  stockFiltersSchema,
  inventoryIdParamSchema,
  createInventorySchema,
  updateInventorySchema,
  movementFiltersSchema,
  movementIdParamSchema,
  createStockMovementSchema,
  adjustStockSchema,
  reserveStockSchema,
  releaseStockSchema,
  transferStockSchema,
  physicalCountSchema,
  bulkStockMovementSchema,
  paginationSchema,
  createPhysicalInventorySchema,
  countPhysicalInventorySchema,
  physicalInventoryIdParamSchema,
  exportStockSchema,
  importStockSchema,
} from './stock.validators';
import { validate } from '../../middlewares/validation';

const router = Router();

// Middleware d'authentification pour toutes les routes
router.use(authenticate);

// ============================================
// Inventaires
// ============================================

/**
 * @swagger
 * /api/v1/stock/inventories:
 *   get:
 *     summary: Liste paginée des inventaires
 *     tags: [Stock - Inventaires]
 *     security:
 *       - cookieAuth: []
 */
router.get(
  '/inventories',
  requirePermission('stock.list'),
  validate(stockFiltersSchema),
  stockController.listInventories
);

/**
 * @swagger
 * /api/v1/stock/inventories/summary:
 *   get:
 *     summary: Résumé global du stock
 *     tags: [Stock - Inventaires]
 *     security:
 *       - cookieAuth: []
 */
router.get(
  '/inventories/summary',
  requirePermission('stock.view'),
  stockController.getStockSummary
);

/**
 * @swagger
 * /api/v1/stock/inventories/alerts:
 *   get:
 *     summary: Alertes de stock faible
 *     tags: [Stock - Inventaires]
 *     security:
 *       - cookieAuth: []
 */
router.get(
  '/inventories/alerts',
  requirePermission('stock.alerts.view'),
  stockController.getLowStockAlerts
);

/**
 * @swagger
 * /api/v1/stock/inventories/{id}:
 *   get:
 *     summary: Détail d'un inventaire
 *     tags: [Stock - Inventaires]
 *     security:
 *       - cookieAuth: []
 */
router.get(
  '/inventories/:id',
  requirePermission('stock.view'),
  validate(inventoryIdParamSchema),
  stockController.getInventoryById
);

/**
 * @swagger
 * /api/v1/stock/inventories/product/{productId}:
 *   get:
 *     summary: Inventaire par produit
 *     tags: [Stock - Inventaires]
 *     security:
 *       - cookieAuth: []
 */
router.get(
  '/inventories/product/:productId',
  requirePermission('stock.view'),
  stockController.getInventoryByProduct
);

/**
 * @swagger
 * /api/v1/stock/inventories:
 *   post:
 *     summary: Crée ou met à jour un inventaire
 *     tags: [Stock - Inventaires]
 *     security:
 *       - cookieAuth: []
 */
router.post(
  '/inventories',
  requirePermission('stock.create'),
  validate(createInventorySchema),
  stockController.createInventory
);

/**
 * @swagger
 * /api/v1/stock/inventories/{id}:
 *   patch:
 *     summary: Met à jour un inventaire
 *     tags: [Stock - Inventaires]
 *     security:
 *       - cookieAuth: []
 */
router.patch(
  '/inventories/:id',
  requirePermission('stock.update'),
  validate(updateInventorySchema),
  stockController.updateInventory
);

// ============================================
// Mouvements de stock
// ============================================

/**
 * @swagger
 * /api/v1/stock/movements:
 *   get:
 *     summary: Historique des mouvements de stock
 *     tags: [Stock - Mouvements]
 *     security:
 *       - cookieAuth: []
 */
router.get(
  '/movements',
  requirePermission('stock.movements.list'),
  validate(movementFiltersSchema),
  stockController.listMovements
);

/**
 * @swagger
 * /api/v1/stock/movements/{id}:
 *   get:
 *     summary: Détail d'un mouvement
 *     tags: [Stock - Mouvements]
 *     security:
 *       - cookieAuth: []
 */
router.get(
  '/movements/:id',
  requirePermission('stock.movements.view'),
  validate(movementIdParamSchema),
  stockController.getMovementById
);

/**
 * @swagger
 * /api/v1/stock/movements:
 *   post:
 *     summary: Crée un mouvement de stock
 *     tags: [Stock - Mouvements]
 *     security:
 *       - cookieAuth: []
 */
router.post(
  '/movements',
  requirePermission('stock.movements.create'),
  validate(createStockMovementSchema),
  stockController.createMovement
);

/**
 * @swagger
 * /api/v1/stock/movements/adjust:
 *   post:
 *     summary: Ajustement de stock
 *     tags: [Stock - Mouvements]
 *     security:
 *       - cookieAuth: []
 */
router.post(
  '/movements/adjust',
  requirePermission('stock.adjustments.create'),
  validate(adjustStockSchema),
  stockController.adjustStock
);

/**
 * @swagger
 * /api/v1/stock/movements/reserve:
 *   post:
 *     summary: Réserve du stock
 *     tags: [Stock - Mouvements]
 *     security:
 *       - cookieAuth: []
 */
router.post(
  '/movements/reserve',
  requirePermission('stock.reservations.create'),
  validate(reserveStockSchema),
  stockController.reserveStock
);

/**
 * @swagger
 * /api/v1/stock/movements/release:
 *   post:
 *     summary: Libère du stock réservé
 *     tags: [Stock - Mouvements]
 *     security:
 *       - cookieAuth: []
 */
router.post(
  '/movements/release',
  requirePermission('stock.reservations.release'),
  validate(releaseStockSchema),
  stockController.releaseStock
);

/**
 * @swagger
 * /api/v1/stock/movements/transfer:
 *   post:
 *     summary: Transfert de stock entre inventaires
 *     tags: [Stock - Mouvements]
 *     security:
 *       - cookieAuth: []
 */
router.post(
  '/movements/transfer',
  requirePermission('stock.transfers.create'),
  validate(transferStockSchema),
  stockController.transferStock
);

/**
 * @swagger
 * /api/v1/stock/movements/physical-count:
 *   post:
 *     summary: Comptage physique (inventaire)
 *     tags: [Stock - Mouvements]
 *     security:
 *       - cookieAuth: []
 */
router.post(
  '/movements/physical-count',
  requirePermission('stock.movements.create'),
  validate(physicalCountSchema),
  stockController.physicalCount
);

/**
 * @swagger
 * /api/v1/stock/movements/bulk:
 *   post:
 *     summary: Mouvements de stock en lot
 *     tags: [Stock - Mouvements]
 *     security:
 *       - cookieAuth: []
 */
router.post(
  '/movements/bulk',
  requirePermission('stock.movements.create'),
  validate(bulkStockMovementSchema),
  stockController.bulkMovements
);

// ============================================
// Inventaires physiques
// ============================================

/**
 * @swagger
 * /api/v1/stock/physical-inventories:
 *   get:
 *     summary: Liste des inventaires physiques
 *     tags: [Stock - Inventaires Physiques]
 *     security:
 *       - cookieAuth: []
 */
router.get(
  '/physical-inventories',
  requirePermission('stock.physical-inventories.list'),
  validate(paginationSchema),
  stockController.listPhysicalInventories
);

/**
 * @swagger
 * /api/v1/stock/physical-inventories:
 *   post:
 *     summary: Crée un inventaire physique
 *     tags: [Stock - Inventaires Physiques]
 *     security:
 *       - cookieAuth: []
 */
router.post(
  '/physical-inventories',
  requirePermission('stock.physical-inventories.create'),
  validate(createPhysicalInventorySchema),
  stockController.createPhysicalInventory
);

/**
 * @swagger
 * /api/v1/stock/physical-inventories/{id}:
 *   get:
 *     summary: Détail d'un inventaire physique
 *     tags: [Stock - Inventaires Physiques]
 *     security:
 *       - cookieAuth: []
 */
router.get(
  '/physical-inventories/:id',
  requirePermission('stock.physical-inventories.view'),
  validate(physicalInventoryIdParamSchema),
  stockController.getPhysicalInventoryById
);

/**
 * @swagger
 * /api/v1/stock/physical-inventories/{id}/count:
 *   post:
 *     summary: Comptage d'un item d'inventaire physique
 *     tags: [Stock - Inventaires Physiques]
 *     security:
 *       - cookieAuth: []
 */
router.post(
  '/physical-inventories/:id/count',
  requirePermission('stock.physical-inventories.count'),
  validate(countPhysicalInventorySchema),
  stockController.countPhysicalInventoryItem
);

/**
 * @swagger
 * /api/v1/stock/physical-inventories/{id}/complete:
 *   post:
 *     summary: Valide et termine un inventaire physique
 *     tags: [Stock - Inventaires Physiques]
 *     security:
 *       - cookieAuth: []
 */
router.post(
  '/physical-inventories/:id/complete',
  requirePermission('stock.physical-inventories.complete'),
  validate(physicalInventoryIdParamSchema),
  stockController.completePhysicalInventory
);

/**
 * @swagger
 * /api/v1/stock/physical-inventories/{id}/cancel:
 *   post:
 *     summary: Annule un inventaire physique
 *     tags: [Stock - Inventaires Physiques]
 *     security:
 *       - cookieAuth: []
 */
router.post(
  '/physical-inventories/:id/cancel',
  requirePermission('stock.physical-inventories.cancel'),
  validate(physicalInventoryIdParamSchema),
  stockController.cancelPhysicalInventory
);

// ============================================
// Export / Import
// ============================================

/**
 * @swagger
 * /api/v1/stock/export:
 *   get:
 *     summary: Exporte le stock (CSV/Excel)
 *     tags: [Stock - Import/Export]
 *     security:
 *       - cookieAuth: []
 */
router.get(
  '/export',
  requirePermission('stock.export'),
  validate(exportStockSchema),
  stockController.exportStock
);

/**
 * @swagger
 * /api/v1/stock/import:
 *   post:
 *     summary: Importe du stock
 *     tags: [Stock - Import/Export]
 *     security:
 *       - cookieAuth: []
 */
router.post(
  '/import',
  requirePermission('stock.import'),
  validate(importStockSchema),
  stockController.importStock
);

export default router;