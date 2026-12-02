import { PrismaClient, Prisma, Cart, CartItem, Product, ProductVariant, User, Inventory } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { AppError } from '../../middlewares/error-handler';
import {
  CartItemDto,
  CartDto,
  AddToCartInput,
  UpdateCartItemInput,
  MergeCartsInput,
  CartOperationResult,
  AvailabilityCheckResult,
  PaginationParams,
  PaginatedResult,
  CartWithRelations,
  MergeCartsResult,
  MergeConflict,
  CheckAvailabilityInput,
} from './cart.types';
import { CartFilters } from './cart.validators';
import { cartEventEmitter, CartEventType } from './cart.events';
import { stockService } from '../stock';
import { randomUUID } from 'crypto';
import { calculateCurrentUnitPrice } from '../../utils/pricing';

const prisma = new PrismaClient();

/**
 * Durée de vie d'un panier invité (en jours)
 */
const GUEST_CART_EXPIRY_DAYS = 30;

/**
 * Durée de validité d'une réservation (en minutes)
 */
const RESERVATION_EXPIRY_MINUTES = 30;

/**
 * Service de gestion du panier
 * Intègre le service STOCK pour les réservations
 */
export class CartService {
  // ============================================
  // Helpers privés
  // ============================================

  /**
   * Récupère ou crée un panier pour un utilisateur connecté
   */
  private async getOrCreateUserCart(userId: string): Promise<CartWithRelations> {
    let cart = await prisma.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            product: { include: { images: true } },
            variant: true,
          },
        },
      },
    });

    if (!cart) {
      cart = await prisma.cart.create({
        data: { userId },
        include: {
          items: {
            include: {
              product: { include: { images: true } },
              variant: true,
            },
          },
        },
      });
    }

    return cart;
  }

  /**
   * Récupère ou crée un panier pour une session invité
   */
  private async getOrCreateGuestCart(sessionId: string): Promise<CartWithRelations> {
    let cart = await prisma.cart.findUnique({
      where: { sessionId },
      include: {
        items: {
          include: {
            product: { include: { images: true } },
            variant: true,
          },
        },
      },
    });

    if (!cart) {
      cart = await prisma.cart.create({
        data: { sessionId },
        include: {
          items: {
            include: {
              product: { include: { images: true } },
              variant: true,
            },
          },
        },
      });
    }

    return cart;
  }

  /**
   * Vérifie la disponibilité d'un produit/variante en stock
   */
  private async checkStockAvailability(
    productId: string,
    variantId: string | undefined,
    requestedQuantity: number,
    ownedReservation = 0
  ): Promise<AvailabilityCheckResult> {
    const inventory = await stockService.findByProductId(productId, variantId);

    if (!inventory) {
      return {
        isAvailable: false,
        availableQuantity: 0,
        message: 'Produit non géré en stock',
      };
    }

    const availableQty = Math.max(0, inventory.availableQty + ownedReservation);

    if (availableQty <= 0) {
      return {
        isAvailable: false,
        availableQuantity: 0,
        message: inventory.quantity === 0 ? 'Produit en rupture de stock' : 'Stock réservé',
      };
    }

    if (availableQty < requestedQuantity) {
      return {
        isAvailable: false,
        availableQuantity: availableQty,
        message: `Stock insuffisant: ${availableQty} disponible(s) sur ${requestedQuantity} demandé(s)`,
      };
    }

    return {
      isAvailable: true,
      availableQuantity: availableQty,
      message: null,
    };
  }

  /**
   * Vérifie si un produit/variante est disponible à la vente
   */
  private async checkProductAvailable(productId: string, variantId: string | undefined): Promise<{ available: boolean; message: string | null }> {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { variants: variantId ? { where: { id: variantId } } : false },
    });

    if (!product) {
      return { available: false, message: 'Produit non trouvé' };
    }

    if (!product.isActive) {
      return { available: false, message: 'Produit non disponible à la vente' };
    }

    if (variantId) {
      const variant = await prisma.productVariant.findUnique({ where: { id: variantId } });
      if (!variant) {
        return { available: false, message: 'Variante non trouvée' };
      }
      if (!variant.isActive) {
        return { available: false, message: 'Variante non disponible à la vente' };
      }
    }

    return { available: true, message: null };
  }

  /**
   * Récupère l'inventaire pour un produit/variante (crée si nécessaire)
   */
  private async getOrCreateInventory(productId: string, variantId: string | undefined, actor: { id: string; role: string; firstName: string; lastName: string }) {
    const variant = variantId ? await prisma.productVariant.findUnique({ where: { id: variantId } }) : null;
    const product = await prisma.product.findUnique({ where: { id: productId } });

    if (!product) {
      throw new AppError('Produit non trouvé', 404, 'PRODUCT_NOT_FOUND');
    }

    if (variantId && (!variant || variant.productId !== productId)) {
      throw new AppError('Variante non trouvée pour ce produit', 404, 'VARIANT_NOT_FOUND');
    }

    // Trouver ou créer l'inventaire pour ce produit/variante
    let inventory = await prisma.inventory.findFirst({
      where: { productId, variantId: variantId || null },
    });

    if (!inventory) {
      const inventoryDto = await stockService.upsertInventory({
        productId,
        variantId: variantId ?? undefined,
        quantity: 0,
        minAlertQty: 5,
      }, actor);

      inventory = await prisma.inventory.findUnique({ where: { id: inventoryDto.id } });

      if (!inventory) {
        throw new AppError('Erreur lors de la création de l\'inventaire', 500, 'INVENTORY_CREATION_FAILED');
      }
    }

    return { inventory, product, variant };
  }

  /**
   * Vérifie et nettoie les articles non disponibles du panier
   */
  private async validateCartItems(cart: CartWithRelations, actor: { id: string; role: string; firstName: string; lastName: string }): Promise<{
    cart: CartWithRelations;
    warnings: string[];
    removedItems: Array<{ productId: string; variantId: string | null; reason: string }>;
  }> {
    const warnings: string[] = [];
    const removedItems: Array<{ productId: string; variantId: string | null; reason: string }> = [];
    let hasChanges = false;

    for (const item of cart.items) {
      const productCheck = await this.checkProductAvailable(item.productId, item.variantId || undefined);

      if (!productCheck.available) {
        if (cart.userId) {
          const inventory = await prisma.inventory.findFirst({
            where: { productId: item.productId, variantId: item.variantId },
          });
          if (inventory && item.reservedQuantity > 0) {
            await stockService.releaseStock({
              inventoryId: inventory.id,
              quantity: item.reservedQuantity,
              reason: 'Produit désactivé dans le panier',
              reference: this.reservationReference(cart.id, item.id, 'DISABLED'),
            }, actor);
          }
        }
        await prisma.cartItem.delete({ where: { id: item.id } });
        hasChanges = true;
        warnings.push(`${item.product.name}: ${productCheck.message} - retiré du panier`);
        removedItems.push({ productId: item.productId, variantId: item.variantId, reason: productCheck.message! });
        continue;
      }

      // Vérifier le stock
      const ownedReservation = cart.userId ? item.reservedQuantity : 0;
      const availability = await this.checkStockAvailability(
        item.productId,
        item.variantId || undefined,
        item.quantity,
        ownedReservation
      );

      if (!availability.isAvailable && availability.availableQuantity > 0) {
        const quantityToRelease = Math.max(0, item.reservedQuantity - availability.availableQuantity);
        if (cart.userId && quantityToRelease > 0) {
          const inventory = await prisma.inventory.findFirst({
            where: { productId: item.productId, variantId: item.variantId },
          });
          if (inventory) {
            await stockService.releaseStock({
              inventoryId: inventory.id,
              quantity: quantityToRelease,
              reason: 'Ajustement stock panier',
              reference: this.reservationReference(cart.id, item.id, 'VALIDATE'),
            }, actor);
          }
        }
        await prisma.cartItem.update({
          where: { id: item.id },
          data: {
            quantity: availability.availableQuantity,
            reservedQuantity: cart.userId
              ? Math.min(item.reservedQuantity, availability.availableQuantity)
              : 0,
          },
        });
        hasChanges = true;
        warnings.push(`${item.product.name}: Quantité ajustée à ${availability.availableQuantity} (stock disponible)`);
        removedItems.push({ productId: item.productId, variantId: item.variantId, reason: `Quantité ajustée à ${availability.availableQuantity}` });
      } else if (!availability.isAvailable && availability.availableQuantity === 0) {
        if (cart.userId) {
          const inventory = await prisma.inventory.findFirst({
            where: { productId: item.productId, variantId: item.variantId },
          });
          if (inventory && item.reservedQuantity > 0) {
            await stockService.releaseStock({
              inventoryId: inventory.id,
              quantity: item.reservedQuantity,
              reason: 'Article indisponible dans le panier',
              reference: this.reservationReference(cart.id, item.id, 'UNAVAILABLE'),
            }, actor);
          }
        }
        await prisma.cartItem.delete({ where: { id: item.id } });
        hasChanges = true;
        warnings.push(`${item.product.name}: ${availability.message} - retiré du panier`);
        removedItems.push({ productId: item.productId, variantId: item.variantId, reason: availability.message! });
      }
    }

    // Recharger le panier si des changements ont été faits
    let updatedCart = cart;
    if (hasChanges) {
      if (cart.userId) {
        updatedCart = await this.getOrCreateUserCart(cart.userId);
      } else if (cart.sessionId) {
        updatedCart = await this.getOrCreateGuestCart(cart.sessionId);
      }
    }

    return { cart: updatedCart, warnings, removedItems };
  }

  private reservationReference(cartId: string, itemId: string, operation: string): string {
    return `CART_${cartId}_${itemId}_${operation}_${randomUUID()}`;
  }

  /**
   * Calcule les totaux du panier
   */
  private calculateTotals(items: Array<{ quantity: number; unitPrice: Decimal | number }>): {
    itemCount: number;
    subtotal: number;
  } {
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = items.reduce((sum, item) => sum + (Number(item.unitPrice) * item.quantity), 0);
    return { itemCount, subtotal };
  }

  // ============================================
  // Opérations principales
  // ============================================

  /**
   * Récupère le panier de l'utilisateur (connecté ou invité)
   */
  async getCart(
    userId: string | null,
    sessionId: string | null,
    actor: { id: string; role: string; firstName: string; lastName: string } | null = null
  ): Promise<CartOperationResult> {
    if (!userId && !sessionId) {
      throw new AppError('Identifiant utilisateur ou session requis', 400, 'CART_IDENTIFIER_REQUIRED');
    }

    const isGuest = !userId;
    const cart = isGuest
      ? await this.getOrCreateGuestCart(sessionId!)
      : await this.getOrCreateUserCart(userId!);

    // Valider les articles (disponibilité, stock)
    let validatedCart = cart;
    let warnings: string[] = [];

    if (actor) {
      const validation = await this.validateCartItems(cart, actor);
      validatedCart = validation.cart;
      warnings = validation.warnings;
    }

    // Vérifier la disponibilité de chaque article pour l'affichage
    const itemsAvailability = new Map<string, AvailabilityCheckResult>();
    for (const item of validatedCart.items) {
      const availability = await this.checkStockAvailability(
        item.productId,
        item.variantId || undefined,
        item.quantity,
        validatedCart.userId ? item.reservedQuantity : 0
      );
      itemsAvailability.set(`${item.productId}:${item.variantId || 'none'}`, availability);
    }

    const cartDto = toCartDto(validatedCart, itemsAvailability);

    // Événement de consultation
    if (actor) {
      cartEventEmitter.createAndEmit(CartEventType.CART_VIEWED, {
        cartId: cart.id,
        userId: cart.userId,
        sessionId: cart.sessionId,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        itemCount: cartDto.itemCount,
        subtotal: cartDto.subtotal,
        total: cartDto.total,
      });
    }

    return {
      success: true,
      cart: cartDto,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  }

  /**
   * Ajoute un article au panier
   */
  async addToCart(
    input: AddToCartInput,
    userId: string | null,
    sessionId: string | null,
    actor: { id: string; role: string; firstName: string; lastName: string }
  ): Promise<CartOperationResult> {
    const { productId, variantId, quantity } = input;

    if (!userId && !sessionId) {
      throw new AppError('Identifiant utilisateur ou session requis', 400, 'CART_IDENTIFIER_REQUIRED');
    }

    const isGuest = !userId;
    const cart = isGuest
      ? await this.getOrCreateGuestCart(sessionId!)
      : await this.getOrCreateUserCart(userId!);

    // Vérifier que le produit existe et est disponible
    const productCheck = await this.checkProductAvailable(productId, variantId);
    if (!productCheck.available) {
      throw new AppError(productCheck.message!, 400, 'PRODUCT_NOT_AVAILABLE');
    }

    const existingItem = await prisma.cartItem.findFirst({
      where: { cartId: cart.id, productId, variantId: variantId ?? null },
    });
    const newQuantity = (existingItem?.quantity ?? 0) + quantity;
    if (newQuantity > 999) {
      throw new AppError('La quantité maximale par article est de 999', 400, 'CART_QUANTITY_LIMIT');
    }

    const quantityToCheck = isGuest ? newQuantity : quantity;
    const availability = await this.checkStockAvailability(productId, variantId, quantityToCheck);
    if (!availability.isAvailable) {
      cartEventEmitter.stockCheckFailed({
        cartId: cart.id,
        userId: isGuest ? null : userId,
        sessionId: isGuest ? sessionId : null,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        productId,
        productReference: '',
        productName: '',
        variantId,
        variantName: undefined,
        variantSku: undefined,
        requestedQuantity: quantity,
        availableQuantity: availability.availableQuantity,
        stockMessage: availability.message || 'Stock insuffisant',
      });
      throw new AppError(availability.message || 'Stock insuffisant', 400, 'INSUFFICIENT_STOCK');
    }

    // Récupérer produit et variante pour le prix
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { images: true },
    });
    const variant = variantId ? await prisma.productVariant.findUnique({ where: { id: variantId } }) : null;

    if (!product) {
      throw new AppError('Produit non trouvé', 404, 'PRODUCT_NOT_FOUND');
    }

    const unitPrice = calculateCurrentUnitPrice(product, variant);
    let cartItem: CartItem & { product: Product; variant: ProductVariant | null };
    let reservationReference: string | null = null;
    let inventoryId: string | null = null;
    if (!isGuest) {
      const inventory = await prisma.inventory.findFirst({
        where: { productId, variantId: variantId ?? null },
      });
      if (!inventory) {
        throw new AppError('Produit non géré en stock', 400, 'PRODUCT_NOT_INVENTORY');
      }
      reservationReference = this.reservationReference(cart.id, existingItem?.id ?? 'new', 'ADD');
      inventoryId = inventory.id;
      await stockService.reserveStock({
        inventoryId,
        quantity,
        reason: 'Réservation panier client',
        reference: reservationReference,
      }, actor);
    }

    try {
      if (existingItem) {
        const updated = await prisma.cartItem.updateMany({
          where: {
            id: existingItem.id,
            quantity: existingItem.quantity,
            reservedQuantity: existingItem.reservedQuantity,
            updatedAt: existingItem.updatedAt,
          },
          data: {
            quantity: newQuantity,
            reservedQuantity: isGuest ? 0 : existingItem.reservedQuantity + quantity,
            unitPrice: new Prisma.Decimal(unitPrice),
          },
        });
        if (updated.count !== 1) {
          throw new AppError(
            'Le panier a été modifié simultanément. Réessayez.',
            409,
            'CART_ITEM_CHANGED'
          );
        }
        const updatedItem = await prisma.cartItem.findUnique({
          where: { id: existingItem.id },
          include: {
            product: { include: { images: true } },
            variant: true,
          },
        });
        if (!updatedItem) {
          throw new AppError('Article non trouvé dans le panier', 404, 'CART_ITEM_NOT_FOUND');
        }
        cartItem = updatedItem;
      } else {
        cartItem = await prisma.cartItem.create({
          data: {
            cartId: cart.id,
            productId,
            variantId: variantId || null,
            quantity,
            reservedQuantity: isGuest ? 0 : quantity,
            unitPrice: new Prisma.Decimal(unitPrice),
          },
          include: {
            product: { include: { images: true } },
            variant: true,
          },
        });
      }
    } catch (error) {
      if (inventoryId && reservationReference) {
        await stockService.releaseStock({
          inventoryId,
          quantity,
          reason: 'Annulation ajout panier',
          reference: `${reservationReference}_ROLLBACK`,
        }, actor);
      }
      throw error;
    }

    // Recharger le panier complet
    const updatedCart = isGuest
      ? await this.getOrCreateGuestCart(sessionId!)
      : await this.getOrCreateUserCart(userId!);

    const itemsAvailability = new Map<string, AvailabilityCheckResult>();
    for (const item of updatedCart.items) {
      const avail = await this.checkStockAvailability(
        item.productId,
        item.variantId || undefined,
        item.quantity,
        updatedCart.userId ? item.reservedQuantity : 0
      );
      itemsAvailability.set(`${item.productId}:${item.variantId || 'none'}`, avail);
    }

    const cartDto = toCartDto(updatedCart, itemsAvailability);

    // Événement
    cartEventEmitter.itemAdded({
      cartId: cart.id,
      userId: isGuest ? null : userId,
      sessionId: isGuest ? sessionId : null,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      productId,
      productReference: product.reference,
      productName: product.name,
      variantId,
      variantName: variant?.name,
      variantSku: variant?.sku,
      quantity,
      itemCount: cartDto.itemCount,
      subtotal: cartDto.subtotal,
      total: cartDto.total,
    });

    if (inventoryId && reservationReference) {
        cartEventEmitter.reservationCreated({
          cartId: cart.id,
          userId: isGuest ? null : userId,
          sessionId: isGuest ? sessionId : null,
          actorId: actor.id,
          actorRole: actor.role as any,
          actorName: `${actor.firstName} ${actor.lastName}`,
          inventoryId,
          productId,
          productReference: product.reference,
          productName: product.name,
          variantId,
          variantName: variant?.name,
          variantSku: variant?.sku,
          quantity,
          reservationId: reservationReference,
        });
    }

    return {
      success: true,
      cart: cartDto,
      message: existingItem ? 'Quantité mise à jour' : 'Article ajouté au panier',
    };
  }

  /**
   * Met à jour la quantité d'un article
   */
  async updateCartItem(
    itemId: string,
    input: UpdateCartItemInput,
    userId: string | null,
    sessionId: string | null,
    actor: { id: string; role: string; firstName: string; lastName: string }
  ): Promise<CartOperationResult> {
    const { quantity } = input;

    if (!userId && !sessionId) {
      throw new AppError('Identifiant utilisateur ou session requis', 400, 'CART_IDENTIFIER_REQUIRED');
    }

    const isGuest = !userId;
    const cart = isGuest
      ? await this.getOrCreateGuestCart(sessionId!)
      : await this.getOrCreateUserCart(userId!);

    // Trouver l'article dans le panier
    const cartItem = await prisma.cartItem.findFirst({
      where: {
        id: itemId,
        cartId: cart.id,
      },
      include: {
        product: { include: { images: true } },
        variant: true,
      },
    });

    if (!cartItem) {
      throw new AppError('Article non trouvé dans le panier', 404, 'CART_ITEM_NOT_FOUND');
    }

    const previousQuantity = cartItem.quantity;

    if (quantity === 0) {
      // Supprimer l'article
      return this.removeCartItem(itemId, userId, sessionId, actor);
    }

    // Vérifier la disponibilité du produit
    const productCheck = await this.checkProductAvailable(cartItem.productId, cartItem.variantId || undefined);
    if (!productCheck.available) {
      throw new AppError(productCheck.message!, 400, 'PRODUCT_NOT_AVAILABLE');
    }

    const quantityDiff = quantity - previousQuantity;
    const reservationDiff = isGuest ? 0 : quantity - cartItem.reservedQuantity;
    if (quantity > 999) {
      throw new AppError('La quantité maximale par article est de 999', 400, 'CART_QUANTITY_LIMIT');
    }

    if (isGuest) {
      const availability = await this.checkStockAvailability(
        cartItem.productId,
        cartItem.variantId || undefined,
        quantity
      );
      if (!availability.isAvailable) {
        throw new AppError(availability.message || 'Stock insuffisant', 400, 'INSUFFICIENT_STOCK');
      }
    } else if (reservationDiff > 0) {
      const availability = await this.checkStockAvailability(
        cartItem.productId,
        cartItem.variantId || undefined,
        reservationDiff
      );
      if (!availability.isAvailable) {
        throw new AppError(availability.message || 'Stock insuffisant', 400, 'INSUFFICIENT_STOCK');
      }
    }

    const inventory = !isGuest
      ? await prisma.inventory.findFirst({
        where: { productId: cartItem.productId, variantId: cartItem.variantId },
      })
      : null;
    if (!isGuest && !inventory) {
      throw new AppError('Produit non géré en stock', 400, 'PRODUCT_NOT_INVENTORY');
    }
    const adjustmentReference = this.reservationReference(cart.id, itemId, 'ADJUST');
    let reservationAdjusted = false;
    if (inventory && reservationDiff > 0) {
      await stockService.reserveStock({
        inventoryId: inventory.id,
        quantity: reservationDiff,
        reason: 'Ajustement réservation panier',
        reference: adjustmentReference,
      }, actor);
      reservationAdjusted = true;
    } else if (inventory && reservationDiff < 0) {
      await stockService.releaseStock({
        inventoryId: inventory.id,
        quantity: Math.abs(reservationDiff),
        reason: 'Ajustement réservation panier',
        reference: adjustmentReference,
      }, actor);
      reservationAdjusted = true;
    }

    try {
      const updated = await prisma.cartItem.updateMany({
        where: {
          id: itemId,
          cartId: cart.id,
          quantity: cartItem.quantity,
          reservedQuantity: cartItem.reservedQuantity,
          updatedAt: cartItem.updatedAt,
        },
        data: { quantity, reservedQuantity: isGuest ? 0 : quantity },
      });
      if (updated.count !== 1) {
        throw new AppError(
          'Le panier a été modifié simultanément. Réessayez.',
          409,
          'CART_ITEM_CHANGED'
        );
      }
    } catch (error) {
      if (inventory && reservationAdjusted) {
        const compensate = reservationDiff > 0
          ? stockService.releaseStock({
            inventoryId: inventory.id,
            quantity: reservationDiff,
            reason: 'Annulation ajustement panier',
            reference: `${adjustmentReference}_ROLLBACK`,
          }, actor)
          : stockService.reserveStock({
            inventoryId: inventory.id,
            quantity: Math.abs(reservationDiff),
            reason: 'Annulation ajustement panier',
            reference: `${adjustmentReference}_ROLLBACK`,
          }, actor);
        await compensate;
      }
      throw error;
    }

    if (inventory && reservationAdjusted) {
      const eventPayload = {
        cartId: cart.id,
        userId,
        sessionId: null,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        inventoryId: inventory.id,
        productId: cartItem.productId,
        productReference: cartItem.product.reference,
        productName: cartItem.product.name,
        variantId: cartItem.variantId || undefined,
        variantName: cartItem.variant?.name,
        variantSku: cartItem.variant?.sku,
        quantity: Math.abs(reservationDiff),
        reservationId: adjustmentReference,
      };
      if (reservationDiff > 0) {
        cartEventEmitter.reservationCreated(eventPayload);
      } else {
        cartEventEmitter.reservationReleased(eventPayload);
      }
    }

    // Recharger le panier
    const updatedCart = isGuest
      ? await this.getOrCreateGuestCart(sessionId!)
      : await this.getOrCreateUserCart(userId!);

    const itemsAvailability = new Map<string, AvailabilityCheckResult>();
    for (const item of updatedCart.items) {
      const avail = await this.checkStockAvailability(
        item.productId,
        item.variantId || undefined,
        item.quantity,
        updatedCart.userId ? item.reservedQuantity : 0
      );
      itemsAvailability.set(`${item.productId}:${item.variantId || 'none'}`, avail);
    }

    const cartDto = toCartDto(updatedCart, itemsAvailability);

    // Événement
    cartEventEmitter.itemUpdated({
      cartId: cart.id,
      userId: isGuest ? null : userId,
      sessionId: isGuest ? sessionId : null,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      productId: cartItem.productId,
      productReference: cartItem.product.reference,
      productName: cartItem.product.name,
      variantId: cartItem.variantId || undefined,
      variantName: cartItem.variant?.name,
      variantSku: cartItem.variant?.sku,
      quantity,
      previousQuantity,
      itemCount: cartDto.itemCount,
      subtotal: cartDto.subtotal,
      total: cartDto.total,
    });

    return {
      success: true,
      cart: cartDto,
      message: 'Quantité mise à jour',
    };
  }

  /**
   * Supprime un article du panier
   */
  async removeCartItem(
    itemId: string,
    userId: string | null,
    sessionId: string | null,
    actor: { id: string; role: string; firstName: string; lastName: string }
  ): Promise<CartOperationResult> {
    if (!userId && !sessionId) {
      throw new AppError('Identifiant utilisateur ou session requis', 400, 'CART_IDENTIFIER_REQUIRED');
    }

    const isGuest = !userId;
    const cart = isGuest
      ? await this.getOrCreateGuestCart(sessionId!)
      : await this.getOrCreateUserCart(userId!);

    // Trouver l'article
    const cartItem = await prisma.cartItem.findFirst({
      where: {
        id: itemId,
        cartId: cart.id,
      },
      include: {
        product: { include: { images: true } },
        variant: true,
      },
    });

    if (!cartItem) {
      throw new AppError('Article non trouvé dans le panier', 404, 'CART_ITEM_NOT_FOUND');
    }

    const inventory = !isGuest
      ? await prisma.inventory.findFirst({
        where: { productId: cartItem.productId, variantId: cartItem.variantId },
      })
      : null;
    const reservationReference = this.reservationReference(cart.id, itemId, 'REMOVE');
    if (inventory && cartItem.reservedQuantity > 0) {
      await stockService.releaseStock({
        inventoryId: inventory.id,
        quantity: cartItem.reservedQuantity,
        reason: 'Suppression article panier',
        reference: reservationReference,
      }, actor);
    }

    try {
      const deleted = await prisma.cartItem.deleteMany({
        where: {
          id: itemId,
          cartId: cart.id,
          reservedQuantity: cartItem.reservedQuantity,
          updatedAt: cartItem.updatedAt,
        },
      });
      if (deleted.count !== 1) {
        throw new AppError(
          'Le panier a été modifié simultanément. Réessayez.',
          409,
          'CART_ITEM_CHANGED'
        );
      }
    } catch (error) {
      if (inventory && cartItem.reservedQuantity > 0) {
        await stockService.reserveStock({
          inventoryId: inventory.id,
          quantity: cartItem.reservedQuantity,
          reason: 'Annulation suppression panier',
          reference: `${reservationReference}_ROLLBACK`,
        }, actor);
      }
      throw error;
    }

    if (inventory && cartItem.reservedQuantity > 0) {
      cartEventEmitter.reservationReleased({
        cartId: cart.id,
        userId,
        sessionId: null,
        actorId: actor.id,
        actorRole: actor.role as any,
        actorName: `${actor.firstName} ${actor.lastName}`,
        inventoryId: inventory.id,
        productId: cartItem.productId,
        productReference: cartItem.product.reference,
        productName: cartItem.product.name,
        variantId: cartItem.variantId || undefined,
        variantName: cartItem.variant?.name,
        variantSku: cartItem.variant?.sku,
        quantity: cartItem.reservedQuantity,
        reservationId: reservationReference,
      });
    }

    // Recharger le panier
    const updatedCart = isGuest
      ? await this.getOrCreateGuestCart(sessionId!)
      : await this.getOrCreateUserCart(userId!);

    const itemsAvailability = new Map<string, AvailabilityCheckResult>();
    for (const item of updatedCart.items) {
      const avail = await this.checkStockAvailability(
        item.productId,
        item.variantId || undefined,
        item.quantity,
        updatedCart.userId ? item.reservedQuantity : 0
      );
      itemsAvailability.set(`${item.productId}:${item.variantId || 'none'}`, avail);
    }

    const cartDto = toCartDto(updatedCart, itemsAvailability);

    // Événement
    cartEventEmitter.itemRemoved({
      cartId: cart.id,
      userId: isGuest ? null : userId,
      sessionId: isGuest ? sessionId : null,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      productId: cartItem.productId,
      productReference: cartItem.product.reference,
      productName: cartItem.product.name,
      variantId: cartItem.variantId || undefined,
      variantName: cartItem.variant?.name,
      variantSku: cartItem.variant?.sku,
      quantity: cartItem.quantity,
      itemCount: cartDto.itemCount,
      subtotal: cartDto.subtotal,
      total: cartDto.total,
    });

    return {
      success: true,
      cart: cartDto,
      message: 'Article supprimé du panier',
    };
  }

  /**
   * Vide complètement le panier
   */
  async clearCart(
    userId: string | null,
    sessionId: string | null,
    actor: { id: string; role: string; firstName: string; lastName: string }
  ): Promise<CartOperationResult> {
    if (!userId && !sessionId) {
      throw new AppError('Identifiant utilisateur ou session requis', 400, 'CART_IDENTIFIER_REQUIRED');
    }

    const isGuest = !userId;
    const cart = isGuest
      ? await this.getOrCreateGuestCart(sessionId!)
      : await this.getOrCreateUserCart(userId!);

    // Récupérer tous les articles pour libérer les réservations
    const items = await prisma.cartItem.findMany({
      where: { cartId: cart.id },
      include: { product: true, variant: true },
    });

    const releasedReservations: Array<{ inventoryId: string; quantity: number; reference: string }> = [];
    if (!isGuest) {
      try {
        for (const item of items) {
          const inventory = await prisma.inventory.findFirst({
            where: { productId: item.productId, variantId: item.variantId },
          });
          if (!inventory || item.reservedQuantity <= 0) continue;

          const reference = this.reservationReference(cart.id, item.id, 'CLEAR');
          await stockService.releaseStock({
            inventoryId: inventory.id,
            quantity: item.reservedQuantity,
            reason: 'Vidage panier',
            reference,
          }, actor);
          releasedReservations.push({
            inventoryId: inventory.id,
            quantity: item.reservedQuantity,
            reference,
          });
        }
      } catch (error) {
        for (const reservation of releasedReservations) {
          await stockService.reserveStock({
            inventoryId: reservation.inventoryId,
            quantity: reservation.quantity,
            reason: 'Annulation vidage panier',
            reference: `${reservation.reference}_ROLLBACK`,
          }, actor);
        }
        throw error;
      }
    }

    try {
      await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    } catch (error) {
      for (const reservation of releasedReservations) {
        await stockService.reserveStock({
          inventoryId: reservation.inventoryId,
          quantity: reservation.quantity,
          reason: 'Annulation vidage panier',
          reference: `${reservation.reference}_ROLLBACK`,
        }, actor);
      }
      throw error;
    }

    // Recharger le panier (vide)
    const updatedCart = isGuest
      ? await this.getOrCreateGuestCart(sessionId!)
      : await this.getOrCreateUserCart(userId!);

    const cartDto = toCartDto(updatedCart, new Map());

    // Événement
    cartEventEmitter.cartCleared({
      cartId: cart.id,
      userId: isGuest ? null : userId,
      sessionId: isGuest ? sessionId : null,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      itemCount: items.length,
    });

    return {
      success: true,
      cart: cartDto,
      message: 'Panier vidé',
    };
  }

  /**
   * Fusionne un panier invité avec un panier utilisateur (après connexion)
   */
  async mergeCarts(
    input: MergeCartsInput,
    userId: string,
    actor: { id: string; role: string; firstName: string; lastName: string }
  ): Promise<MergeCartsResult> {
    const guestSessionId = input.guestSessionId;
    const [guestCart, userCart] = await Promise.all([
      guestSessionId
        ? prisma.cart.findUnique({
          where: { sessionId: guestSessionId },
          include: { items: { include: { product: { include: { images: true } }, variant: true } } },
        })
        : Promise.resolve(null),
      this.getOrCreateUserCart(userId),
    ]);

    if (!guestCart || guestCart.items.length === 0) {
      if (guestCart) {
        await prisma.cart.delete({ where: { id: guestCart.id } });
      }
      const itemsAvailability = new Map<string, AvailabilityCheckResult>();
      for (const item of userCart.items) {
        const avail = await this.checkStockAvailability(
          item.productId,
          item.variantId || undefined,
          item.quantity,
          item.quantity
        );
        itemsAvailability.set(`${item.productId}:${item.variantId || 'none'}`, avail);
      }
      const cartDto = toCartDto(userCart, itemsAvailability);

      return {
        success: true,
        cart: cartDto,
        conflicts: [],
        message: 'Aucun panier invité à fusionner',
        guestCartRemaining: false,
      };
    }

    const conflicts: MergeConflict[] = [];
    for (const guestItem of guestCart.items) {
      const existingItem = userCart.items.find(
        item => item.productId === guestItem.productId && item.variantId === guestItem.variantId
      );

      const productCheck = await this.checkProductAvailable(
        guestItem.productId,
        guestItem.variantId || undefined
      );
      if (!productCheck.available) {
        conflicts.push({
          productId: guestItem.productId,
          variantId: guestItem.variantId,
          guestQuantity: guestItem.quantity,
          userQuantity: existingItem?.quantity || 0,
          mergedQuantity: existingItem?.quantity || 0,
          stockAvailable: false,
        });
        continue;
      }

      const availability = await this.checkStockAvailability(
        guestItem.productId,
        guestItem.variantId || undefined,
        guestItem.quantity
      );
      const quantityToMerge = Math.min(guestItem.quantity, availability.availableQuantity);
      if (quantityToMerge === 0) {
        conflicts.push({
          productId: guestItem.productId,
          variantId: guestItem.variantId,
          guestQuantity: guestItem.quantity,
          userQuantity: existingItem?.quantity || 0,
          mergedQuantity: existingItem?.quantity || 0,
          stockAvailable: false,
        });
        continue;
      }

      const inventory = await prisma.inventory.findFirst({
        where: { productId: guestItem.productId, variantId: guestItem.variantId },
      });
      if (!inventory) {
        conflicts.push({
          productId: guestItem.productId,
          variantId: guestItem.variantId,
          guestQuantity: guestItem.quantity,
          userQuantity: existingItem?.quantity || 0,
          mergedQuantity: existingItem?.quantity || 0,
          stockAvailable: false,
        });
        continue;
      }

      const reference = this.reservationReference(userCart.id, guestItem.id, 'MERGE');
      await stockService.reserveStock({
        inventoryId: inventory.id,
        quantity: quantityToMerge,
        reason: 'Fusion panier invité',
        reference,
      }, actor);

      try {
        const mergedQuantity = (existingItem?.quantity || 0) + quantityToMerge;
        if (existingItem) {
          await prisma.cartItem.update({
            where: { id: existingItem.id },
            data: {
              quantity: mergedQuantity,
              reservedQuantity: existingItem.reservedQuantity + quantityToMerge,
              unitPrice: guestItem.unitPrice,
            },
          });
        } else {
          await prisma.cartItem.create({
            data: {
              cartId: userCart.id,
              productId: guestItem.productId,
              variantId: guestItem.variantId,
              quantity: quantityToMerge,
              reservedQuantity: quantityToMerge,
              unitPrice: guestItem.unitPrice,
            },
          });
        }

        if (quantityToMerge === guestItem.quantity) {
          await prisma.cartItem.delete({ where: { id: guestItem.id } });
        } else {
          await prisma.cartItem.update({
            where: { id: guestItem.id },
            data: { quantity: guestItem.quantity - quantityToMerge },
          });
        }

        if (quantityToMerge < guestItem.quantity || existingItem) {
          conflicts.push({
            productId: guestItem.productId,
            variantId: guestItem.variantId,
            guestQuantity: guestItem.quantity,
            userQuantity: existingItem?.quantity || 0,
            mergedQuantity,
            stockAvailable: true,
          });
        }
      } catch (error) {
        await stockService.releaseStock({
          inventoryId: inventory.id,
          quantity: quantityToMerge,
          reason: 'Annulation fusion panier',
          reference: `${reference}_ROLLBACK`,
        }, actor);
        throw error;
      }
    }

    const remainingItems = await prisma.cartItem.count({ where: { cartId: guestCart.id } });
    if (remainingItems === 0) {
      await prisma.cart.delete({ where: { id: guestCart.id } });
    }

    // Recharger le panier utilisateur fusionné
    const mergedCart = await this.getOrCreateUserCart(userId);

    const itemsAvailability = new Map<string, AvailabilityCheckResult>();
    for (const item of mergedCart.items) {
      const avail = await this.checkStockAvailability(
        item.productId,
        item.variantId || undefined,
        item.quantity,
        item.quantity
      );
      itemsAvailability.set(`${item.productId}:${item.variantId || 'none'}`, avail);
    }

    const cartDto = toCartDto(mergedCart, itemsAvailability);

    // Événement
    cartEventEmitter.cartMerged({
      cartId: mergedCart.id,
      userId,
      sessionId: null,
      actorId: actor.id,
      actorRole: actor.role as any,
      actorName: `${actor.firstName} ${actor.lastName}`,
      itemCount: cartDto.itemCount,
      subtotal: cartDto.subtotal,
      total: cartDto.total,
      mergeConflicts: conflicts,
    });

    return {
      success: true,
      cart: cartDto,
      conflicts,
      message: conflicts.length > 0
        ? 'Certains articles nécessitent une vérification de disponibilité.'
        : 'Paniers fusionnés avec succès',
      guestCartRemaining: remainingItems > 0,
    };
  }

  /**
   * Vérifie la disponibilité d'une liste d'articles (pour validation avant commande)
   */
  async checkAvailability(
    input: CheckAvailabilityInput,
    actor: { id: string; role: string; firstName: string; lastName: string }
  ): Promise<AvailabilityCheckResult[]> {
    const results: AvailabilityCheckResult[] = [];

    for (const item of input.items) {
      const availability = await this.checkStockAvailability(item.productId, item.variantId, item.quantity);
      results.push(availability);
    }

    return results;
  }

  /**
   * Libère les réservations inactives et supprime les paniers invités expirés.
   */
  async cleanupExpiredCarts(): Promise<{ deleted: number; releasedReservations: number }> {
    const now = new Date();
    const reservationCutoff = new Date(
      now.getTime() - RESERVATION_EXPIRY_MINUTES * 60 * 1000
    );
    const guestCartCutoff = new Date(
      now.getTime() - GUEST_CART_EXPIRY_DAYS * 24 * 60 * 60 * 1000
    );

    return prisma.$transaction(async tx => {
      let releasedReservations = 0;
      const expiredReservations = await tx.cartItem.findMany({
        where: {
          reservedQuantity: { gt: 0 },
          updatedAt: { lt: reservationCutoff },
        },
        orderBy: [{ cartId: 'asc' }, { id: 'asc' }],
      });

      for (const item of expiredReservations) {
        const claimed = await tx.cartItem.updateMany({
          where: {
            id: item.id,
            reservedQuantity: item.reservedQuantity,
            updatedAt: item.updatedAt,
          },
          data: { reservedQuantity: 0 },
        });
        if (claimed.count === 0) continue;

        const inventory = await tx.inventory.findFirst({
          where: { productId: item.productId, variantId: item.variantId },
        });
        if (!inventory) {
          throw new AppError(
            `Inventaire introuvable pour la réservation expirée de l'article ${item.id}`,
            409,
            'EXPIRED_RESERVATION_INVENTORY_NOT_FOUND'
          );
        }

        const released = await tx.inventory.updateMany({
          where: { id: inventory.id, reservedQty: { gte: item.reservedQuantity } },
          data: { reservedQty: { decrement: item.reservedQuantity } },
        });
        if (released.count !== 1) {
          throw new AppError(
            `Réservation de stock incohérente pour l'article ${item.id}`,
            409,
            'EXPIRED_RESERVATION_MISMATCH'
          );
        }

        await tx.stockMovement.create({
          data: {
            inventoryId: inventory.id,
            type: 'RELEASE',
            quantity: item.reservedQuantity,
            reason: 'Expiration de la réservation du panier',
            reference: this.reservationReference(item.cartId, item.id, 'EXPIRE'),
            performedById: null,
          },
        });
        releasedReservations += item.reservedQuantity;
      }

      const expiredGuestCarts = await tx.cart.deleteMany({
        where: {
          sessionId: { not: null },
          updatedAt: { lt: guestCartCutoff },
        },
      });

      return {
        deleted: expiredGuestCarts.count,
        releasedReservations,
      };
    });
  }

  // ============================================
  // Admin / Back-office
  // ============================================

  /**
   * Liste tous les paniers (admin)
   */
  async listCarts(filters: CartFilters, pagination: PaginationParams): Promise<PaginatedResult<CartDto>> {
    const { page, limit } = pagination;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (filters.userId) where.userId = filters.userId;
    if (filters.sessionId) where.sessionId = filters.sessionId;
    if (filters.isEmpty !== undefined) {
      if (filters.isEmpty) {
        where.items = { none: {} };
      } else {
        where.items = { some: {} };
      }
    }

    const orderBy: any = {};
    orderBy[filters.sortBy || 'updatedAt'] = filters.sortOrder || 'desc';

    const [carts, total] = await Promise.all([
      prisma.cart.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          items: {
            include: {
              product: { include: { images: true } },
              variant: true,
            },
          },
        },
      }),
      prisma.cart.count({ where }),
    ]);

    const itemsAvailability = new Map<string, AvailabilityCheckResult>();
    for (const cart of carts) {
      for (const item of cart.items) {
        const avail = await this.checkStockAvailability(
          item.productId,
          item.variantId || undefined,
          item.quantity,
          cart.userId ? item.reservedQuantity : 0
        );
        itemsAvailability.set(`${item.productId}:${item.variantId || 'none'}`, avail);
      }
    }

    return {
      data: carts.map(cart => toCartDto(cart, itemsAvailability)),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /**
   * Récupère un panier par ID (admin)
   */
  async getCartById(cartId: string): Promise<CartDto | null> {
    const cart = await prisma.cart.findUnique({
      where: { id: cartId },
      include: {
        items: {
          include: {
            product: { include: { images: true } },
            variant: true,
          },
        },
      },
    });

    if (!cart) return null;

    const itemsAvailability = new Map<string, AvailabilityCheckResult>();
    for (const item of cart.items) {
      const avail = await this.checkStockAvailability(
        item.productId,
        item.variantId || undefined,
        item.quantity,
        cart.userId ? item.reservedQuantity : 0
      );
      itemsAvailability.set(`${item.productId}:${item.variantId || 'none'}`, avail);
    }

    return toCartDto(cart, itemsAvailability);
  }
}

export const cartService = new CartService();

// Re-exporter les helpers de conversion
import { toCartItemDto, toCartDto } from './cart.types';