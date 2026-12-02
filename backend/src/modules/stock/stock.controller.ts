import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../../types/auth';
import { stockService } from './stock.service';
import { AppError } from '../../middlewares/error-handler';

/**
 * Contrôleur pour le module STOCK
 * Gère toutes les routes de l'API stock avec documentation Swagger
 */
export class StockController {
  // ============================================
  // Inventaires
  // ============================================

  /**
   * @swagger
   * /api/v1/stock/inventories:
   *   get:
   *     summary: Liste paginée des inventaires
   *     description: |
   *       Récupère la liste des inventaires avec filtres et pagination.
   *       Accessible aux rôles back-office.
   *     tags: [Stock - Inventaires]
   *     security:
   *       - cookieAuth: []
   *     parameters:
   *       - $ref: '#/components/parameters/PageParam'
   *       - $ref: '#/components/parameters/LimitParam'
   *       - name: search
   *         in: query
   *         schema: { type: string }
   *         description: Recherche par référence, nom ou SKU produit/variante
   *       - name: productId
   *         in: query
   *         schema: { type: string, format: cuid }
   *         description: Filtrer par produit
   *       - name: variantId
   *         in: query
   *         schema: { type: string, format: cuid }
   *         description: Filtrer par variante
   *       - name: status
   *         in: query
   *         schema: { type: string, enum: [OK, LOW, OUT, OVERSTOCK] }
   *         description: Filtrer par statut de stock
   *       - name: location
   *         in: query
   *         schema: { type: string }
   *         description: Filtrer par emplacement
   *       - name: hasLowStock
   *         in: query
   *         schema: { type: boolean }
   *         description: Afficher seulement les stocks faibles
   *       - name: minQuantity
   *         in: query
   *         schema: { type: integer, minimum: 0 }
   *         description: Quantité minimale
   *       - name: maxQuantity
   *         in: query
   *         schema: { type: integer, minimum: 0 }
   *         description: Quantité maximale
   *       - name: sortBy
   *         in: query
   *         schema: { type: string, enum: [productName, quantity, availableQty, minAlertQty, lastCountAt, createdAt, updatedAt], default: productName }
   *         description: Champ de tri
   *       - name: sortOrder
   *         in: query
   *         schema: { type: string, enum: [asc, desc], default: asc }
   *         description: Ordre de tri
   *     responses:
   *       200:
   *         description: Liste des inventaires
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 data:
   *                   type: array
   *                   items:
   *                     $ref: '#/components/schemas/InventoryDto'
   *                 meta:
   *                   $ref: '#/components/schemas/PaginationMeta'
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   */
  async listInventories(req: AuthenticatedRequest, res: Response): Promise<void> {
    const filters = {
      search: req.query.search as string,
      productId: req.query.productId as string,
      variantId: req.query.variantId as string,
      status: req.query.status as any,
      location: req.query.location as string,
      hasLowStock: req.query.hasLowStock === 'true',
      minQuantity: req.query.minQuantity ? parseInt(req.query.minQuantity as string) : undefined,
      maxQuantity: req.query.maxQuantity ? parseInt(req.query.maxQuantity as string) : undefined,
      sortBy: req.query.sortBy as any,
      sortOrder: req.query.sortOrder as any,
    };

    const pagination = {
      page: parseInt(req.query.page as string) || 1,
      limit: parseInt(req.query.limit as string) || 20,
    };

    const result = await stockService.list(filters, pagination);
    res.json(result);
  }

  /**
   * @swagger
   * /api/v1/stock/inventories/summary:
   *   get:
   *     summary: Résumé global du stock
   *     description: Récupère les statistiques globales du stock (totaux, alertes, valeur)
   *     tags: [Stock - Inventaires]
   *     security:
   *       - cookieAuth: []
   *     responses:
   *       200:
   *         description: Résumé du stock
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/StockSummaryDto'
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   */
  async getStockSummary(req: AuthenticatedRequest, res: Response): Promise<void> {
    const summary = await stockService.getSummary();
    res.json(summary);
  }

  /**
   * @swagger
   * /api/v1/stock/inventories/alerts:
   *   get:
   *     summary: Alertes de stock faible
   *     description: Récupère la liste des produits en alerte (stock faible ou rupture)
   *     tags: [Stock - Inventaires]
   *     security:
   *       - cookieAuth: []
   *     responses:
   *       200:
   *         description: Liste des alertes
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 $ref: '#/components/schemas/LowStockAlertDto'
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   */
  async getLowStockAlerts(req: AuthenticatedRequest, res: Response): Promise<void> {
    const alerts = await stockService.getLowStockAlerts();
    res.json(alerts);
  }

  /**
   * @swagger
   * /api/v1/stock/inventories/{id}:
   *   get:
   *     summary: Détail d'un inventaire
   *     description: Récupère les détails complets d'un inventaire par son ID
   *     tags: [Stock - Inventaires]
   *     security:
   *       - cookieAuth: []
   *     parameters:
   *       - $ref: '#/components/parameters/InventoryIdParam'
   *     responses:
   *       200:
   *         description: Détail de l'inventaire
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/InventoryDto'
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404:
   *         description: Inventaire non trouvé
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/ErrorResponse'
   */
  async getInventoryById(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { id } = req.params;
    const inventory = await stockService.findById(id);

    if (!inventory) {
      throw new AppError('Inventaire non trouvé', 404, 'INVENTORY_NOT_FOUND');
    }

    res.json(inventory);
  }

  /**
   * @swagger
   * /api/v1/stock/inventories/product/{productId}:
   *   get:
   *     summary: Inventaire par produit
   *     description: Récupère l'inventaire d'un produit (et optionnellement d'une variante)
   *     tags: [Stock - Inventaires]
   *     security:
   *       - cookieAuth: []
   *     parameters:
   *       - name: productId
   *         in: path
   *         required: true
   *         schema: { type: string, format: cuid }
   *         description: ID du produit
   *       - name: variantId
   *         in: query
   *         schema: { type: string, format: cuid }
   *         description: ID de la variante (optionnel)
   *     responses:
   *       200:
   *         description: Inventaire du produit
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/InventoryDto'
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404:
   *         description: Inventaire non trouvé pour ce produit
   */
  async getInventoryByProduct(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { productId } = req.params;
    const { variantId } = req.query;

    const inventory = await stockService.findByProductId(productId, variantId as string);

    if (!inventory) {
      throw new AppError('Inventaire non trouvé pour ce produit', 404, 'INVENTORY_NOT_FOUND');
    }

    res.json(inventory);
  }

  /**
   * @swagger
   * /api/v1/stock/inventories:
   *   post:
   *     summary: Crée ou met à jour un inventaire
   *     description: |
   *       Crée un nouvel inventaire ou met à jour l'existant (upsert).
   *       Nécessite les droits de gestion de stock.
   *     tags: [Stock - Inventaires]
   *     security:
   *       - cookieAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [productId]
   *             properties:
   *               productId:
   *                 type: string
   *                 format: cuid
   *                 description: ID du produit
   *               variantId:
   *                 type: string
   *                 format: cuid
   *                 description: ID de la variante (optionnel)
   *               quantity:
   *                 type: integer
   *                 minimum: 0
   *                 default: 0
   *                 description: Quantité initiale
   *               minAlertQty:
   *                 type: integer
   *                 minimum: 0
   *                 default: 5
   *                 description: Seuil d'alerte stock faible
   *               maxStockQty:
   *                 type: integer
   *                 minimum: 1
   *                 description: Stock maximum (optionnel)
   *               location:
   *                 type: string
   *                 maxLength: 100
   *                 description: Emplacement de stockage
   *     responses:
   *       201:
   *         description: Inventaire créé
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/InventoryDto'
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   *       409: { $ref: '#/components/responses/Conflict' }
   */
  async createInventory(req: AuthenticatedRequest, res: Response): Promise<void> {
    const actor = {
      id: req.user!.id,
      role: req.user!.role,
      firstName: req.user!.firstName,
      lastName: req.user!.lastName,
    };

    const inventory = await stockService.upsertInventory(req.body, actor);
    res.status(201).json(inventory);
  }

  /**
   * @swagger
   * /api/v1/stock/inventories/{id}:
   *   patch:
   *     summary: Met à jour un inventaire
   *     description: Met à jour les paramètres d'un inventaire (quantités, seuils, emplacement)
   *     tags: [Stock - Inventaires]
   *     security:
   *       - cookieAuth: []
   *     parameters:
   *       - $ref: '#/components/parameters/InventoryIdParam'
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             properties:
   *               quantity:
   *                 type: integer
   *                 minimum: 0
   *                 description: Nouvelle quantité
   *               reservedQty:
   *                 type: integer
   *                 minimum: 0
   *                 description: Quantité réservée
   *               minAlertQty:
   *                 type: integer
   *                 minimum: 0
   *                 description: Nouveau seuil d'alerte
   *               maxStockQty:
   *                 type: integer
   *                 minimum: 1
   *                 nullable: true
   *                 description: Nouveau stock maximum
   *               location:
   *                 type: string
   *                 maxLength: 100
   *                 nullable: true
   *                 description: Nouvel emplacement
   *               lastCountAt:
   *                 type: string
   *                 format: date-time
   *                 nullable: true
   *                 description: Date du dernier comptage
   *     responses:
   *       200:
   *         description: Inventaire mis à jour
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/InventoryDto'
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  async updateInventory(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { id } = req.params;
    const actor = {
      id: req.user!.id,
      role: req.user!.role,
      firstName: req.user!.firstName,
      lastName: req.user!.lastName,
    };

    const inventory = await stockService.updateInventory(id, req.body, actor);
    res.json(inventory);
  }

  // ============================================
  // Mouvements de stock
  // ============================================

  /**
   * @swagger
   * /api/v1/stock/movements:
   *   get:
   *     summary: Historique des mouvements de stock
   *     description: Liste paginée de tous les mouvements avec filtres
   *     tags: [Stock - Mouvements]
   *     security:
   *       - cookieAuth: []
   *     parameters:
   *       - $ref: '#/components/parameters/PageParam'
   *       - $ref: '#/components/parameters/LimitParam'
   *       - name: inventoryId
   *         in: query
   *         schema: { type: string, format: cuid }
   *         description: Filtrer par inventaire
   *       - name: productId
   *         in: query
   *         schema: { type: string, format: cuid }
   *         description: Filtrer par produit
   *       - name: type
   *         in: query
   *         schema: { type: string, enum: [IN, OUT, RESERVE, RELEASE, ADJUSTMENT, TRANSFER_IN, TRANSFER_OUT, RETURN] }
   *         description: Filtrer par type de mouvement
   *       - name: performedById
   *         in: query
   *         schema: { type: string, format: cuid }
   *         description: Filtrer par utilisateur
   *       - name: dateFrom
   *         in: query
   *         schema: { type: string, format: date-time }
   *         description: Date de début
   *       - name: dateTo
   *         in: query
   *         schema: { type: string, format: date-time }
   *         description: Date de fin
   *       - name: reference
   *         in: query
   *         schema: { type: string }
   *         description: Filtrer par référence
   *       - name: sortBy
   *         in: query
   *         schema: { type: string, enum: [createdAt, type, quantity], default: createdAt }
   *         description: Champ de tri
   *       - name: sortOrder
   *         in: query
   *         schema: { type: string, enum: [asc, desc], default: desc }
   *         description: Ordre de tri
   *     responses:
   *       200:
   *         description: Liste des mouvements
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 data:
   *                   type: array
   *                   items:
   *                     $ref: '#/components/schemas/StockMovementDto'
   *                 meta:
   *                   $ref: '#/components/schemas/PaginationMeta'
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   */
  async listMovements(req: AuthenticatedRequest, res: Response): Promise<void> {
    const filters = {
      inventoryId: req.query.inventoryId as string,
      productId: req.query.productId as string,
      type: req.query.type as any,
      performedById: req.query.performedById as string,
      dateFrom: req.query.dateFrom as string,
      dateTo: req.query.dateTo as string,
      reference: req.query.reference as string,
      sortBy: req.query.sortBy as any,
      sortOrder: req.query.sortOrder as any,
    };

    const pagination = {
      page: parseInt(req.query.page as string) || 1,
      limit: parseInt(req.query.limit as string) || 50,
    };

    const result = await stockService.listMovements(filters, pagination);
    res.json(result);
  }

  /**
   * @swagger
   * /api/v1/stock/movements/{id}:
   *   get:
   *     summary: Détail d'un mouvement
   *     description: Récupère les détails complets d'un mouvement de stock
   *     tags: [Stock - Mouvements]
   *     security:
   *       - cookieAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         schema: { type: string, format: cuid }
   *         description: ID du mouvement
   *     responses:
   *       200:
   *         description: Détail du mouvement
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/StockMovementDto'
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404:
   *         description: Mouvement non trouvé
   */
  async getMovementById(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { id } = req.params;
    const movement = await stockService.findMovementById(id);

    if (!movement) {
      throw new AppError('Mouvement non trouvé', 404, 'MOVEMENT_NOT_FOUND');
    }

    res.json(movement);
  }

  /**
   * @swagger
   * /api/v1/stock/movements:
   *   post:
   *     summary: Crée un mouvement de stock
   *     description: |
   *       Crée un mouvement de stock générique (entrée, sortie, réservation, libération, ajustement, transfert, retour).
   *       La quantité est un delta (sauf pour ADJUSTMENT où c'est la nouvelle quantité absolue).
   *     tags: [Stock - Mouvements]
   *     security:
   *       - cookieAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [inventoryId, type, quantity]
   *             properties:
   *               inventoryId:
   *                 type: string
   *                 format: cuid
   *                 description: ID de l'inventaire
   *               type:
   *                 type: string
   *                 enum: [IN, OUT, RESERVE, RELEASE, ADJUSTMENT, TRANSFER_IN, TRANSFER_OUT, RETURN]
   *                 description: Type de mouvement
   *               quantity:
   *                 type: integer
   *                 minimum: 1
   *                 description: Quantité (delta pour la plupart, quantité absolue pour ADJUSTMENT)
   *               reason:
   *                 type: string
   *                 maxLength: 500
   *                 description: Motif du mouvement
   *               reference:
   *                 type: string
   *                 maxLength: 100
   *                 description: Référence externe (commande, bon de livraison, etc.)
   *               performedById:
   *                 type: string
   *                 format: cuid
   *                 description: ID de l'utilisateur ayant effectué le mouvement (optionnel)
   *     responses:
   *       201:
   *         description: Mouvement créé
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/StockMovementDto'
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  async createMovement(req: AuthenticatedRequest, res: Response): Promise<void> {
    const actor = {
      id: req.user!.id,
      role: req.user!.role,
      firstName: req.user!.firstName,
      lastName: req.user!.lastName,
    };

    const movement = await stockService.createMovement(req.body, actor);
    res.status(201).json(movement);
  }

  /**
   * @swagger
   * /api/v1/stock/movements/adjust:
   *   post:
   *     summary: Ajustement de stock
   *     description: |
   *       Définit la quantité absolue du stock (inventaire, correction).
   *       Crée un mouvement de type ADJUSTMENT.
   *     tags: [Stock - Mouvements]
   *     security:
   *       - cookieAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [inventoryId, newQuantity, reason]
   *             properties:
   *               inventoryId:
   *                 type: string
   *                 format: cuid
   *               newQuantity:
   *                 type: integer
   *                 minimum: 0
   *                 description: Nouvelle quantité absolue
   *               reason:
   *                 type: string
   *                 minLength: 5
   *                 maxLength: 500
   *                 description: Motif de l'ajustement (obligatoire)
   *               reference:
   *                 type: string
   *                 maxLength: 100
   *                 description: "Référence (ex: INV-2024-001)"
   *     responses:
   *       201:
   *         description: Ajustement effectué
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/StockMovementDto'
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  async adjustStock(req: AuthenticatedRequest, res: Response): Promise<void> {
    const actor = {
      id: req.user!.id,
      role: req.user!.role,
      firstName: req.user!.firstName,
      lastName: req.user!.lastName,
    };

    const movement = await stockService.adjustStock(req.body, actor);
    res.status(201).json(movement);
  }

  /**
   * @swagger
   * /api/v1/stock/movements/reserve:
   *   post:
   *     summary: Réserve du stock
   *     description: |
   *       Réserve une quantité de stock pour une commande ou un panier.
   *       Le stock réservé n'est plus disponible à la vente.
   *     tags: [Stock - Mouvements]
   *     security:
   *       - cookieAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [inventoryId, quantity]
   *             properties:
   *               inventoryId:
   *                 type: string
   *                 format: cuid
   *               quantity:
   *                 type: integer
   *                 minimum: 1
   *               reference:
   *                 type: string
   *                 maxLength: 100
   *                 description: Référence de la réservation (orderId, cartId)
   *               reason:
   *                 type: string
   *                 maxLength: 500
   *                 description: Motif de la réservation
   *     responses:
   *       201:
   *         description: Stock réservé
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/StockMovementDto'
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  async reserveStock(req: AuthenticatedRequest, res: Response): Promise<void> {
    const actor = {
      id: req.user!.id,
      role: req.user!.role,
      firstName: req.user!.firstName,
      lastName: req.user!.lastName,
    };

    const movement = await stockService.reserveStock(req.body, actor);
    res.status(201).json(movement);
  }

  /**
   * @swagger
   * /api/v1/stock/movements/release:
   *   post:
   *     summary: Libère du stock réservé
   *     description: |
   *       Libère une quantité de stock précédemment réservée.
   *       Le stock redevient disponible à la vente.
   *     tags: [Stock - Mouvements]
   *     security:
   *       - cookieAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [inventoryId, quantity]
   *             properties:
   *               inventoryId:
   *                 type: string
   *                 format: cuid
   *               quantity:
   *                 type: integer
   *                 minimum: 1
   *               reference:
   *                 type: string
   *                 maxLength: 100
   *                 description: Référence de la libération
   *               reason:
   *                 type: string
   *                 maxLength: 500
   *                 description: Motif de la libération
   *     responses:
   *       201:
   *         description: Stock libéré
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/StockMovementDto'
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  async releaseStock(req: AuthenticatedRequest, res: Response): Promise<void> {
    const actor = {
      id: req.user!.id,
      role: req.user!.role,
      firstName: req.user!.firstName,
      lastName: req.user!.lastName,
    };

    const movement = await stockService.releaseStock(req.body, actor);
    res.status(201).json(movement);
  }

  /**
   * @swagger
   * /api/v1/stock/movements/transfer:
   *   post:
   *     summary: Transfert de stock entre inventaires
   *     description: |
   *       Transfère une quantité d'un inventaire source vers un inventaire destination.
   *       Crée deux mouvements : TRANSFER_OUT (source) et TRANSFER_IN (destination).
   *     tags: [Stock - Mouvements]
   *     security:
   *       - cookieAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [fromInventoryId, toInventoryId, quantity]
   *             properties:
   *               fromInventoryId:
   *                 type: string
   *                 format: cuid
   *                 description: Inventaire source
   *               toInventoryId:
   *                 type: string
   *                 format: cuid
   *                 description: Inventaire destination
   *               quantity:
   *                 type: integer
   *                 minimum: 1
   *               reason:
   *                 type: string
   *                 maxLength: 500
   *                 description: Motif du transfert
   *               reference:
   *                 type: string
   *                 maxLength: 100
   *                 description: Référence du transfert
   *     responses:
   *       201:
   *         description: Transfert effectué
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 outMovement:
   *                   $ref: '#/components/schemas/StockMovementDto'
   *                 inMovement:
   *                   $ref: '#/components/schemas/StockMovementDto'
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  async transferStock(req: AuthenticatedRequest, res: Response): Promise<void> {
    const actor = {
      id: req.user!.id,
      role: req.user!.role,
      firstName: req.user!.firstName,
      lastName: req.user!.lastName,
    };

    const result = await stockService.transferStock(req.body, actor);
    res.status(201).json(result);
  }

  /**
   * @swagger
   * /api/v1/stock/movements/physical-count:
   *   post:
   *     summary: Comptage physique (inventaire)
   *     description: |
   *       Enregistre un comptage physique et ajuste le stock automatiquement.
   *       Crée un mouvement ADJUSTMENT avec l'écart.
   *     tags: [Stock - Mouvements]
   *     security:
   *       - cookieAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [inventoryId, countedQuantity]
   *             properties:
   *               inventoryId:
   *                 type: string
   *                 format: cuid
   *               countedQuantity:
   *                 type: integer
   *                 minimum: 0
   *                 description: Quantité réellement comptée
   *               reason:
   *                 type: string
   *                 maxLength: 500
   *                 description: "Motif (ex: Inventaire mensuel)"
   *               reference:
   *                 type: string
   *                 maxLength: 100
   *                 description: Référence de l'inventaire
   *     responses:
   *       201:
   *         description: Comptage enregistré
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/StockMovementDto'
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  async physicalCount(req: AuthenticatedRequest, res: Response): Promise<void> {
    const actor = {
      id: req.user!.id,
      role: req.user!.role,
      firstName: req.user!.firstName,
      lastName: req.user!.lastName,
    };

    const movement = await stockService.physicalCount(req.body, actor);
    res.status(201).json(movement);
  }

  /**
   * @swagger
   * /api/v1/stock/movements/bulk:
   *   post:
   *     summary: Mouvements de stock en lot
   *     description: |
   *       Effectue plusieurs mouvements de stock en une seule requête (transaction).
   *       Maximum 100 mouvements par requête.
   *     tags: [Stock - Mouvements]
   *     security:
   *       - cookieAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [movements]
   *             properties:
   *               movements:
   *                 type: array
   *                 minItems: 1
   *                 maxItems: 100
   *                 items:
   *                   type: object
   *                   required: [inventoryId, type, quantity]
   *                   properties:
   *                     inventoryId:
   *                       type: string
   *                       format: cuid
   *                     type:
   *                       type: string
   *                       enum: [IN, OUT, RESERVE, RELEASE, ADJUSTMENT, TRANSFER_IN, TRANSFER_OUT, RETURN]
   *                     quantity:
   *                       type: integer
   *                       minimum: 1
   *                     reason:
   *                       type: string
   *                       maxLength: 500
   *                     reference:
   *                       type: string
   *                       maxLength: 100
   *     responses:
   *       201:
   *         description: Mouvements créés
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 $ref: '#/components/schemas/StockMovementDto'
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   */
  async bulkMovements(req: AuthenticatedRequest, res: Response): Promise<void> {
    const actor = {
      id: req.user!.id,
      role: req.user!.role,
      firstName: req.user!.firstName,
      lastName: req.user!.lastName,
    };

    const movements = await stockService.bulkMovements(req.body, actor);
    res.status(201).json(movements);
  }

  // ============================================
  // Inventaires physiques
  // ============================================

  /**
   * @swagger
   * /api/v1/stock/physical-inventories:
   *   get:
   *     summary: Liste des inventaires physiques
   *     description: Liste paginée des sessions d'inventaire physique
   *     tags: [Stock - Inventaires Physiques]
   *     security:
   *       - cookieAuth: []
   *     parameters:
   *       - $ref: '#/components/parameters/PageParam'
   *       - $ref: '#/components/parameters/LimitParam'
   *     responses:
   *       200:
   *         description: Liste des inventaires physiques
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 data:
   *                   type: array
   *                   items:
   *                     $ref: '#/components/schemas/PhysicalInventoryDto'
   *                 meta:
   *                   $ref: '#/components/schemas/PaginationMeta'
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   */
  async listPhysicalInventories(req: AuthenticatedRequest, res: Response): Promise<void> {
    const pagination = {
      page: parseInt(req.query.page as string) || 1,
      limit: parseInt(req.query.limit as string) || 20,
    };

    const result = await stockService.listPhysicalInventories(pagination);
    res.json(result);
  }

  /**
   * @swagger
   * /api/v1/stock/physical-inventories:
   *   post:
   *     summary: Crée un inventaire physique
   *     description: |
   *       Démarre une nouvelle session d'inventaire physique.
   *       Si productIds non fourni, inclut tous les produits actifs.
   *     tags: [Stock - Inventaires Physiques]
   *     security:
   *       - cookieAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             properties:
   *               reference:
   *                 type: string
   *                 maxLength: 50
   *                 description: Référence personnalisée (auto-générée si omise)
   *               productIds:
   *                 type: array
   *                 items: { type: string, format: cuid }
   *                 description: IDs des produits à inventorier (tous si omis)
   *               location:
   *                 type: string
   *                 maxLength: 100
   *                 description: Emplacement de l'inventaire
   *     responses:
   *       201:
   *         description: Inventaire physique créé
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/PhysicalInventoryDto'
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   */
  async createPhysicalInventory(req: AuthenticatedRequest, res: Response): Promise<void> {
    const actor = {
      id: req.user!.id,
      role: req.user!.role,
      firstName: req.user!.firstName,
      lastName: req.user!.lastName,
    };

    const inventory = await stockService.createPhysicalInventory(req.body, actor);
    res.status(201).json(inventory);
  }

  /**
   * @swagger
   * /api/v1/stock/physical-inventories/{id}:
   *   get:
   *     summary: Détail d'un inventaire physique
   *     description: Récupère les détails complets avec tous les items
   *     tags: [Stock - Inventaires Physiques]
   *     security:
   *       - cookieAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         schema: { type: string, format: cuid }
   *         description: ID de l'inventaire physique
   *     responses:
   *       200:
   *         description: Détail de l'inventaire physique
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/PhysicalInventoryDto'
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  async getPhysicalInventoryById(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { id } = req.params;
    const inventory = await stockService.findPhysicalInventoryById(id);

    if (!inventory) {
      throw new AppError('Inventaire physique non trouvé', 404, 'PHYSICAL_INVENTORY_NOT_FOUND');
    }

    res.json(inventory);
  }

  /**
   * @swagger
   * /api/v1/stock/physical-inventories/{id}/count:
   *   post:
   *     summary: Comptage d'un item d'inventaire physique
   *     description: |
   *       Enregistre la quantité comptée pour un item.
   *       Calcule automatiquement l'écart (discrepancy).
   *     tags: [Stock - Inventaires Physiques]
   *     security:
   *       - cookieAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         schema: { type: string, format: cuid }
   *         description: ID de l'inventaire physique
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [itemId, countedQuantity]
   *             properties:
   *               itemId:
   *                 type: string
   *                 format: cuid
   *                 description: ID de l'item d'inventaire
   *               countedQuantity:
   *                 type: integer
   *                 minimum: 0
   *                 description: Quantité comptée
   *               notes:
   *                 type: string
   *                 maxLength: 500
   *                 description: Notes sur le comptage
   *     responses:
   *       200:
   *         description: Item mis à jour
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/PhysicalInventoryItemDto'
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  async countPhysicalInventoryItem(req: AuthenticatedRequest, res: Response): Promise<void> {
    const actor = {
      id: req.user!.id,
      role: req.user!.role,
      firstName: req.user!.firstName,
      lastName: req.user!.lastName,
    };

    const item = await stockService.countPhysicalInventoryItem(req.body, actor);
    res.json(item);
  }

  /**
   * @swagger
   * /api/v1/stock/physical-inventories/{id}/complete:
   *   post:
   *     summary: Valide et termine un inventaire physique
   *     description: |
   *       Applique les écarts aux inventaires réels et termine la session.
   *       Crée des mouvements ADJUSTMENT pour chaque écart.
   *     tags: [Stock - Inventaires Physiques]
   *     security:
   *       - cookieAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         schema: { type: string, format: cuid }
   *         description: ID de l'inventaire physique
   *     responses:
   *       200:
   *         description: Inventaire terminé
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/PhysicalInventoryDto'
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  async completePhysicalInventory(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { id } = req.params;
    const actor = {
      id: req.user!.id,
      role: req.user!.role,
      firstName: req.user!.firstName,
      lastName: req.user!.lastName,
    };

    const inventory = await stockService.completePhysicalInventory(id, actor);
    res.json(inventory);
  }

  /**
   * @swagger
   * /api/v1/stock/physical-inventories/{id}/cancel:
   *   post:
   *     summary: Annule un inventaire physique
   *     description: Annule une session d'inventaire en cours (sans appliquer les écarts)
   *     tags: [Stock - Inventaires Physiques]
   *     security:
   *       - cookieAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         schema: { type: string, format: cuid }
   *         description: ID de l'inventaire physique
   *     responses:
   *       200:
   *         description: Inventaire annulé
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/PhysicalInventoryDto'
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   *       404: { $ref: '#/components/responses/NotFound' }
   */
  async cancelPhysicalInventory(req: AuthenticatedRequest, res: Response): Promise<void> {
    const { id } = req.params;
    const actor = {
      id: req.user!.id,
      role: req.user!.role,
      firstName: req.user!.firstName,
      lastName: req.user!.lastName,
    };

    const inventory = await stockService.cancelPhysicalInventory(id, actor);
    res.json(inventory);
  }

  // ============================================
  // Export / Import
  // ============================================

  /**
   * @swagger
   * /api/v1/stock/export:
   *   get:
   *     summary: Exporte le stock (CSV/Excel)
   *     description: Exporte la liste des inventaires avec filtres optionnels
   *     tags: [Stock - Import/Export]
   *     security:
   *       - cookieAuth: []
   *     parameters:
   *       - name: format
   *         in: query
   *         schema: { type: string, enum: [csv, xlsx], default: csv }
   *         description: Format d'export
   *       - name: search
   *         in: query
   *         schema: { type: string }
   *         description: Recherche
   *       - name: productId
   *         in: query
   *         schema: { type: string, format: cuid }
   *       - name: variantId
   *         in: query
   *         schema: { type: string, format: cuid }
   *       - name: status
   *         in: query
   *         schema: { type: string, enum: [OK, LOW, OUT, OVERSTOCK] }
   *       - name: location
   *         in: query
   *         schema: { type: string }
   *       - name: hasLowStock
   *         in: query
   *         schema: { type: boolean }
   *       - name: minQuantity
   *         in: query
   *         schema: { type: integer, minimum: 0 }
   *       - name: maxQuantity
   *         in: query
   *         schema: { type: integer, minimum: 0 }
   *       - name: sortBy
   *         in: query
   *         schema: { type: string, enum: [productName, quantity, availableQty, minAlertQty, lastCountAt, createdAt, updatedAt], default: productName }
   *       - name: sortOrder
   *         in: query
   *         schema: { type: string, enum: [asc, desc], default: asc }
   *     responses:
   *       200:
   *         description: Fichier exporté
   *         content:
   *           text/csv:
   *             schema: { type: string }
   *           application/vnd.openxmlformats-officedocument.spreadsheetml.sheet:
   *             schema: { type: string, format: binary }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   */
  async exportStock(req: AuthenticatedRequest, res: Response): Promise<void> {
    const format = (req.query.format as 'csv' | 'xlsx') || 'csv';

    const filters = {
      search: req.query.search as string,
      productId: req.query.productId as string,
      variantId: req.query.variantId as string,
      status: req.query.status as any,
      location: req.query.location as string,
      hasLowStock: req.query.hasLowStock === 'true',
      minQuantity: req.query.minQuantity ? parseInt(req.query.minQuantity as string) : undefined,
      maxQuantity: req.query.maxQuantity ? parseInt(req.query.maxQuantity as string) : undefined,
      sortBy: req.query.sortBy as any,
      sortOrder: req.query.sortOrder as any,
    };

    // Récupérer toutes les données (sans pagination)
    const result = await stockService.list(filters, { page: 1, limit: 10000 });

    if (format === 'csv') {
      const csv = this.inventoriesToCsv(result.data);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="stock-export-${new Date().toISOString().split('T')[0]}.csv"`);
      res.send('﻿' + csv); // BOM UTF-8
    } else {
      // Pour xlsx, on renvoie JSON pour l'instant (nécessite une lib comme exceljs)
      res.setHeader('Content-Type', 'application/json');
      res.json({ message: 'Format XLSX non encore implémenté', data: result.data });
    }
  }

  /**
   * @swagger
   * /api/v1/stock/import:
   *   post:
   *     summary: Importe du stock (CSV/JSON)
   *     description: |
   *       Importe des quantités de stock par référence produit/SKU variante.
   *       Met à jour les inventaires existants ou en crée de nouveaux.
   *     tags: [Stock - Import/Export]
   *     security:
   *       - cookieAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [items]
   *             properties:
   *               items:
   *                 type: array
   *                 minItems: 1
   *                 maxItems: 500
   *                 items:
   *                   type: object
   *                   required: [productReference, quantity]
   *                   properties:
   *                     productReference:
   *                       type: string
   *                       minLength: 1
   *                       maxLength: 50
   *                       description: Référence du produit
   *                     variantSku:
   *                       type: string
   *                       maxLength: 100
   *                       description: SKU de la variante (optionnel)
   *                     quantity:
   *                       type: integer
   *                       minimum: 0
   *                       description: Quantité à définir
   *                     minAlertQty:
   *                       type: integer
   *                       minimum: 0
   *                       description: Seuil d'alerte (optionnel)
   *                     location:
   *                       type: string
   *                       maxLength: 100
   *                       description: Emplacement (optionnel)
   *               updateExisting:
   *                 type: boolean
   *                 default: true
   *                 description: Mettre à jour les inventaires existants
   *     responses:
   *       201:
   *         description: Import effectué
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 created:
   *                   type: integer
   *                   description: Nouveaux inventaires créés
   *                 updated:
   *                   type: integer
   *                   description: Inventaires mis à jour
   *                 errors:
   *                   type: array
   *                   items:
   *                     type: object
   *                     properties:
   *                       item: { type: object }
   *                       error: { type: string }
   *       400: { $ref: '#/components/responses/BadRequest' }
   *       401: { $ref: '#/components/responses/Unauthorized' }
   *       403: { $ref: '#/components/responses/Forbidden' }
   */
  async importStock(req: AuthenticatedRequest, res: Response): Promise<void> {
    const actor = {
      id: req.user!.id,
      role: req.user!.role,
      firstName: req.user!.firstName,
      lastName: req.user!.lastName,
    };

    const { items, updateExisting = true } = req.body;

    const results = {
      created: 0,
      updated: 0,
      errors: [] as Array<{ item: any; error: string }>,
    };

    for (const item of items) {
      try {
        // Trouver le produit par référence
        const product = await this.findProductByReference(item.productReference);
        if (!product) {
          results.errors.push({ item, error: `Produit non trouvé: ${item.productReference}` });
          continue;
        }

        // Trouver la variante si SKU fourni
        let variantId: string | null = null;
        if (item.variantSku) {
          const variant = await this.findVariantBySku(item.variantSku);
          if (!variant || variant.productId !== product.id) {
            results.errors.push({ item, error: `Variante non trouvée: ${item.variantSku}` });
            continue;
          }
          variantId = variant.id;
        }

        // Upsert inventaire
        await stockService.upsertInventory({
          productId: product.id,
          variantId: variantId ?? undefined,
          quantity: item.quantity,
          minAlertQty: item.minAlertQty ?? 5,
          location: item.location,
        }, actor);

        // Vérifier si c'était une création ou mise à jour
        const existing = await this.findInventory(product.id, variantId);
        if (existing && updateExisting) {
          results.updated++;
        } else {
          results.created++;
        }
      } catch (error) {
        results.errors.push({ item, error: error instanceof Error ? error.message : 'Erreur inconnue' });
      }
    }

    res.status(201).json(results);
  }

  // Helpers privés pour import
  private async findProductByReference(reference: string): Promise<any> {
    const { PrismaClient } = await import('@prisma/client');
    const prisma = new PrismaClient();
    return prisma.product.findUnique({ where: { reference } });
  }

  private async findVariantBySku(sku: string): Promise<any> {
    const { PrismaClient } = await import('@prisma/client');
    const prisma = new PrismaClient();
    return prisma.productVariant.findUnique({ where: { sku: sku.toUpperCase() } });
  }

  private async findInventory(productId: string, variantId: string | null): Promise<any> {
    const { PrismaClient } = await import('@prisma/client');
    const prisma = new PrismaClient();
    return prisma.inventory.findFirst({
      where: { productId, variantId: variantId || null },
    });
  }

  private inventoriesToCsv(inventories: any[]): string {
    const headers = [
      'ID', 'Référence Produit', 'Nom Produit', 'SKU Produit',
      'ID Variante', 'Nom Variante', 'SKU Variante',
      'Quantité', 'Réservé', 'Disponible',
      'Seuil Alerte', 'Stock Max', 'Emplacement',
      'Dernier Comptage', 'Statut', 'Créé le', 'Modifié le',
    ];

    const rows = inventories.map(inv => [
      inv.id,
      inv.productReference || '',
      inv.productName || '',
      inv.productSku || '',
      inv.variantId || '',
      inv.variantName || '',
      inv.variantSku || '',
      inv.quantity,
      inv.reservedQty,
      inv.availableQty,
      inv.minAlertQty,
      inv.maxStockQty || '',
      inv.location || '',
      inv.lastCountAt ? new Date(inv.lastCountAt).toISOString() : '',
      inv.status,
      new Date(inv.createdAt).toISOString(),
      new Date(inv.updatedAt).toISOString(),
    ]);

    return [headers.join(';'), ...rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';'))].join('\n');
  }
}

export const stockController = new StockController();