import { PrismaClient, Prisma, Inventory, StockMovement, MovementType, Product, ProductVariant, User, PhysicalInventory, PhysicalInventoryItem } from '@prisma/client';
import { AppError } from '../../middlewares/error-handler';
import { generateReference } from '../../utils/helpers';
import {
  InventoryDto,
  StockMovementDto,
  StockSummaryDto,
  LowStockAlertDto,
  PhysicalInventoryDto,
  PhysicalInventoryItemDto,
  StockFilters,
  MovementFilters,
  PaginationParams,
  PaginatedResult,
  CreateInventoryInput,
  UpdateInventoryInput,
  StockMovementInput,
  AdjustStockInput,
  ReserveStockInput,
  ReleaseStockInput,
  TransferStockInput,
  PhysicalCountInput,
  BulkStockMovementInput,
  CreatePhysicalInventoryInput,
  CountPhysicalInventoryInput,
} from './stock.types';
import { stockEventEmitter, StockEventType } from './stock.events';
import { applyStockMovement } from './stock-inventory';

const prisma = new PrismaClient();

/**
 * Service de gestion du stock
 * Centralise toutes les opérations de stock pour garantir la cohérence
 */
export class StockService {
  // ============================================
  // Helpers privés
  // ============================================

  /**
   * Convertit un Inventory Prisma en InventoryDto
   */
  private toInventoryDto(inventory: Inventory & {
    product?: Product & { variants?: ProductVariant[] };
    variant?: ProductVariant | null;
    _count?: { movements: number };
  }): InventoryDto {
    const variant = inventory.variant || (inventory.product?.variants?.find(v => v.id === inventory.variantId) || null);
    const availableQty = inventory.quantity - inventory.reservedQty;
    const isLowStock = inventory.quantity > 0 && inventory.quantity <= inventory.minAlertQty;
    const isOutOfStock = inventory.quantity === 0;

    let status: 'OK' | 'LOW' | 'OUT' | 'OVERSTOCK' = 'OK';
    if (isOutOfStock) status = 'OUT';
    else if (isLowStock) status = 'LOW';
    else if (inventory.maxStockQty && inventory.quantity > inventory.maxStockQty) status = 'OVERSTOCK';

    return {
      id: inventory.id,
      productId: inventory.productId,
      productReference: inventory.product?.reference ?? undefined,
      productName: inventory.product?.name ?? undefined,
      productSku: variant?.sku ?? inventory.product?.sku ?? undefined,
      variantId: inventory.variantId ?? undefined,
      variantName: variant?.name ?? undefined,
      variantSku: variant?.sku ?? undefined,
      quantity: inventory.quantity,
      reservedQty: inventory.reservedQty,
      availableQty,
      minAlertQty: inventory.minAlertQty,
      maxStockQty: inventory.maxStockQty,
      location: inventory.location ?? null,
      lastCountAt: inventory.lastCountAt,
      isLowStock,
      isOutOfStock,
      status,
      createdAt: inventory.createdAt,
      updatedAt: inventory.updatedAt,
    };
  }

  /**
   * Convertit un StockMovement Prisma en StockMovementDto
   */
  private toMovementDto(movement: StockMovement & {
    inventory?: Inventory & { product?: Product; variant?: ProductVariant | null };
    performedBy?: User | null;
  }): StockMovementDto {
    return {
      id: movement.id,
      inventoryId: movement.inventoryId,
      type: movement.type as any,
      typeLabel: MOVEMENT_TYPE_LABELS[movement.type as any] || movement.type,
      quantity: movement.quantity,
      reason: movement.reason,
      reference: movement.reference,
      performedById: movement.performedById,
      performedByName: movement.performedBy ? `${movement.performedBy.firstName} ${movement.performedBy.lastName}` : null,
      performedByRole: movement.performedBy?.role || null,
      createdAt: movement.createdAt,
    };
  }

  /**
   * Vérifie et déclenche les alertes de stock faible
   */
  private async checkAndTriggerAlerts(inventory: Inventory, actor: { id: string; role: string }): Promise<void> {
    if (inventory.quantity === 0) {
      await stockEventEmitter.lowStockAlert({
        entityId: inventory.id,
        actorId: actor.id,
        actorRole: actor.role as any,
        productId: inventory.productId,
        productReference: '',
        productName: '',
        quantity: 0,
        availableQty: 0,
        minAlertQty: inventory.minAlertQty,
        alertLevel: 'CRITICAL',
        alertMessage: `Rupture de stock pour le produit (ID: ${inventory.productId})`,
      });
    } else if (inventory.quantity <= inventory.minAlertQty) {
      await stockEventEmitter.lowStockAlert({
        entityId: inventory.id,
        actorId: actor.id,
        actorRole: actor.role as any,
        productId: inventory.productId,
        productReference: '',
        productName: '',
        quantity: inventory.quantity,
        availableQty: inventory.quantity - inventory.reservedQty,
        minAlertQty: inventory.minAlertQty,
        alertLevel: 'WARNING',
        alertMessage: `Stock faible pour le produit (ID: ${inventory.productId}): ${inventory.quantity} restants (seuil: ${inventory.minAlertQty})`,
      });
    }
  }

  // ============================================
  // Lecture - Inventaires
  // ============================================

  /**
   * Liste paginée des inventaires avec filtres
   */
  async list(filters: StockFilters, pagination: PaginationParams): Promise<PaginatedResult<InventoryDto>> {
    const { page, limit } = pagination;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (filters.search) {
      where.OR = [
        { product: { reference: { contains: filters.search, mode: 'insensitive' } } },
        { product: { name: { contains: filters.search, mode: 'insensitive' } } },
        { product: { sku: { contains: filters.search, mode: 'insensitive' } } },
        { variant: { sku: { contains: filters.search, mode: 'insensitive' } } },
        { variant: { name: { contains: filters.search, mode: 'insensitive' } } },
      ];
    }

    if (filters.productId) where.productId = filters.productId;
    if (filters.variantId) where.variantId = filters.variantId;
    if (filters.location) where.location = { contains: filters.location, mode: 'insensitive' };

    if (filters.minQuantity !== undefined || filters.maxQuantity !== undefined) {
      where.quantity = {};
      if (filters.minQuantity !== undefined) where.quantity.gte = filters.minQuantity;
      if (filters.maxQuantity !== undefined) where.quantity.lte = filters.maxQuantity;
    }

    const orderBy: any = {};
    if (filters.sortBy) {
      switch (filters.sortBy) {
        case 'productName':
          orderBy.product = { name: filters.sortOrder || 'asc' };
          break;
        case 'availableQty':
          // Tri calculé en mémoire après récupération
          orderBy.quantity = filters.sortOrder || 'asc';
          break;
        default:
          orderBy[filters.sortBy] = filters.sortOrder || 'asc';
      }
    }

    // Fetch all inventories first (without status/hasLowStock filters)
    // We'll filter in memory for complex field-to-field comparisons
    const allInventories = await prisma.inventory.findMany({
      where,
      orderBy,
      include: {
        product: { include: { variants: true } },
        variant: true,
      },
    });

    // Filter in memory for status and hasLowStock
    let filtered = allInventories;

    if (filters.hasLowStock) {
      filtered = filtered.filter(inv => inv.quantity > 0 && inv.quantity <= inv.minAlertQty);
    }

    if (filters.status) {
      switch (filters.status) {
        case 'OUT':
          filtered = filtered.filter(inv => inv.quantity === 0);
          break;
        case 'LOW':
          filtered = filtered.filter(inv => inv.quantity > 0 && inv.quantity <= inv.minAlertQty);
          break;
        case 'OVERSTOCK':
          filtered = filtered.filter(inv => inv.maxStockQty !== null && inv.quantity > inv.maxStockQty!);
          break;
        case 'OK':
          filtered = filtered.filter(inv => {
            if (inv.quantity === 0) return false;
            if (inv.quantity > inv.minAlertQty) return false;
            if (inv.maxStockQty !== null && inv.quantity > inv.maxStockQty) return false;
            return true;
          });
          break;
      }
    }

    // Apply pagination
    const total = filtered.length;
    const inventories = filtered.slice(skip, skip + limit);

    // Convert to DTOs
    let result = inventories.map(inv => this.toInventoryDto(inv));

    if (filters.sortBy === 'availableQty') {
      result.sort((a, b) => filters.sortOrder === 'asc' ? a.availableQty - b.availableQty : b.availableQty - a.availableQty);
    }

    return {
      data: result,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /**
   * Récupère un inventaire par ID
   */
  async findById(inventoryId: string): Promise<InventoryDto | null> {
    const inventory = await prisma.inventory.findUnique({
      where: { id: inventoryId },
      include: {
        product: { include: { variants: true } },
        variant: true,
      },
    });

    if (!inventory) return null;
    return this.toInventoryDto(inventory);
  }

  /**
   * Récupère l'inventaire d'un produit (et optionnellement variante)
   */
  async findByProductId(productId: string, variantId?: string): Promise<InventoryDto | null> {
    const where: any = { productId };
    if (variantId) where.variantId = variantId;
    else where.variantId = null;

    const inventory = await prisma.inventory.findFirst({
      where,
      include: {
        product: { include: { variants: true } },
        variant: true,
      },
    });

    if (!inventory) return null;
    return this.toInventoryDto(inventory);
  }

  /**
   * Récupère le résumé global du stock
   */
  async getSummary(): Promise<StockSummaryDto> {
    const allInventories = await prisma.inventory.findMany({
      include: { product: true, variant: true },
    });

    const totalProducts = allInventories.filter(inv => inv.variantId === null).length;
    const totalVariants = allInventories.filter(inv => inv.variantId !== null).length;
    const totalQuantity = allInventories.reduce((sum, inv) => sum + inv.quantity, 0);
    const totalReserved = allInventories.reduce((sum, inv) => sum + inv.reservedQty, 0);
    const lowStockCount = allInventories.filter(inv => inv.quantity > 0 && inv.quantity <= inv.minAlertQty).length;
    const outOfStockCount = allInventories.filter(inv => inv.quantity === 0).length;
    const overstockCount = allInventories.filter(inv => inv.maxStockQty !== null && inv.quantity > inv.maxStockQty!).length;

    return {
      totalProducts,
      totalVariants,
      totalQuantity,
      totalReserved,
      totalAvailable: totalQuantity - totalReserved,
      lowStockCount,
      outOfStockCount,
      overstockCount,
      value: 0, // À calculer avec les prix d'achat si nécessaire
    };
  }

  /**
   * Récupère les alertes de stock faible
   */
  async getLowStockAlerts(): Promise<LowStockAlertDto[]> {
    const allInventories = await prisma.inventory.findMany({
      include: {
        product: { include: { variants: true } },
        variant: true,
      },
    });

    const inventories = allInventories.filter(inv =>
      inv.quantity === 0 || (inv.quantity > 0 && inv.quantity <= inv.minAlertQty)
    );

    return inventories.map(inv => {
      const dto = this.toInventoryDto(inv);
      let alertLevel: 'WARNING' | 'CRITICAL' = 'WARNING';
      let message = '';

      if (inv.quantity === 0) {
        alertLevel = 'CRITICAL';
        message = `Rupture de stock: ${dto.productName || dto.productReference}`;
      } else {
        message = `Stock faible: ${dto.productName || dto.productReference} (${inv.quantity}/${inv.minAlertQty})`;
      }

      return {
        inventory: dto,
        alertLevel,
        message,
      };
    });
  }

  // ============================================
  // Création / Mise à jour - Inventaires
  // ============================================

  /**
   * Crée ou met à jour un inventaire (upsert)
   */
  async upsertInventory(input: CreateInventoryInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<InventoryDto> {
    const { productId, variantId, quantity = 0, minAlertQty = 5, maxStockQty, location } = input;

    // Vérifier que le produit existe
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
      throw new AppError('Produit non trouvé', 404, 'PRODUCT_NOT_FOUND');
    }

    // Si variantId fourni, vérifier qu'il appartient au produit
    if (variantId) {
      const variant = await prisma.productVariant.findUnique({ where: { id: variantId } });
      if (!variant || variant.productId !== productId) {
        throw new AppError('Variante non trouvée pour ce produit', 404, 'VARIANT_NOT_FOUND');
      }
    }

    // Upsert de l'inventaire - handle nullable variantId for compound unique key
    let inventory: any;
    if (variantId) {
      inventory = await prisma.inventory.upsert({
        where: { productId_variantId: { productId, variantId } },
        create: {
          productId,
          variantId,
          quantity,
          minAlertQty,
          maxStockQty,
          location,
        },
        update: {
          quantity,
          minAlertQty,
          maxStockQty,
          location,
        },
        include: { product: { include: { variants: true } }, variant: true },
      });
    } else {
      // For null variantId, we need to find by productId + null variantId or create new
      const existing = await prisma.inventory.findFirst({
        where: { productId, variantId: null },
        include: { product: { include: { variants: true } }, variant: true },
      });

      if (existing) {
        inventory = await prisma.inventory.update({
          where: { id: existing.id },
          data: {
            quantity,
            minAlertQty,
            maxStockQty,
            location,
          },
          include: { product: { include: { variants: true } }, variant: true },
        });
      } else {
        inventory = await prisma.inventory.create({
          data: {
            productId,
            variantId: null,
            quantity,
            minAlertQty,
            maxStockQty,
            location,
          },
          include: { product: { include: { variants: true } }, variant: true },
        });
      }
    }

    // Événement
    if (inventory.quantity === quantity) {
      stockEventEmitter.inventoryCreated({
        entityId: inventory.id,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        productId: inventory.productId,
        productReference: product.reference,
        productName: product.name,
        variantId: inventory.variantId || undefined,
        variantName: inventory.variant?.name,
        variantSku: inventory.variant?.sku,
        quantity: inventory.quantity,
        minAlertQty: inventory.minAlertQty,
        location: inventory.location || undefined,
      });
    } else {
      stockEventEmitter.inventoryUpdated({
        entityId: inventory.id,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        productId: inventory.productId,
        productReference: product.reference,
        productName: product.name,
        changes: { quantity: { old: inventory.quantity - quantity, new: inventory.quantity } },
      });
    }

    // Vérifier alertes
    await this.checkAndTriggerAlerts(inventory, actor);

    return this.toInventoryDto(inventory);
  }

  /**
   * Met à jour un inventaire
   */
  async updateInventory(inventoryId: string, input: UpdateInventoryInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<InventoryDto> {
    const inventory = await prisma.inventory.findUnique({
      where: { id: inventoryId },
      include: { product: true, variant: true },
    });

    if (!inventory) {
      throw new AppError('Inventaire non trouvé', 404, 'INVENTORY_NOT_FOUND');
    }

    const previousQuantity = inventory.quantity;

    const updated = await prisma.inventory.update({
      where: { id: inventoryId },
      data: {
        quantity: input.quantity ?? undefined,
        reservedQty: input.reservedQty ?? undefined,
        minAlertQty: input.minAlertQty ?? undefined,
        maxStockQty: input.maxStockQty ?? undefined,
        location: input.location ?? undefined,
        lastCountAt: input.lastCountAt ? new Date(input.lastCountAt) : undefined,
      },
      include: { product: { include: { variants: true } }, variant: true },
    });

    // Événement
    stockEventEmitter.inventoryUpdated({
      entityId: updated.id,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      productId: updated.productId,
      productReference: updated.product?.reference || '',
      productName: updated.product?.name || '',
      changes: { quantity: { old: previousQuantity, new: updated.quantity } },
    });

    // Vérifier alertes si quantité modifiée
    if (input.quantity !== undefined && input.quantity !== previousQuantity) {
      await this.checkAndTriggerAlerts(updated, actor);
    }

    return this.toInventoryDto(updated);
  }

  // ============================================
  // Mouvements de stock
  // ============================================

  /**
   * Liste paginée des mouvements de stock
   */
  async listMovements(filters: MovementFilters, pagination: PaginationParams): Promise<PaginatedResult<StockMovementDto>> {
    const { page, limit } = pagination;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (filters.inventoryId) where.inventoryId = filters.inventoryId;
    if (filters.type) where.type = filters.type;
    if (filters.performedById) where.performedById = filters.performedById;
    if (filters.reference) where.reference = { contains: filters.reference, mode: 'insensitive' };

    if (filters.dateFrom || filters.dateTo) {
      where.createdAt = {};
      if (filters.dateFrom) where.createdAt.gte = new Date(filters.dateFrom);
      if (filters.dateTo) where.createdAt.lte = new Date(filters.dateTo);
    }

    if (filters.productId) {
      where.inventory = { productId: filters.productId };
    }

    const orderBy: any = {};
    if (filters.sortBy) {
      orderBy[filters.sortBy] = filters.sortOrder || 'desc';
    } else {
      orderBy.createdAt = 'desc';
    }

    const [movements, total] = await Promise.all([
      prisma.stockMovement.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          inventory: { include: { product: true, variant: true } },
          performedBy: true,
        },
      }),
      prisma.stockMovement.count({ where }),
    ]);

    return {
      data: movements.map(m => this.toMovementDto(m)),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /**
   * Récupère un mouvement par ID
   */
  async findMovementById(movementId: string): Promise<StockMovementDto | null> {
    const movement = await prisma.stockMovement.findUnique({
      where: { id: movementId },
      include: {
        inventory: { include: { product: true, variant: true } },
        performedBy: true,
      },
    });

    if (!movement) return null;
    return this.toMovementDto(movement);
  }

  /**
   * Crée un mouvement de stock générique
   */
  async createMovement(input: StockMovementInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<StockMovementDto> {
    const { inventoryId, type, quantity, reason, reference, performedById } = input;

    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "inventories" WHERE "id" = ${inventoryId} FOR UPDATE`;

      const inventory = await tx.inventory.findUnique({
        where: { id: inventoryId },
        include: { product: true, variant: true },
      });

      if (!inventory) {
        throw new AppError('Inventaire non trouvé', 404, 'INVENTORY_NOT_FOUND');
      }

      const previousQuantity = inventory.quantity;
      const { quantity: newQuantity, reservedQty: newReserved } = applyStockMovement(
        inventory,
        type,
        quantity
      );

      // Mettre à jour l'inventaire
      const updatedInventory = await tx.inventory.update({
        where: { id: inventoryId },
        data: {
          quantity: newQuantity,
          reservedQty: newReserved,
        },
        include: { product: true, variant: true },
      });

      // Créer le mouvement
      const movement = await tx.stockMovement.create({
        data: {
          inventoryId,
          type: type as MovementType,
          quantity: type === 'ADJUSTMENT' ? quantity - previousQuantity : quantity, // Stocker le delta pour ADJUSTMENT
          reason,
          reference,
          performedById: performedById || actor.id,
        },
        include: {
          inventory: { include: { product: true, variant: true } },
          performedBy: true,
        },
      });

      // Événement
      stockEventEmitter.stockMovement({
        entityId: movement.id,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        inventoryId,
        productId: inventory.productId,
        productReference: inventory.product?.reference || '',
        productName: inventory.product?.name || '',
        variantId: inventory.variantId || undefined,
        variantName: inventory.variant?.name,
        variantSku: inventory.variant?.sku,
        movementType: type,
        movementQuantity: type === 'ADJUSTMENT' ? quantity - previousQuantity : quantity,
        movementReason: reason,
        movementReference: reference,
        quantity: newQuantity,
        reservedQty: newReserved,
        availableQty: newQuantity - newReserved,
        previousQuantity,
        newQuantity,
        status: updatedInventory.quantity === 0 ? 'OUT' : (updatedInventory.quantity <= updatedInventory.minAlertQty ? 'LOW' : 'OK'),
      });

      // Vérifier alertes
      await this.checkAndTriggerAlerts(updatedInventory, actor);

      return this.toMovementDto(movement);
    });
  }

  /**
   * Ajustement de stock (nouvelle quantité absolue)
   */
  async adjustStock(input: AdjustStockInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<StockMovementDto> {
    return this.createMovement({
      inventoryId: input.inventoryId,
      type: 'ADJUSTMENT',
      quantity: input.newQuantity,
      reason: input.reason,
      reference: input.reference,
    }, actor);
  }

  /**
   * Réservation de stock
   */
  async reserveStock(input: ReserveStockInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<StockMovementDto> {
    return this.createMovement({
      inventoryId: input.inventoryId,
      type: 'RESERVE',
      quantity: input.quantity,
      reason: input.reason || 'Réservation',
      reference: input.reference,
    }, actor);
  }

  /**
   * Libération de stock réservé
   */
  async releaseStock(input: ReleaseStockInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<StockMovementDto> {
    return this.createMovement({
      inventoryId: input.inventoryId,
      type: 'RELEASE',
      quantity: input.quantity,
      reason: input.reason || 'Libération',
      reference: input.reference,
    }, actor);
  }

  /**
   * Transfert de stock entre inventaires
   */
  async transferStock(input: TransferStockInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<{ outMovement: StockMovementDto; inMovement: StockMovementDto }> {
    const { fromInventoryId, toInventoryId, quantity, reason, reference } = input;

    return await prisma.$transaction(async (tx) => {
      // Vérifier les deux inventaires
      const [fromInv, toInv] = await Promise.all([
        tx.inventory.findUnique({ where: { id: fromInventoryId }, include: { product: true, variant: true } }),
        tx.inventory.findUnique({ where: { id: toInventoryId }, include: { product: true, variant: true } }),
      ]);

      if (!fromInv) throw new AppError('Inventaire source non trouvé', 404, 'INVENTORY_NOT_FOUND');
      if (!toInv) throw new AppError('Inventaire destination non trouvé', 404, 'INVENTORY_NOT_FOUND');
      if (fromInv.id === toInv.id) throw new AppError('Inventaire source et destination identiques', 400, 'SAME_INVENTORY');

      // Vérifier stock disponible source
      if (fromInv.quantity - fromInv.reservedQty < quantity) {
        throw new AppError(`Stock disponible insuffisant dans l'inventaire source: ${fromInv.quantity - fromInv.reservedQty}`, 400, 'INSUFFICIENT_STOCK');
      }

      // Sortie source
      const outMovement = await tx.stockMovement.create({
        data: {
          inventoryId: fromInventoryId,
          type: 'TRANSFER_OUT',
          quantity,
          reason: reason || `Transfert vers inventaire ${toInv.id}`,
          reference,
          performedById: actor.id,
        },
        include: { inventory: { include: { product: true, variant: true } }, performedBy: true },
      });

      await tx.inventory.update({
        where: { id: fromInventoryId },
        data: { quantity: { decrement: quantity } },
      });

      // Entrée destination
      const inMovement = await tx.stockMovement.create({
        data: {
          inventoryId: toInventoryId,
          type: 'TRANSFER_IN',
          quantity,
          reason: reason || `Transfert depuis inventaire ${fromInv.id}`,
          reference,
          performedById: actor.id,
        },
        include: { inventory: { include: { product: true, variant: true } }, performedBy: true },
      });

      await tx.inventory.update({
        where: { id: toInventoryId },
        data: { quantity: { increment: quantity } },
      });

      // Événement pour les deux
      const updatedFrom = await tx.inventory.findUnique({ where: { id: fromInventoryId }, include: { product: true, variant: true } });
      const updatedTo = await tx.inventory.findUnique({ where: { id: toInventoryId }, include: { product: true, variant: true } });

      stockEventEmitter.stockMovement({
        entityId: outMovement.id,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        inventoryId: fromInventoryId,
        productId: fromInv.productId,
        productReference: fromInv.product?.reference || '',
        productName: fromInv.product?.name || '',
        variantId: fromInv.variantId || undefined,
        variantName: fromInv.variant?.name,
        variantSku: fromInv.variant?.sku,
        movementType: 'TRANSFER_OUT',
        movementQuantity: quantity,
        movementReason: reason,
        movementReference: reference,
        quantity: updatedFrom!.quantity,
        reservedQty: updatedFrom!.reservedQty,
        availableQty: updatedFrom!.quantity - updatedFrom!.reservedQty,
        previousQuantity: fromInv.quantity,
        newQuantity: updatedFrom!.quantity,
        status: updatedFrom!.quantity === 0 ? 'OUT' : (updatedFrom!.quantity <= updatedFrom!.minAlertQty ? 'LOW' : 'OK'),
      });

      stockEventEmitter.stockMovement({
        entityId: inMovement.id,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        inventoryId: toInventoryId,
        productId: toInv.productId,
        productReference: toInv.product?.reference || '',
        productName: toInv.product?.name || '',
        variantId: toInv.variantId || undefined,
        variantName: toInv.variant?.name,
        variantSku: toInv.variant?.sku,
        movementType: 'TRANSFER_IN',
        movementQuantity: quantity,
        movementReason: reason,
        movementReference: reference,
        quantity: updatedTo!.quantity,
        reservedQty: updatedTo!.reservedQty,
        availableQty: updatedTo!.quantity - updatedTo!.reservedQty,
        previousQuantity: toInv.quantity,
        newQuantity: updatedTo!.quantity,
        status: updatedTo!.quantity === 0 ? 'OUT' : (updatedTo!.quantity <= updatedTo!.minAlertQty ? 'LOW' : 'OK'),
      });

      // Vérifier alertes
      await this.checkAndTriggerAlerts(updatedFrom!, actor);
      await this.checkAndTriggerAlerts(updatedTo!, actor);

      return {
        outMovement: this.toMovementDto(outMovement),
        inMovement: this.toMovementDto(inMovement),
      };
    });
  }

  /**
   * Comptage physique (ajustement basé sur comptage réel)
   */
  async physicalCount(input: PhysicalCountInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<StockMovementDto> {
    const { inventoryId, countedQuantity, reason, reference } = input;

    const inventory = await prisma.inventory.findUnique({
      where: { id: inventoryId },
      include: { product: true, variant: true },
    });

    if (!inventory) {
      throw new AppError('Inventaire non trouvé', 404, 'INVENTORY_NOT_FOUND');
    }

    const discrepancy = countedQuantity - inventory.quantity;

    // Créer un mouvement d'ajustement
    const movement = await this.createMovement({
      inventoryId,
      type: 'ADJUSTMENT',
      quantity: countedQuantity,
      reason: reason || `Inventaire physique: écart de ${discrepancy > 0 ? '+' : ''}${discrepancy}`,
      reference: reference || 'PHYSICAL_COUNT',
    }, actor);

    // Mettre à jour lastCountAt
    await prisma.inventory.update({
      where: { id: inventoryId },
      data: { lastCountAt: new Date() },
    });

    return movement;
  }

  /**
   * Mouvements de stock en lot
   */
  async bulkMovements(input: BulkStockMovementInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<StockMovementDto[]> {
    const results: StockMovementDto[] = [];

    for (const movement of input.movements) {
      const result = await this.createMovement(movement, actor);
      results.push(result);
    }

    return results;
  }

  // ============================================
  // Inventaires physiques
  // ============================================

  /**
   * Crée un inventaire physique
   */
  async createPhysicalInventory(input: CreatePhysicalInventoryInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<PhysicalInventoryDto> {
    const reference = input.reference || `INV-${generateReference('INV')}`;
    const now = new Date();

    // Déterminer les produits à inclure
    let productIds = input.productIds;
    if (!productIds || productIds.length === 0) {
      const products = await prisma.product.findMany({
        where: { isActive: true },
        select: { id: true },
      });
      productIds = products.map(p => p.id);
    }

    // Récupérer les inventaires pour ces produits
    const inventories = await prisma.inventory.findMany({
      where: { productId: { in: productIds! } },
      include: { product: true, variant: true },
    });

    const physicalInventory = await prisma.physicalInventory.create({
      data: {
        reference,
        status: 'IN_PROGRESS',
        startedAt: now,
        createdById: actor.id,
        items: {
          create: inventories.map(inv => ({
            productId: inv.productId,
            variantId: inv.variantId,
            systemQuantity: inv.quantity,
            location: inv.location,
            status: 'PENDING',
          })),
        },
      },
      include: {
        items: { include: { product: true, variant: true, countedBy: true } },
        createdBy: true,
      },
    });

    // Événement
    stockEventEmitter.physicalInventoryStarted({
      entityId: physicalInventory.id,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      physicalInventoryReference: reference,
      totalItems: physicalInventory.items.length,
    });

    return this.toPhysicalInventoryDto(physicalInventory);
  }

  /**
   * Liste les inventaires physiques
   */
  async listPhysicalInventories(pagination: PaginationParams): Promise<PaginatedResult<PhysicalInventoryDto>> {
    const { page, limit } = pagination;
    const skip = (page - 1) * limit;

    const [inventories, total] = await Promise.all([
      prisma.physicalInventory.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          items: { include: { product: true, variant: true, countedBy: true } },
          createdBy: true,
        },
      }),
      prisma.physicalInventory.count(),
    ]);

    return {
      data: inventories.map(inv => this.toPhysicalInventoryDto(inv)),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /**
   * Récupère un inventaire physique par ID
   */
  async findPhysicalInventoryById(id: string): Promise<PhysicalInventoryDto | null> {
    const inventory = await prisma.physicalInventory.findUnique({
      where: { id },
      include: {
        items: { include: { product: true, variant: true, countedBy: true } },
        createdBy: true,
      },
    });

    if (!inventory) return null;
    return this.toPhysicalInventoryDto(inventory);
  }

  /**
   * Comptage d'un item d'inventaire physique
   */
  async countPhysicalInventoryItem(input: CountPhysicalInventoryInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<PhysicalInventoryItemDto> {
    const item = await prisma.physicalInventoryItem.findUnique({
      where: { id: input.itemId },
      include: { inventory: true, product: true, variant: true },
    });

    if (!item) {
      throw new AppError('Item d\'inventaire non trouvé', 404, 'PHYSICAL_INVENTORY_ITEM_NOT_FOUND');
    }

    if (item.inventory.status !== 'IN_PROGRESS') {
      throw new AppError('Inventaire physique non en cours', 400, 'INVENTORY_NOT_IN_PROGRESS');
    }

    const discrepancy = input.countedQuantity - item.systemQuantity;

    const updated = await prisma.physicalInventoryItem.update({
      where: { id: input.itemId },
      data: {
        countedQuantity: input.countedQuantity,
        discrepancy,
        discrepancyValue: discrepancy, // À multiplier par le prix d'achat si nécessaire
        status: discrepancy !== 0 ? 'DISCREPANCY' : 'COUNTED',
        countedById: actor.id,
        countedAt: new Date(),
      },
      include: { product: true, variant: true, countedBy: true },
    });

    // Événement
    stockEventEmitter.physicalInventoryItemCounted({
      entityId: updated.id,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      physicalInventoryId: item.inventoryId,
      physicalInventoryReference: item.inventory.reference,
      itemId: updated.id,
      productReference: item.product.reference,
      productName: item.product.name,
      variantSku: item.variant?.sku,
      systemQuantity: item.systemQuantity,
      countedQuantity: input.countedQuantity,
      discrepancy,
      countedById: actor.id,
      countedByName: `${actor.firstName} ${actor.lastName}`,
    });

    return this.toPhysicalInventoryItemDto(updated);
  }

  /**
   * Valide et termine un inventaire physique
   */
  async completePhysicalInventory(id: string, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<PhysicalInventoryDto> {
    const inventory = await prisma.physicalInventory.findUnique({
      where: { id },
      include: { items: { include: { product: true, variant: true } } },
    });

    if (!inventory) {
      throw new AppError('Inventaire physique non trouvé', 404, 'PHYSICAL_INVENTORY_NOT_FOUND');
    }

    if (inventory.status !== 'IN_PROGRESS') {
      throw new AppError('Inventaire physique non en cours', 400, 'INVENTORY_NOT_IN_PROGRESS');
    }

    // Appliquer les écarts aux inventaires réels
    const discrepancies = inventory.items.filter(item => item.discrepancy !== 0);

    await prisma.$transaction(async (tx) => {
      for (const item of discrepancies) {
        const inv = await tx.inventory.findFirst({
          where: { productId: item.productId, variantId: item.variantId },
        });

        if (inv) {
          await tx.inventory.update({
            where: { id: inv.id },
            data: { quantity: item.countedQuantity!, lastCountAt: new Date() },
          });

          await tx.stockMovement.create({
            data: {
              inventoryId: inv.id,
              type: 'ADJUSTMENT',
              quantity: item.discrepancy!,
              reason: `Ajustement inventaire physique: ${item.discrepancy! > 0 ? '+' : ''}${item.discrepancy!}`,
              reference: inventory.reference,
              performedById: actor.id,
            },
          });
        }
      }

      await tx.physicalInventory.update({
        where: { id },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
        },
      });
    });

    // Événement
    stockEventEmitter.physicalInventoryCompleted({
      entityId: id,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      physicalInventoryReference: inventory.reference,
      totalItems: inventory.items.length,
      countedItems: inventory.items.filter(i => i.status === 'COUNTED' || i.status === 'DISCREPANCY').length,
      discrepancies: discrepancies.length,
      totalValue: 0,
    });

    const completed = await this.findPhysicalInventoryById(id);
    return completed!;
  }

  /**
   * Annule un inventaire physique
   */
  async cancelPhysicalInventory(id: string, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<PhysicalInventoryDto> {
    const inventory = await prisma.physicalInventory.findUnique({
      where: { id },
      include: { items: { include: { product: true, variant: true, countedBy: true } }, createdBy: true },
    });

    if (!inventory) {
      throw new AppError('Inventaire physique non trouvé', 404, 'PHYSICAL_INVENTORY_NOT_FOUND');
    }

    if (inventory.status !== 'IN_PROGRESS' && inventory.status !== 'DRAFT') {
      throw new AppError('Inventaire physique ne peut pas être annulé', 400, 'INVENTORY_CANNOT_BE_CANCELLED');
    }

    const cancelled = await prisma.physicalInventory.update({
      where: { id },
      data: { status: 'CANCELLED' },
      include: { items: { include: { product: true, variant: true, countedBy: true } }, createdBy: true },
    });

    // Émettre événement d'annulation (utilise createAndEmit directement car pas de handler dédié)
    stockEventEmitter.createAndEmit(StockEventType.PHYSICAL_INVENTORY_CANCELLED, {
      entityId: id,
      entityType: 'physical_inventory',
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      physicalInventoryReference: inventory.reference,
      physicalInventoryStatus: 'CANCELLED',
      ipAddress: undefined,
      userAgent: undefined,
    });

    return this.toPhysicalInventoryDto(cancelled);
  }

  // ============================================
  // Helpers de conversion pour inventaires physiques
  // ============================================

  private toPhysicalInventoryDto(inv: PhysicalInventory & {
    items?: (PhysicalInventoryItem & { product: Product; variant: ProductVariant | null; countedBy: User | null })[];
    createdBy: User;
  }): PhysicalInventoryDto {
    const countedItems = inv.items?.filter(i => i.status === 'COUNTED' || i.status === 'DISCREPANCY').length || 0;
    const discrepancies = inv.items?.filter(i => i.status === 'DISCREPANCY').length || 0;

    return {
      id: inv.id,
      reference: inv.reference,
      status: inv.status as any,
      startedAt: inv.startedAt,
      completedAt: inv.completedAt,
      createdById: inv.createdById,
      createdByName: `${inv.createdBy.firstName} ${inv.createdBy.lastName}`,
      totalItems: inv.items?.length || 0,
      countedItems,
      discrepancies,
      totalValue: 0,
      createdAt: inv.createdAt,
      updatedAt: inv.updatedAt,
    };
  }

  private toPhysicalInventoryItemDto(item: PhysicalInventoryItem & {
    product: Product;
    variant: ProductVariant | null;
    countedBy: User | null;
  }): PhysicalInventoryItemDto {
    return {
      id: item.id,
      inventoryId: item.inventoryId,
      productId: item.productId,
      productReference: item.product.reference,
      productName: item.product.name,
      variantId: item.variantId,
      variantName: item.variant?.name || null,
      variantSku: item.variant?.sku || null,
      systemQuantity: item.systemQuantity,
      countedQuantity: item.countedQuantity,
      discrepancy: item.discrepancy,
      discrepancyValue: item.discrepancyValue ? Number(item.discrepancyValue) : null,
      location: item.location,
      status: item.status as any,
      countedById: item.countedById,
      countedByName: item.countedBy ? `${item.countedBy.firstName} ${item.countedBy.lastName}` : null,
      countedAt: item.countedAt,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    };
  }
}

export const stockService = new StockService();

// Import pour les labels de mouvement
const MOVEMENT_TYPE_LABELS: Record<string, string> = {
  IN: 'Entrée',
  OUT: 'Sortie',
  RESERVE: 'Réservation',
  RELEASE: 'Libération',
  ADJUSTMENT: 'Ajustement',
  TRANSFER_IN: 'Transfert entrée',
  TRANSFER_OUT: 'Transfert sortie',
  RETURN: 'Retour',
};