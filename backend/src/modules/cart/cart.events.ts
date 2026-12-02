import crypto from 'crypto';
import { Role, NotificationChannel } from '@prisma/client';

/**
 * Système d'événements pour le module PANIER (CART)
 * Préparé pour intégration future avec le module NOTIFICATIONS
 */

// ============================================
// Types d'événements
// ============================================

export enum CartEventType {
  // Opérations panier
  CART_CREATED = 'cart.created',
  CART_VIEWED = 'cart.viewed',
  CART_CLEARED = 'cart.cleared',
  CART_EXPIRED = 'cart.expired',
  CART_MERGED = 'cart.merged',

  // Opérations articles
  ITEM_ADDED = 'cart.item_added',
  ITEM_UPDATED = 'cart.item_updated',
  ITEM_REMOVED = 'cart.item_removed',

  // Disponibilité
  STOCK_CHECK_FAILED = 'cart.stock_check_failed',
  ITEM_UNAVAILABLE = 'cart.item_unavailable',
  RESERVATION_CREATED = 'cart.reservation_created',
  RESERVATION_RELEASED = 'cart.reservation_released',
  RESERVATION_EXPIRED = 'cart.reservation_expired',
}

// ============================================
// Priorités
// ============================================

export type EventPriority = 'low' | 'normal' | 'high' | 'urgent';

const EVENT_PRIORITY: { [key in CartEventType]: EventPriority } = {
  [CartEventType.CART_CREATED]: 'low',
  [CartEventType.CART_VIEWED]: 'low',
  [CartEventType.CART_CLEARED]: 'normal',
  [CartEventType.CART_EXPIRED]: 'normal',
  [CartEventType.CART_MERGED]: 'normal',
  [CartEventType.ITEM_ADDED]: 'normal',
  [CartEventType.ITEM_UPDATED]: 'normal',
  [CartEventType.ITEM_REMOVED]: 'normal',
  [CartEventType.STOCK_CHECK_FAILED]: 'high',
  [CartEventType.ITEM_UNAVAILABLE]: 'high',
  [CartEventType.RESERVATION_CREATED]: 'high',
  [CartEventType.RESERVATION_RELEASED]: 'normal',
  [CartEventType.RESERVATION_EXPIRED]: 'high',
};

// ============================================
// Canaux suggérés par événement
// ============================================

const EVENT_CHANNELS: { [key in CartEventType]: NotificationChannel[] } = {
  [CartEventType.CART_CREATED]: [NotificationChannel.IN_APP],
  [CartEventType.CART_VIEWED]: [NotificationChannel.IN_APP],
  [CartEventType.CART_CLEARED]: [NotificationChannel.IN_APP],
  [CartEventType.CART_EXPIRED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
  [CartEventType.CART_MERGED]: [NotificationChannel.IN_APP],
  [CartEventType.ITEM_ADDED]: [NotificationChannel.IN_APP],
  [CartEventType.ITEM_UPDATED]: [NotificationChannel.IN_APP],
  [CartEventType.ITEM_REMOVED]: [NotificationChannel.IN_APP],
  [CartEventType.STOCK_CHECK_FAILED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
  [CartEventType.ITEM_UNAVAILABLE]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL, NotificationChannel.SMS],
  [CartEventType.RESERVATION_CREATED]: [NotificationChannel.IN_APP],
  [CartEventType.RESERVATION_RELEASED]: [NotificationChannel.IN_APP],
  [CartEventType.RESERVATION_EXPIRED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
};

// ============================================
// Payload d'événement
// ============================================

export interface CartEventPayload {
  // Métadonnées événement
  eventId: string;
  type: CartEventType;
  timestamp: Date;

  // Panier concerné
  cartId: string;
  userId: string | null;
  sessionId: string | null;

  // Acteur
  actorId: string;
  actorRole: Role;
  actorName?: string;

  // Données spécifiques
  data: {
    // Article
    productId?: string;
    productReference?: string;
    productName?: string;
    variantId?: string;
    variantName?: string;
    variantSku?: string;
    quantity?: number;
    previousQuantity?: number;

    // Panier
    itemCount?: number;
    subtotal?: number;
    total?: number;

    // Stock / Réservation
    availableQuantity?: number;
    stockMessage?: string;
    inventoryId?: string;
    reservationId?: string;

    // Fusion
    mergeConflicts?: Array<{
      productId: string;
      variantId: string | null;
      guestQuantity: number;
      userQuantity: number;
      mergedQuantity: number;
    }>;

    // Contexte
    ipAddress?: string;
    userAgent?: string;
    endpoint?: string;
    metadata?: Record<string, unknown>;
  };

  // Canaux suggérés pour notification
  suggestedChannels: NotificationChannel[];

  // Priorité
  priority: EventPriority;

  // Contexte pour notification (pour templates)
  notificationContext: {
    productReference?: string;
    productName?: string;
    variantSku?: string;
    quantity?: number;
    cartTotal?: number;
    itemCount?: number;
  };
}

// ============================================
// Émetteur d'événements
// ============================================

class CartEventEmitter {
  private listeners: Map<CartEventType, Array<(payload: CartEventPayload) => Promise<void>>> = new Map();

  /**
   * S'abonner à un type d'événement
   */
  on(type: CartEventType, listener: (payload: CartEventPayload) => Promise<void>): void {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, []);
    }
    this.listeners.get(type)!.push(listener);
  }

  /**
   * Se désabonner d'un type d'événement
   */
  off(type: CartEventType, listener: (payload: CartEventPayload) => Promise<void>): void {
    const listeners = this.listeners.get(type);
    if (listeners) {
      const index = listeners.indexOf(listener);
      if (index > -1) {
        listeners.splice(index, 1);
      }
    }
  }

  /**
   * Émettre un événement
   */
  async emit(payload: CartEventPayload): Promise<void> {
    const listeners = this.listeners.get(payload.type) || [];
    await Promise.all(listeners.map(listener => listener(payload).catch(err => {
      console.error(`Erreur listener événement ${payload.type}:`, err);
    })));
  }

  /**
   * Créer et émettre un événement standardisé
   */
  createAndEmit(
    type: CartEventType,
    data: {
      cartId: string;
      userId: string | null;
      sessionId: string | null;
      actorId: string;
      actorRole: Role;
      actorName?: string;
      // Article
      productId?: string;
      productReference?: string;
      productName?: string;
      variantId?: string;
      variantName?: string;
      variantSku?: string;
      quantity?: number;
      previousQuantity?: number;
      // Panier
      itemCount?: number;
      subtotal?: number;
      total?: number;
      // Stock / Réservation
      availableQuantity?: number;
      stockMessage?: string;
      inventoryId?: string;
      reservationId?: string;
      // Fusion
      mergeConflicts?: Array<{
        productId: string;
        variantId: string | null;
        guestQuantity: number;
        userQuantity: number;
        mergedQuantity: number;
      }>;
      // Contexte
      ipAddress?: string;
      userAgent?: string;
      endpoint?: string;
      metadata?: Record<string, unknown>;
    }
  ): CartEventPayload {
    const payload: CartEventPayload = {
      eventId: crypto.randomUUID(),
      type,
      timestamp: new Date(),
      cartId: data.cartId,
      userId: data.userId,
      sessionId: data.sessionId,
      actorId: data.actorId,
      actorRole: data.actorRole,
      actorName: data.actorName,
      data: {
        productId: data.productId,
        productReference: data.productReference,
        productName: data.productName,
        variantId: data.variantId,
        variantName: data.variantName,
        variantSku: data.variantSku,
        quantity: data.quantity,
        previousQuantity: data.previousQuantity,
        itemCount: data.itemCount,
        subtotal: data.subtotal,
        total: data.total,
        availableQuantity: data.availableQuantity,
        stockMessage: data.stockMessage,
        inventoryId: data.inventoryId,
        reservationId: data.reservationId,
        mergeConflicts: data.mergeConflicts,
        ipAddress: data.ipAddress,
        userAgent: data.userAgent,
        endpoint: data.endpoint,
        metadata: data.metadata,
      },
      suggestedChannels: EVENT_CHANNELS[type] || [NotificationChannel.IN_APP],
      priority: EVENT_PRIORITY[type] || 'normal',
      notificationContext: {
        productReference: data.productReference,
        productName: data.productName,
        variantSku: data.variantSku,
        quantity: data.quantity,
        cartTotal: data.total,
        itemCount: data.itemCount,
      },
    };

    // Émettre de manière asynchrone (non bloquant)
    this.emit(payload).catch(err => {
      console.error(`Erreur émission événement ${type}:`, err);
    });

    return payload;
  }

  // ============================================
  // Méthodes helpers pour événements courants
  // ============================================

  itemAdded(data: {
    cartId: string;
    userId: string | null;
    sessionId: string | null;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productId: string;
    productReference: string;
    productName: string;
    variantId?: string;
    variantName?: string;
    variantSku?: string;
    quantity: number;
    itemCount: number;
    subtotal: number;
    total: number;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return this.createAndEmit(CartEventType.ITEM_ADDED, data);
  }

  itemUpdated(data: {
    cartId: string;
    userId: string | null;
    sessionId: string | null;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productId: string;
    productReference: string;
    productName: string;
    variantId?: string;
    variantName?: string;
    variantSku?: string;
    quantity: number;
    previousQuantity: number;
    itemCount: number;
    subtotal: number;
    total: number;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return this.createAndEmit(CartEventType.ITEM_UPDATED, data);
  }

  itemRemoved(data: {
    cartId: string;
    userId: string | null;
    sessionId: string | null;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productId: string;
    productReference: string;
    productName: string;
    variantId?: string;
    variantName?: string;
    variantSku?: string;
    quantity: number;
    itemCount: number;
    subtotal: number;
    total: number;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return this.createAndEmit(CartEventType.ITEM_REMOVED, data);
  }

  cartCleared(data: {
    cartId: string;
    userId: string | null;
    sessionId: string | null;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    itemCount: number;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return this.createAndEmit(CartEventType.CART_CLEARED, data);
  }

  cartMerged(data: {
    cartId: string;
    userId: string | null;
    sessionId: string | null;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    itemCount: number;
    subtotal: number;
    total: number;
    mergeConflicts: Array<{
      productId: string;
      variantId: string | null;
      guestQuantity: number;
      userQuantity: number;
      mergedQuantity: number;
    }>;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return this.createAndEmit(CartEventType.CART_MERGED, data);
  }

  stockCheckFailed(data: {
    cartId: string;
    userId: string | null;
    sessionId: string | null;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productId: string;
    productReference: string;
    productName: string;
    variantId?: string;
    variantName?: string;
    variantSku?: string;
    requestedQuantity: number;
    availableQuantity: number;
    stockMessage: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return this.createAndEmit(CartEventType.STOCK_CHECK_FAILED, {
      ...data,
      quantity: data.requestedQuantity,
      availableQuantity: data.availableQuantity,
      stockMessage: data.stockMessage,
    });
  }

  itemUnavailable(data: {
    cartId: string;
    userId: string | null;
    sessionId: string | null;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productId: string;
    productReference: string;
    productName: string;
    variantId?: string;
    variantName?: string;
    variantSku?: string;
    requestedQuantity: number;
    availableQuantity: number;
    stockMessage: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return this.createAndEmit(CartEventType.ITEM_UNAVAILABLE, {
      ...data,
      quantity: data.requestedQuantity,
      availableQuantity: data.availableQuantity,
      stockMessage: data.stockMessage,
    });
  }

  reservationCreated(data: {
    cartId: string;
    userId: string | null;
    sessionId: string | null;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    inventoryId: string;
    productId: string;
    productReference: string;
    productName: string;
    variantId?: string;
    variantName?: string;
    variantSku?: string;
    quantity: number;
    reservationId: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return this.createAndEmit(CartEventType.RESERVATION_CREATED, data);
  }

  reservationReleased(data: {
    cartId: string;
    userId: string | null;
    sessionId: string | null;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    inventoryId: string;
    productId: string;
    productReference: string;
    productName: string;
    variantId?: string;
    variantName?: string;
    variantSku?: string;
    quantity: number;
    reservationId: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return this.createAndEmit(CartEventType.RESERVATION_RELEASED, data);
  }

  reservationExpired(data: {
    cartId: string;
    userId: string | null;
    sessionId: string | null;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    inventoryId: string;
    productId: string;
    productReference: string;
    productName: string;
    variantId?: string;
    variantName?: string;
    variantSku?: string;
    quantity: number;
    reservationId: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return this.createAndEmit(CartEventType.RESERVATION_EXPIRED, data);
  }
}

export const cartEventEmitter = new CartEventEmitter();

// Helper pour s'abonner aux événements cart dans le module notifications futur
export function subscribeToCartEvents(handler: (payload: CartEventPayload) => Promise<void>): void {
  Object.values(CartEventType).forEach(type => {
    cartEventEmitter.on(type, handler);
  });
}