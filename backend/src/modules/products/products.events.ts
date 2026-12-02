import crypto from 'crypto';
import { Role, NotificationChannel } from '@prisma/client';
import { ProductStatusValue } from './products.types';

/**
 * Système d'événements pour le module PRODUITS
 * Préparé pour intégration future avec le module NOTIFICATIONS
 */

// ============================================
// Types d'événements
// ============================================

export enum ProductEventType {
  // Catégories
  CATEGORY_CREATED = 'category.created',
  CATEGORY_UPDATED = 'category.updated',
  CATEGORY_DELETED = 'category.deleted',
  CATEGORY_ACTIVATED = 'category.activated',
  CATEGORY_DEACTIVATED = 'category.deactivated',

  // Produits
  PRODUCT_CREATED = 'product.created',
  PRODUCT_UPDATED = 'product.updated',
  PRODUCT_DELETED = 'product.deleted',
  PRODUCT_PUBLISHED = 'product.published',
  PRODUCT_ARCHIVED = 'product.archived',
  PRODUCT_STATUS_CHANGED = 'product.status_changed',
  PRODUCT_FEATURED = 'product.featured',
  PRODUCT_UNFEATURED = 'product.unfeatured',
  PRODUCT_PRICE_CHANGED = 'product.price_changed',
  PRODUCT_PROMO_STARTED = 'product.promo_started',
  PRODUCT_PROMO_ENDED = 'product.promo_ended',
  PRODUCT_STOCK_LOW = 'product.stock_low',
  PRODUCT_STOCK_OUT = 'product.stock_out',

  // Images
  IMAGE_ADDED = 'product.image_added',
  IMAGE_UPDATED = 'product.image_updated',
  IMAGE_DELETED = 'product.image_deleted',
  IMAGE_REORDERED = 'product.image_reordered',
  IMAGE_PRIMARY_CHANGED = 'product.image_primary_changed',

  // Variantes
  VARIANT_CREATED = 'product.variant_created',
  VARIANT_UPDATED = 'product.variant_updated',
  VARIANT_DELETED = 'product.variant_deleted',

  // Caractéristiques
  CHARACTERISTIC_CREATED = 'product.characteristic_created',
  CHARACTERISTIC_UPDATED = 'product.characteristic_updated',
  CHARACTERISTIC_DELETED = 'product.characteristic_deleted',
}

// ============================================
// Priorités
// ============================================

export type EventPriority = 'low' | 'normal' | 'high' | 'urgent';

const EVENT_PRIORITY: Record<ProductEventType, EventPriority> = {
  // Catégories
  [ProductEventType.CATEGORY_CREATED]: 'normal',
  [ProductEventType.CATEGORY_UPDATED]: 'low',
  [ProductEventType.CATEGORY_DELETED]: 'high',
  [ProductEventType.CATEGORY_ACTIVATED]: 'normal',
  [ProductEventType.CATEGORY_DEACTIVATED]: 'normal',

  // Produits
  [ProductEventType.PRODUCT_CREATED]: 'normal',
  [ProductEventType.PRODUCT_UPDATED]: 'low',
  [ProductEventType.PRODUCT_DELETED]: 'high',
  [ProductEventType.PRODUCT_PUBLISHED]: 'high',
  [ProductEventType.PRODUCT_ARCHIVED]: 'high',
  [ProductEventType.PRODUCT_STATUS_CHANGED]: 'high',
  [ProductEventType.PRODUCT_FEATURED]: 'normal',
  [ProductEventType.PRODUCT_UNFEATURED]: 'low',
  [ProductEventType.PRODUCT_PRICE_CHANGED]: 'high',
  [ProductEventType.PRODUCT_PROMO_STARTED]: 'normal',
  [ProductEventType.PRODUCT_PROMO_ENDED]: 'normal',
  [ProductEventType.PRODUCT_STOCK_LOW]: 'urgent',
  [ProductEventType.PRODUCT_STOCK_OUT]: 'urgent',

  // Images
  [ProductEventType.IMAGE_ADDED]: 'low',
  [ProductEventType.IMAGE_UPDATED]: 'low',
  [ProductEventType.IMAGE_DELETED]: 'normal',
  [ProductEventType.IMAGE_REORDERED]: 'low',
  [ProductEventType.IMAGE_PRIMARY_CHANGED]: 'low',

  // Variantes
  [ProductEventType.VARIANT_CREATED]: 'normal',
  [ProductEventType.VARIANT_UPDATED]: 'low',
  [ProductEventType.VARIANT_DELETED]: 'normal',

  // Caractéristiques
  [ProductEventType.CHARACTERISTIC_CREATED]: 'low',
  [ProductEventType.CHARACTERISTIC_UPDATED]: 'low',
  [ProductEventType.CHARACTERISTIC_DELETED]: 'low',
};

// ============================================
// Canaux suggérés par événement
// ============================================

const EVENT_CHANNELS: Record<ProductEventType, NotificationChannel[]> = {
  // Catégories
  [ProductEventType.CATEGORY_CREATED]: [NotificationChannel.IN_APP],
  [ProductEventType.CATEGORY_UPDATED]: [NotificationChannel.IN_APP],
  [ProductEventType.CATEGORY_DELETED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
  [ProductEventType.CATEGORY_ACTIVATED]: [NotificationChannel.IN_APP],
  [ProductEventType.CATEGORY_DEACTIVATED]: [NotificationChannel.IN_APP],

  // Produits
  [ProductEventType.PRODUCT_CREATED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
  [ProductEventType.PRODUCT_UPDATED]: [NotificationChannel.IN_APP],
  [ProductEventType.PRODUCT_DELETED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
  [ProductEventType.PRODUCT_PUBLISHED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL, NotificationChannel.WHATSAPP],
  [ProductEventType.PRODUCT_ARCHIVED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
  [ProductEventType.PRODUCT_STATUS_CHANGED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
  [ProductEventType.PRODUCT_FEATURED]: [NotificationChannel.IN_APP],
  [ProductEventType.PRODUCT_UNFEATURED]: [NotificationChannel.IN_APP],
  [ProductEventType.PRODUCT_PRICE_CHANGED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL, NotificationChannel.SMS],
  [ProductEventType.PRODUCT_PROMO_STARTED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL, NotificationChannel.WHATSAPP, NotificationChannel.SMS],
  [ProductEventType.PRODUCT_PROMO_ENDED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
  [ProductEventType.PRODUCT_STOCK_LOW]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL, NotificationChannel.SMS],
  [ProductEventType.PRODUCT_STOCK_OUT]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL, NotificationChannel.SMS, NotificationChannel.WHATSAPP],

  // Images
  [ProductEventType.IMAGE_ADDED]: [NotificationChannel.IN_APP],
  [ProductEventType.IMAGE_UPDATED]: [NotificationChannel.IN_APP],
  [ProductEventType.IMAGE_DELETED]: [NotificationChannel.IN_APP],
  [ProductEventType.IMAGE_REORDERED]: [NotificationChannel.IN_APP],
  [ProductEventType.IMAGE_PRIMARY_CHANGED]: [NotificationChannel.IN_APP],

  // Variantes
  [ProductEventType.VARIANT_CREATED]: [NotificationChannel.IN_APP],
  [ProductEventType.VARIANT_UPDATED]: [NotificationChannel.IN_APP],
  [ProductEventType.VARIANT_DELETED]: [NotificationChannel.IN_APP],

  // Caractéristiques
  [ProductEventType.CHARACTERISTIC_CREATED]: [NotificationChannel.IN_APP],
  [ProductEventType.CHARACTERISTIC_UPDATED]: [NotificationChannel.IN_APP],
  [ProductEventType.CHARACTERISTIC_DELETED]: [NotificationChannel.IN_APP],
};

// ============================================
// Payload d'événement
// ============================================

export interface ProductEventPayload {
  // Métadonnées événement
  eventId: string;
  type: ProductEventType;
  timestamp: Date;

  // Entité concernée
  entityType: 'category' | 'product' | 'image' | 'variant' | 'characteristic';
  entityId: string;

  // Acteur (qui a fait l'action)
  actorId: string;
  actorRole: Role;
  actorName?: string;

  // Données spécifiques
  data: {
    // Catégorie
    categoryName?: string;
    categorySlug?: string;
    parentCategoryId?: string;

    // Produit
    productReference?: string;
    productName?: string;
    productSlug?: string;
    oldStatus?: ProductStatusValue;
    newStatus?: ProductStatusValue;
    oldPrice?: number;
    newPrice?: number;
    oldPromoPrice?: number;
    newPromoPrice?: number;
    categoryId?: string;
    supplierId?: string;

    // Image
    imageId?: string;
    imageUrl?: string;
    isPrimary?: boolean;
    sortOrder?: number;

    // Variante
    variantId?: string;
    variantName?: string;
    variantValue?: string;
    variantSku?: string;
    priceAdjustment?: number;
    stock?: number;

    // Caractéristique
    characteristicId?: string;
    characteristicName?: string;
    characteristicValue?: string;

    // Métadonnées contextuelles
    ipAddress?: string;
    userAgent?: string;
    endpoint?: string;
    metadata?: Record<string, unknown>;
  };

  // Pour le module NOTIFICATIONS futur
  suggestedChannels: NotificationChannel[];
  priority: EventPriority;

  // Contexte additionnel pour le template de notification
  notificationContext?: {
    productReference?: string;
    productName?: string;
    categoryName?: string;
    actorFirstName?: string;
    actorLastName?: string;
    oldPrice?: number;
    newPrice?: number;
    discountPercent?: number;
  };
}

// ============================================
// Émetteur d'événements (Simple EventEmitter)
// ============================================

type EventListener = (payload: ProductEventPayload) => void | Promise<void>;

class ProductEventEmitter {
  private listeners: Map<ProductEventType, EventListener[]> = new Map();
  private globalListeners: EventListener[] = [];

  /**
   * Émet un événement
   */
  emit(payload: ProductEventPayload): void {
    // Log pour debug / audit
    console.log(`📢 [ProductEvent] ${payload.type}`, {
      eventId: payload.eventId,
      entityType: payload.entityType,
      entityId: payload.entityId,
      actorId: payload.actorId,
      actorRole: payload.actorRole,
      priority: payload.priority,
    });

    // Listeners spécifiques au type
    const typeListeners = this.listeners.get(payload.type) || [];
    for (const listener of typeListeners) {
      try {
        listener(payload);
      } catch (error) {
        console.error(`❌ Erreur listener ${payload.type}:`, error);
      }
    }

    // Listeners globaux
    for (const listener of this.globalListeners) {
      try {
        listener(payload);
      } catch (error) {
        console.error('❌ Erreur listener global:', error);
      }
    }
  }

  /**
   * S'abonner à un type d'événement spécifique
   */
  on(type: ProductEventType, listener: EventListener): () => void {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, []);
    }
    this.listeners.get(type)!.push(listener);

    // Retourner fonction de désabonnement
    return () => {
      const arr = this.listeners.get(type);
      if (arr) {
        const index = arr.indexOf(listener);
        if (index > -1) arr.splice(index, 1);
      }
    };
  }

  /**
   * S'abonner à tous les événements
   */
  onAny(listener: EventListener): () => void {
    this.globalListeners.push(listener);
    return () => {
      const index = this.globalListeners.indexOf(listener);
      if (index > -1) this.globalListeners.splice(index, 1);
    };
  }

  /**
   * Créer et émettre un événement standardisé
   */
  createAndEmit(
    type: ProductEventType,
    data: {
      entityId: string;
      entityType: 'category' | 'product' | 'image' | 'variant' | 'characteristic';
      actorId: string;
      actorRole: Role;
      actorName?: string;
      // Catégorie
      categoryName?: string;
      categorySlug?: string;
      parentCategoryId?: string;
      // Produit
      productReference?: string;
      productName?: string;
      productSlug?: string;
      oldStatus?: ProductStatusValue;
      newStatus?: ProductStatusValue;
      oldPrice?: number;
      newPrice?: number;
      oldPromoPrice?: number;
      newPromoPrice?: number;
      categoryId?: string;
      supplierId?: string;
      // Image
      imageId?: string;
      imageUrl?: string;
      isPrimary?: boolean;
      sortOrder?: number;
      // Variante
      variantId?: string;
      variantName?: string;
      variantValue?: string;
      variantSku?: string;
      priceAdjustment?: number;
      stock?: number;
      // Caractéristique
      characteristicId?: string;
      characteristicName?: string;
      characteristicValue?: string;
      // Contexte
      ipAddress?: string;
      userAgent?: string;
      endpoint?: string;
      metadata?: Record<string, unknown>;
    }
  ): ProductEventPayload {
    const payload: ProductEventPayload = {
      eventId: crypto.randomUUID(),
      type,
      timestamp: new Date(),
      entityId: data.entityId,
      entityType: data.entityType,
      actorId: data.actorId,
      actorRole: data.actorRole,
      actorName: data.actorName,
      data: {
        categoryName: data.categoryName,
        categorySlug: data.categorySlug,
        parentCategoryId: data.parentCategoryId,
        productReference: data.productReference,
        productName: data.productName,
        productSlug: data.productSlug,
        oldStatus: data.oldStatus,
        newStatus: data.newStatus,
        oldPrice: data.oldPrice,
        newPrice: data.newPrice,
        oldPromoPrice: data.oldPromoPrice,
        newPromoPrice: data.newPromoPrice,
        categoryId: data.categoryId,
        supplierId: data.supplierId,
        imageId: data.imageId,
        imageUrl: data.imageUrl,
        isPrimary: data.isPrimary,
        sortOrder: data.sortOrder,
        variantId: data.variantId,
        variantName: data.variantName,
        variantValue: data.variantValue,
        variantSku: data.variantSku,
        priceAdjustment: data.priceAdjustment,
        stock: data.stock,
        characteristicId: data.characteristicId,
        characteristicName: data.characteristicName,
        characteristicValue: data.characteristicValue,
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
        categoryName: data.categoryName,
        actorFirstName: data.actorName?.split(' ')[0],
        actorLastName: data.actorName?.split(' ').slice(1).join(' '),
        oldPrice: data.oldPrice,
        newPrice: data.newPrice,
        discountPercent: data.oldPrice && data.newPrice && data.oldPrice > data.newPrice
          ? Math.round(((data.oldPrice - data.newPrice) / data.oldPrice) * 100)
          : undefined,
      },
    };

    this.emit(payload);
    return payload;
  }
}

// Singleton
export const productEventEmitter = new ProductEventEmitter();

// ============================================
// Helpers pour émissions courantes
// ============================================

export const ProductEvents = {
  // Catégories
  categoryCreated(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    categoryName: string;
    categorySlug: string;
    parentCategoryId?: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return productEventEmitter.createAndEmit(ProductEventType.CATEGORY_CREATED, {
      ...data,
      entityType: 'category',
    });
  },

  categoryUpdated(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    categoryName: string;
    categorySlug?: string;
    metadata?: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return productEventEmitter.createAndEmit(ProductEventType.CATEGORY_UPDATED, {
      ...data,
      entityType: 'category',
    });
  },

  categoryDeleted(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    categoryName: string;
    reason?: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return productEventEmitter.createAndEmit(ProductEventType.CATEGORY_DELETED, {
      ...data,
      entityType: 'category',
    });
  },

  categoryActivated(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    categoryName: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return productEventEmitter.createAndEmit(ProductEventType.CATEGORY_ACTIVATED, {
      ...data,
      entityType: 'category',
    });
  },

  categoryDeactivated(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    categoryName: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return productEventEmitter.createAndEmit(ProductEventType.CATEGORY_DEACTIVATED, {
      ...data,
      entityType: 'category',
    });
  },

  // Produits
  productCreated(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productReference: string;
    productName: string;
    productSlug: string;
    categoryId: string;
    categoryName: string;
    basePrice: number;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return productEventEmitter.createAndEmit(ProductEventType.PRODUCT_CREATED, {
      ...data,
      entityType: 'product',
    });
  },

  productUpdated(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productReference: string;
    productName: string;
    metadata?: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return productEventEmitter.createAndEmit(ProductEventType.PRODUCT_UPDATED, {
      ...data,
      entityType: 'product',
    });
  },

  productDeleted(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productReference: string;
    productName: string;
    reason?: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return productEventEmitter.createAndEmit(ProductEventType.PRODUCT_DELETED, {
      ...data,
      entityType: 'product',
    });
  },

  productStatusChanged(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productReference: string;
    productName: string;
    oldStatus: ProductStatusValue;
    newStatus: ProductStatusValue;
    reason?: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    const type = data.newStatus === 'PUBLISHED'
      ? ProductEventType.PRODUCT_PUBLISHED
      : data.newStatus === 'ARCHIVED'
        ? ProductEventType.PRODUCT_ARCHIVED
        : ProductEventType.PRODUCT_STATUS_CHANGED;

    return productEventEmitter.createAndEmit(type, {
      ...data,
      entityType: 'product',
    });
  },

  productPriceChanged(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productReference: string;
    productName: string;
    oldPrice: number;
    newPrice: number;
    oldPromoPrice?: number;
    newPromoPrice?: number;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return productEventEmitter.createAndEmit(ProductEventType.PRODUCT_PRICE_CHANGED, {
      ...data,
      entityType: 'product',
    });
  },

  productPromoStarted(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productReference: string;
    productName: string;
    promoPrice: number;
    promoEndAt?: Date;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return productEventEmitter.createAndEmit(ProductEventType.PRODUCT_PROMO_STARTED, {
      ...data,
      entityType: 'product',
    });
  },

  productPromoEnded(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productReference: string;
    productName: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return productEventEmitter.createAndEmit(ProductEventType.PRODUCT_PROMO_ENDED, {
      ...data,
      entityType: 'product',
    });
  },

  productFeatured(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productReference: string;
    productName: string;
    isFeatured: boolean;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return productEventEmitter.createAndEmit(
      data.isFeatured ? ProductEventType.PRODUCT_FEATURED : ProductEventType.PRODUCT_UNFEATURED,
      { ...data, entityType: 'product' }
    );
  },

  // Images
  imageAdded(data: {
    entityId: string; // imageId
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productId: string;
    productReference: string;
    productName: string;
    imageUrl: string;
    isPrimary: boolean;
    sortOrder: number;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return productEventEmitter.createAndEmit(ProductEventType.IMAGE_ADDED, {
      ...data,
      entityType: 'image',
    });
  },

  imageUpdated(data: {
    entityId: string; // imageId
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productId: string;
    productReference: string;
    imageUrl?: string;
    isPrimary?: boolean;
    sortOrder?: number;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return productEventEmitter.createAndEmit(ProductEventType.IMAGE_UPDATED, {
      ...data,
      entityType: 'image',
    });
  },

  imageDeleted(data: {
    entityId: string; // imageId
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productId: string;
    productReference: string;
    imageUrl: string;
    wasPrimary: boolean;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return productEventEmitter.createAndEmit(ProductEventType.IMAGE_DELETED, {
      ...data,
      entityType: 'image',
    });
  },

  imagesReordered(data: {
    entityId: string; // productId
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productReference: string;
    images: Array<{ id: string; sortOrder: number }>;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return productEventEmitter.createAndEmit(ProductEventType.IMAGE_REORDERED, {
      ...data,
      entityType: 'image',
    });
  },

  imagePrimaryChanged(data: {
    entityId: string; // new primary imageId
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productId: string;
    productReference: string;
    oldPrimaryImageId?: string;
    newPrimaryImageId: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return productEventEmitter.createAndEmit(ProductEventType.IMAGE_PRIMARY_CHANGED, {
      ...data,
      entityType: 'image',
    });
  },

  // Variantes
  variantCreated(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productId: string;
    productReference: string;
    productName: string;
    variantName: string;
    variantValue: string;
    variantSku: string;
    priceAdjustment: number;
    stock: number;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return productEventEmitter.createAndEmit(ProductEventType.VARIANT_CREATED, {
      ...data,
      entityType: 'variant',
    });
  },

  variantUpdated(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productId: string;
    productReference: string;
    variantName: string;
    variantValue: string;
    variantSku: string;
    metadata?: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return productEventEmitter.createAndEmit(ProductEventType.VARIANT_UPDATED, {
      ...data,
      entityType: 'variant',
    });
  },

  variantDeleted(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productId: string;
    productReference: string;
    variantName: string;
    variantValue: string;
    variantSku: string;
    reason?: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return productEventEmitter.createAndEmit(ProductEventType.VARIANT_DELETED, {
      ...data,
      entityType: 'variant',
    });
  },

  // Caractéristiques
  characteristicCreated(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productId: string;
    productReference: string;
    characteristicName: string;
    characteristicValue: string;
    group?: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return productEventEmitter.createAndEmit(ProductEventType.CHARACTERISTIC_CREATED, {
      ...data,
      entityType: 'characteristic',
    });
  },

  characteristicUpdated(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productId: string;
    productReference: string;
    characteristicName: string;
    characteristicValue: string;
    metadata?: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return productEventEmitter.createAndEmit(ProductEventType.CHARACTERISTIC_UPDATED, {
      ...data,
      entityType: 'characteristic',
    });
  },

  characteristicDeleted(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productId: string;
    productReference: string;
    characteristicName: string;
    characteristicValue: string;
    reason?: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return productEventEmitter.createAndEmit(ProductEventType.CHARACTERISTIC_DELETED, {
      ...data,
      entityType: 'characteristic',
    });
  },
};