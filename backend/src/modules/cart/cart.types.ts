import { Cart, CartItem, Product, ProductVariant, User } from '@prisma/client';
import { calculateCurrentUnitPrice } from '../../utils/pricing';

/**
 * Types et DTOs pour le module PANIER (CART)
 */

// ============================================
// Enums
// ============================================

export enum CartItemType {
  PRODUCT = 'PRODUCT',
  VARIANT = 'VARIANT',
}

// ============================================
// DTOs de base
// ============================================

export interface CartItemDto {
  id: string;
  productId: string;
  productReference: string;
  productName: string;
  productSlug: string;
  productSku: string;
  productImage?: string | null;
  variantId: string | null;
  variantName: string | null;
  variantValue: string | null;
  variantSku: string | null;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  isAvailable: boolean;
  availableQuantity: number;
  availabilityMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CartDto {
  id: string;
  userId: string | null;
  sessionId: string | null;
  items: CartItemDto[];
  itemCount: number;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  isEmpty: boolean;
  lastActivityAt: Date;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// ============================================
// Inputs pour les opérations
// ============================================

export interface AddToCartInput {
  productId: string;
  variantId?: string;
  quantity: number;
}

export interface UpdateCartItemInput {
  quantity: number;
}

export interface MergeCartsInput {
  guestSessionId?: string;
}

export interface CheckAvailabilityInput {
  items: Array<{
    productId: string;
    variantId?: string;
    quantity: number;
  }>;
}

// ============================================
// Résultats des opérations
// ============================================

export interface CartOperationResult {
  success: boolean;
  cart: CartDto;
  message?: string;
  warnings?: string[];
}

export interface AvailabilityCheckResult {
  isAvailable: boolean;
  availableQuantity: number;
  message: string | null;
}

// ============================================
// Filtres et pagination
// ============================================

export interface CartFilters {
  userId?: string;
  sessionId?: string;
  isEmpty?: boolean;
}

export interface PaginationParams {
  page: number;
  limit: number;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// ============================================
// Types pour la fusion de paniers
// ============================================

export interface MergeConflict {
  productId: string;
  variantId: string | null;
  guestQuantity: number;
  userQuantity: number;
  mergedQuantity: number;
  stockAvailable: boolean;
}

export interface MergeCartsResult {
  success: boolean;
  cart: CartDto;
  conflicts: MergeConflict[];
  message: string;
  guestCartRemaining: boolean;
}

// ============================================
// Helpers de conversion
// ============================================

export type CartWithRelations = Cart & {
  items: (CartItem & {
    product: Product & {
      images?: { url: string; isPrimary: boolean }[];
    };
    variant: ProductVariant | null;
  })[];
  user?: User | null;
};

export function toCartItemDto(
  item: CartItem & {
    product: Product & {
      images?: { url: string; isPrimary: boolean }[];
    };
    variant: ProductVariant | null;
  },
  availability: AvailabilityCheckResult,
  now: Date = new Date()
): CartItemDto {
  const primaryImage = item.product.images?.find(img => img.isPrimary);
  const unitPrice = Number(calculateCurrentUnitPrice(item.product, item.variant, now));

  return {
    id: item.id,
    productId: item.productId,
    productReference: item.product.reference,
    productName: item.product.name,
    productSlug: item.product.slug,
    productSku: item.product.sku,
    productImage: primaryImage?.url || null,
    variantId: item.variantId,
    variantName: item.variant?.name || null,
    variantValue: item.variant?.value || null,
    variantSku: item.variant?.sku || null,
    quantity: item.quantity,
    unitPrice,
    subtotal: unitPrice * item.quantity,
    isAvailable: availability.isAvailable,
    availableQuantity: availability.availableQuantity,
    availabilityMessage: availability.message,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

export function toCartDto(
  cart: CartWithRelations,
  itemsAvailability: Map<string, AvailabilityCheckResult>,
  now: Date = new Date()
): CartDto {
  const items = cart.items.map(item => {
    const key = `${item.productId}:${item.variantId || 'none'}`;
    return toCartItemDto(
      item,
      itemsAvailability.get(key) || { isAvailable: false, availableQuantity: 0, message: 'Non vérifié' },
      now
    );
  });

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);

  // Calcul de la date d'expiration (30 jours d'inactivité pour les paniers invités)
  const expiresAt = cart.userId ? null : new Date(cart.updatedAt.getTime() + 30 * 24 * 60 * 60 * 1000);

  return {
    id: cart.id,
    userId: cart.userId,
    sessionId: null,
    items,
    itemCount,
    subtotal,
    discount: 0, // À implémenter avec les promotions
    tax: 0, // À implémenter selon la TVA
    total: subtotal,
    isEmpty: items.length === 0,
    lastActivityAt: cart.updatedAt,
    expiresAt,
    createdAt: cart.createdAt,
    updatedAt: cart.updatedAt,
  };
}

// ============================================
// Types pour les événements panier
// ============================================

export interface CartEventPayload {
  cartId: string;
  userId: string | null;
  sessionId: string | null;
  action: 'ITEM_ADDED' | 'ITEM_UPDATED' | 'ITEM_REMOVED' | 'CART_CLEARED' | 'CART_MERGED' | 'CART_EXPIRED';
  item?: {
    productId: string;
    variantId: string | null;
    quantity: number;
    previousQuantity?: number;
  };
  timestamp: Date;
}