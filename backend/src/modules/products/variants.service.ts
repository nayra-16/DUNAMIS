import { PrismaClient, ProductVariant, Product } from '@prisma/client';
import { AppError } from '../../middlewares/error-handler';
import {
  ProductVariantDto,
  toProductVariantDto,
} from './products.types';
import {
  CreateVariantInput,
  UpdateVariantInput,
} from './products.validators';
import { ProductEvents } from './products.events';
import { stockService } from '../stock';

const prisma = new PrismaClient();

/**
 * Service de gestion des variantes produits
 */
export class VariantsService {
  // ============================================
  // Lecture
  // ============================================

  /**
   * Liste les variantes d'un produit
   */
  async findByProductId(productId: string, activeOnly = false): Promise<ProductVariantDto[]> {
    const where: any = { productId };
    if (activeOnly) where.isActive = true;

    const variants = await prisma.productVariant.findMany({
      where,
      orderBy: { id: 'asc' },
    });
    return variants.map(toProductVariantDto);
  }

  /**
   * Récupère une variante par ID
   */
  async findById(variantId: string): Promise<ProductVariantDto> {
    const variant = await prisma.productVariant.findUnique({
      where: { id: variantId },
    });

    if (!variant) {
      throw new AppError('Variante non trouvée', 404, 'VARIANT_NOT_FOUND');
    }

    return toProductVariantDto(variant);
  }

  /**
   * Récupère une variante par SKU
   */
  async findBySku(sku: string): Promise<ProductVariantDto | null> {
    const variant = await prisma.productVariant.findUnique({
      where: { sku: sku.toUpperCase() },
    });
    return variant ? toProductVariantDto(variant) : null;
  }

  /**
   * Compte les variantes d'un produit
   */
  async countByProductId(productId: string): Promise<number> {
    return prisma.productVariant.count({ where: { productId } });
  }

  // ============================================
  // Création
  // ============================================

  /**
   * Crée une nouvelle variante
   */
  async create(data: CreateVariantInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<ProductVariantDto> {
    // Vérifier que le produit existe
    const product = await prisma.product.findUnique({ where: { id: data.productId } });
    if (!product) {
      throw new AppError('Produit non trouvé', 404, 'PRODUCT_NOT_FOUND');
    }

    // Vérifier unicité du SKU
    const existingSku = await prisma.productVariant.findUnique({ where: { sku: data.sku.toUpperCase() } });
    if (existingSku) {
      throw new AppError('Ce SKU est déjà utilisé', 409, 'SKU_ALREADY_EXISTS');
    }

    // Vérifier unicité du couple name/value pour ce produit
    const existingVariant = await prisma.productVariant.findFirst({
      where: {
        productId: data.productId,
        name: data.name.trim(),
        value: data.value.trim(),
      },
    });
    if (existingVariant) {
      throw new AppError('Une variante avec ce nom et cette valeur existe déjà pour ce produit', 409, 'VARIANT_ALREADY_EXISTS');
    }

    const variant = await prisma.productVariant.create({
      data: {
        productId: data.productId,
        name: data.name.trim(),
        value: data.value.trim(),
        sku: data.sku.toUpperCase(),
        priceAdjustment: data.priceAdjustment ?? 0,
        stock: data.stock ?? 0,
        isActive: data.isActive ?? true,
      },
    });

    // Événement
    ProductEvents.variantCreated({
      entityId: variant.id,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      productId: product.id,
      productReference: product.reference,
      productName: product.name,
      variantName: variant.name,
      variantValue: variant.value,
      variantSku: variant.sku,
      priceAdjustment: Number(variant.priceAdjustment),
      stock: variant.stock,
    });

    return toProductVariantDto(variant);
  }

  /**
   * Crée plusieurs variantes d'un coup
   */
  async createMultiple(
    productId: string,
    variants: Array<{ name: string; value: string; sku: string; priceAdjustment?: number; stock?: number; isActive?: boolean }>,
    actor: { id: string; role: string; firstName: string; lastName: string }
  ): Promise<ProductVariantDto[]> {
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
      throw new AppError('Produit non trouvé', 404, 'PRODUCT_NOT_FOUND');
    }

    const results: ProductVariantDto[] = [];

    for (const v of variants) {
      // Vérifier unicité du SKU
      const existingSku = await prisma.productVariant.findUnique({ where: { sku: v.sku.toUpperCase() } });
      if (existingSku) {
        throw new AppError(`SKU ${v.sku} déjà utilisé`, 409, 'SKU_ALREADY_EXISTS');
      }

      // Vérifier unicité name/value
      const existingVariant = await prisma.productVariant.findFirst({
        where: {
          productId,
          name: v.name.trim(),
          value: v.value.trim(),
        },
      });
      if (existingVariant) {
        throw new AppError(`Variante ${v.name}/${v.value} déjà existante`, 409, 'VARIANT_ALREADY_EXISTS');
      }

      const variant = await prisma.productVariant.create({
        data: {
          productId,
          name: v.name.trim(),
          value: v.value.trim(),
          sku: v.sku.toUpperCase(),
          priceAdjustment: v.priceAdjustment ?? 0,
          stock: v.stock ?? 0,
          isActive: v.isActive ?? true,
        },
      });

      results.push(toProductVariantDto(variant));

      // Événement
      ProductEvents.variantCreated({
        entityId: variant.id,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        productId: product.id,
        productReference: product.reference,
        productName: product.name,
        variantName: variant.name,
        variantValue: variant.value,
        variantSku: variant.sku,
        priceAdjustment: Number(variant.priceAdjustment),
        stock: variant.stock,
      });
    }

    return results;
  }

  // ============================================
  // Mise à jour
  // ============================================

  /**
   * Met à jour une variante
   */
  async update(variantId: string, data: UpdateVariantInput, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<ProductVariantDto> {
    const variant = await prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: true },
    });

    if (!variant) {
      throw new AppError('Variante non trouvée', 404, 'VARIANT_NOT_FOUND');
    }

    // Vérifier unicité du SKU si modifié
    if (data.sku && data.sku !== variant.sku) {
      const existingSku = await prisma.productVariant.findUnique({ where: { sku: data.sku.toUpperCase() } });
      if (existingSku) {
        throw new AppError('Ce SKU est déjà utilisé', 409, 'SKU_ALREADY_EXISTS');
      }
    }

    // Vérifier unicité name/value si modifié
    if ((data.name && data.name !== variant.name) || (data.value && data.value !== variant.value)) {
      const newName = data.name?.trim() ?? variant.name;
      const newValue = data.value?.trim() ?? variant.value;

      const existingVariant = await prisma.productVariant.findFirst({
        where: {
          productId: variant.productId,
          name: newName,
          value: newValue,
          NOT: { id: variantId },
        },
      });
      if (existingVariant) {
        throw new AppError('Une variante avec ce nom et cette valeur existe déjà', 409, 'VARIANT_ALREADY_EXISTS');
      }
    }

    const updated = await prisma.productVariant.update({
      where: { id: variantId },
      data: {
        name: data.name?.trim(),
        value: data.value?.trim(),
        sku: data.sku?.toUpperCase(),
        priceAdjustment: data.priceAdjustment,
        stock: data.stock,
        isActive: data.isActive,
      },
    });

    // Événement
    ProductEvents.variantUpdated({
      entityId: updated.id,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      productId: variant.productId,
      productReference: variant.product.reference,
      variantName: updated.name,
      variantValue: updated.value,
      variantSku: updated.sku,
      metadata: { updatedFields: Object.keys(data) },
    });

    return toProductVariantDto(updated);
  }

  // ============================================
  // Gestion du stock (délégué au Stock Service)
  // ============================================

  /**
   * Récupère l'inventaire pour une variante (crée si nécessaire)
   */
  private async getOrCreateInventory(variantId: string, actor: { id: string; role: string; firstName: string; lastName: string }) {
    const variant = await prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: true },
    });

    if (!variant) {
      throw new AppError('Variante non trouvée', 404, 'VARIANT_NOT_FOUND');
    }

    // Trouver ou créer l'inventaire pour cette variante
    let inventory = await prisma.inventory.findFirst({
      where: { productId: variant.productId, variantId },
    });

    if (!inventory) {
      const inventoryDto = await stockService.upsertInventory({
        productId: variant.productId,
        variantId,
        quantity: 0,
        minAlertQty: 5,
      }, actor);

      // Récupérer l'inventaire Prisma complet
      inventory = await prisma.inventory.findUnique({
        where: { id: inventoryDto.id },
      });

      if (!inventory) {
        throw new AppError('Erreur lors de la création de l\'inventaire', 500, 'INVENTORY_CREATION_FAILED');
      }
    }

    return { inventory, variant };
  }

  /**
   * Incrémente le stock d'une variante (via Stock Service)
   */
  async incrementStock(variantId: string, quantity: number, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<ProductVariantDto> {
    if (quantity <= 0) {
      throw new AppError('La quantité doit être positive', 400, 'INVALID_QUANTITY');
    }

    const { inventory } = await this.getOrCreateInventory(variantId, actor);

    await stockService.createMovement({
      inventoryId: inventory.id,
      type: 'IN',
      quantity,
      reason: 'Incrémentation stock (variante)',
      reference: 'VARIANT_INCREMENT',
    }, actor);

    // Retourner la variante mise à jour (pour compatibilité)
    const variant = await prisma.productVariant.findUnique({ where: { id: variantId } });
    if (!variant) throw new AppError('Variante non trouvée', 404, 'VARIANT_NOT_FOUND');
    return toProductVariantDto(variant);
  }

  /**
   * Décrémente le stock d'une variante (via Stock Service)
   */
  async decrementStock(variantId: string, quantity: number, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<ProductVariantDto> {
    if (quantity <= 0) {
      throw new AppError('La quantité doit être positive', 400, 'INVALID_QUANTITY');
    }

    const { inventory } = await this.getOrCreateInventory(variantId, actor);

    // Vérifier stock disponible via l'inventaire
    if (inventory.quantity - inventory.reservedQty < quantity) {
      throw new AppError(`Stock disponible insuffisant : ${inventory.quantity - inventory.reservedQty}`, 400, 'INSUFFICIENT_STOCK');
    }

    await stockService.createMovement({
      inventoryId: inventory.id,
      type: 'OUT',
      quantity,
      reason: 'Décrémentation stock (variante)',
      reference: 'VARIANT_DECREMENT',
    }, actor);

    // Retourner la variante mise à jour (pour compatibilité)
    const variant = await prisma.productVariant.findUnique({ where: { id: variantId } });
    if (!variant) throw new AppError('Variante non trouvée', 404, 'VARIANT_NOT_FOUND');
    return toProductVariantDto(variant);
  }

  /**
   * Définit le stock d'une variante (via Stock Service - ajustement)
   */
  async setStock(variantId: string, stock: number, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<ProductVariantDto> {
    if (stock < 0) {
      throw new AppError('Le stock ne peut pas être négatif', 400, 'INVALID_STOCK');
    }

    const { inventory } = await this.getOrCreateInventory(variantId, actor);

    await stockService.adjustStock({
      inventoryId: inventory.id,
      newQuantity: stock,
      reason: 'Ajustement stock (variante)',
      reference: 'VARIANT_SET_STOCK',
    }, actor);

    // Retourner la variante mise à jour (pour compatibilité)
    const variant = await prisma.productVariant.findUnique({ where: { id: variantId } });
    if (!variant) throw new AppError('Variante non trouvée', 404, 'VARIANT_NOT_FOUND');
    return toProductVariantDto(variant);
  }

  // ============================================
  // Suppression
  // ============================================

  /**
   * Supprime une variante
   */
  async delete(variantId: string, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<void> {
    const variant = await prisma.productVariant.findUnique({
      where: { id: variantId },
      include: {
        product: true,
        _count: { select: { cartItems: true, orderItems: true } },
      },
    });

    if (!variant) {
      throw new AppError('Variante non trouvée', 404, 'VARIANT_NOT_FOUND');
    }

    // Vérifier s'il y a des éléments de commande liés
    if (variant._count.orderItems > 0) {
      // Ne pas supprimer, juste désactiver
      await prisma.productVariant.update({
        where: { id: variantId },
        data: { isActive: false },
      });

      return;
    }

    await prisma.productVariant.delete({ where: { id: variantId } });

    // Événement
    ProductEvents.variantDeleted({
      entityId: variantId,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      productId: variant.productId,
      productReference: variant.product.reference,
      variantName: variant.name,
      variantValue: variant.value,
      variantSku: variant.sku,
    });
  }

  /**
   * Supprime toutes les variantes d'un produit
   */
  async deleteAllByProductId(productId: string, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<number> {
    const variants = await prisma.productVariant.findMany({
      where: { productId },
      include: { product: true },
    });

    if (variants.length === 0) return 0;

    // Vérifier s'il y a des orderItems liés
    const variantsWithOrders = await prisma.productVariant.findMany({
      where: { productId, orderItems: { some: {} } },
      select: { id: true },
    });

    // Supprimer seulement celles sans commandes
    const deletableIds = variants
      .filter(v => !variantsWithOrders.some(vo => vo.id === v.id))
      .map(v => v.id);

    if (deletableIds.length > 0) {
      await prisma.productVariant.deleteMany({
        where: { id: { in: deletableIds } },
      });
    }

    // Désactiver celles avec commandes
    const nonDeletableIds = variants
      .filter(v => variantsWithOrders.some(vo => vo.id === v.id))
      .map(v => v.id);

    if (nonDeletableIds.length > 0) {
      await prisma.productVariant.updateMany({
        where: { id: { in: nonDeletableIds } },
        data: { isActive: false },
      });
    }

    // Événements pour les supprimées
    for (const variant of variants) {
      if (deletableIds.includes(variant.id)) {
        ProductEvents.variantDeleted({
          entityId: variant.id,
          actorId: actor.id,
          actorRole: actor.role as any,
          actorName: `${actor.firstName} ${actor.lastName}`,
          productId: variant.productId,
          productReference: variant.product.reference,
          variantName: variant.name,
          variantValue: variant.value,
          variantSku: variant.sku,
        });
      }
    }

    return deletableIds.length;
  }
}

export const variantsService = new VariantsService();