import crypto from 'crypto';
import { Role, NotificationChannel } from '@prisma/client';

/**
 * Système d'événements pour le module STOCK
 * Préparé pour intégration future avec le module NOTIFICATIONS
 */

// ============================================
// Types d'événements
// ============================================

export enum StockEventType {
  // Inventaire
  INVENTORY_CREATED = 'stock.inventory_created',
  INVENTORY_UPDATED = 'stock.inventory_updated',
  INVENTORY_DELETED = 'stock.inventory_deleted',

  // Mouvements
  STOCK_MOVEMENT_CREATED = 'stock.movement_created',
  STOCK_IN = 'stock.in',
  STOCK_OUT = 'stock.out',
  STOCK_RESERVED = 'stock.reserved',
  STOCK_RELEASED = 'stock.released',
  STOCK_ADJUSTED = 'stock.adjusted',
  STOCK_TRANSFERRED = 'stock.transferred',
  STOCK_RETURNED = 'stock.returned',

  // Alertes
  LOW_STOCK_ALERT = 'stock.low_stock_alert',
  OUT_OF_STOCK_ALERT = 'stock.out_of_stock_alert',
  OVERSTOCK_ALERT = 'stock.overstock_alert',

  // Inventaires physiques
  PHYSICAL_INVENTORY_STARTED = 'stock.physical_inventory_started',
  PHYSICAL_INVENTORY_COMPLETED = 'stock.physical_inventory_completed',
  PHYSICAL_INVENTORY_CANCELLED = 'stock.physical_inventory_cancelled',
  PHYSICAL_INVENTORY_ITEM_COUNTED = 'stock.physical_inventory_item_counted',
  PHYSICAL_INVENTORY_DISCREPANCY = 'stock.physical_inventory_discrepancy',

  // Import/Export
  STOCK_IMPORTED = 'stock.imported',
  STOCK_EXPORTED = 'stock.exported',
}

// ============================================
// Priorités
// ============================================

export type EventPriority = 'low' | 'normal' | 'high' | 'urgent';

const EVENT_PRIORITY: { [key in StockEventType]: EventPriority } = {
  [StockEventType.INVENTORY_CREATED]: 'normal',
  [StockEventType.INVENTORY_UPDATED]: 'low',
  [StockEventType.INVENTORY_DELETED]: 'high',
  [StockEventType.STOCK_MOVEMENT_CREATED]: 'normal',
  [StockEventType.STOCK_IN]: 'normal',
  [StockEventType.STOCK_OUT]: 'high',
  [StockEventType.STOCK_RESERVED]: 'normal',
  [StockEventType.STOCK_RELEASED]: 'low',
  [StockEventType.STOCK_ADJUSTED]: 'high',
  [StockEventType.STOCK_TRANSFERRED]: 'normal',
  [StockEventType.STOCK_RETURNED]: 'normal',
  [StockEventType.LOW_STOCK_ALERT]: 'high',
  [StockEventType.OUT_OF_STOCK_ALERT]: 'urgent',
  [StockEventType.OVERSTOCK_ALERT]: 'normal',
  [StockEventType.PHYSICAL_INVENTORY_STARTED]: 'normal',
  [StockEventType.PHYSICAL_INVENTORY_COMPLETED]: 'normal',
  [StockEventType.PHYSICAL_INVENTORY_CANCELLED]: 'normal',
  [StockEventType.PHYSICAL_INVENTORY_ITEM_COUNTED]: 'low',
  [StockEventType.PHYSICAL_INVENTORY_DISCREPANCY]: 'high',
  [StockEventType.STOCK_IMPORTED]: 'normal',
  [StockEventType.STOCK_EXPORTED]: 'low',
};

// ============================================
// Canaux suggérés par événement
// ============================================

const EVENT_CHANNELS: { [key in StockEventType]: NotificationChannel[] } = {
  [StockEventType.INVENTORY_CREATED]: [NotificationChannel.IN_APP],
  [StockEventType.INVENTORY_UPDATED]: [NotificationChannel.IN_APP],
  [StockEventType.INVENTORY_DELETED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
  [StockEventType.STOCK_MOVEMENT_CREATED]: [NotificationChannel.IN_APP],
  [StockEventType.STOCK_IN]: [NotificationChannel.IN_APP],
  [StockEventType.STOCK_OUT]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
  [StockEventType.STOCK_RESERVED]: [NotificationChannel.IN_APP],
  [StockEventType.STOCK_RELEASED]: [NotificationChannel.IN_APP],
  [StockEventType.STOCK_ADJUSTED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
  [StockEventType.STOCK_TRANSFERRED]: [NotificationChannel.IN_APP],
  [StockEventType.STOCK_RETURNED]: [NotificationChannel.IN_APP],
  [StockEventType.LOW_STOCK_ALERT]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL, NotificationChannel.SMS],
  [StockEventType.OUT_OF_STOCK_ALERT]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL, NotificationChannel.SMS, NotificationChannel.WHATSAPP],
  [StockEventType.OVERSTOCK_ALERT]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
  [StockEventType.PHYSICAL_INVENTORY_STARTED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
  [StockEventType.PHYSICAL_INVENTORY_COMPLETED]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
  [StockEventType.PHYSICAL_INVENTORY_CANCELLED]: [NotificationChannel.IN_APP],
  [StockEventType.PHYSICAL_INVENTORY_ITEM_COUNTED]: [NotificationChannel.IN_APP],
  [StockEventType.PHYSICAL_INVENTORY_DISCREPANCY]: [NotificationChannel.IN_APP, NotificationChannel.EMAIL, NotificationChannel.SMS],
  [StockEventType.STOCK_IMPORTED]: [NotificationChannel.IN_APP],
  [StockEventType.STOCK_EXPORTED]: [NotificationChannel.IN_APP],
};

// ============================================
// Payload d'événement
// ============================================

export interface StockEventPayload {
  // Métadonnées événement
  eventId: string;
  type: StockEventType;
  timestamp: Date;

  // Entité concernée
  entityType: 'inventory' | 'movement' | 'physical_inventory' | 'physical_inventory_item';
  entityId: string;

  // Acteur (qui a fait l'action)
  actorId: string;
  actorRole: Role;
  actorName?: string;

  // Données spécifiques
  data: {
    // Inventaire
    inventoryId?: string;
    productId?: string;
    productReference?: string;
    productName?: string;
    variantId?: string;
    variantName?: string;
    variantSku?: string;
    quantity?: number;
    previousQuantity?: number;
    newQuantity?: number;
    reservedQty?: number;
    availableQty?: number;
    minAlertQty?: number;
    maxStockQty?: number | null;
    location?: string;
    status?: string;

    // Mouvement
    movementId?: string;
    movementType?: string;
    movementQuantity?: number;
    movementReason?: string;
    movementReference?: string;

    // Alerte
    alertLevel?: 'WARNING' | 'CRITICAL';
    alertMessage?: string;

    // Inventaire physique
    physicalInventoryId?: string;
    physicalInventoryReference?: string;
    physicalInventoryStatus?: string;
    itemId?: string;
    systemQuantity?: number;
    countedQuantity?: number;
    discrepancy?: number;
    countedById?: string;
    countedByName?: string;

    // Import/Export
    importCount?: number;
    exportFormat?: string;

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
    alertLevel?: string;
    alertMessage?: string;
  };
}

// ============================================
// Émetteur d'événements
// ============================================

class StockEventEmitter {
  private listeners: Map<StockEventType, Array<(payload: StockEventPayload) => Promise<void>>> = new Map();

  /**
   * S'abonner à un type d'événement
   */
  on(type: StockEventType, listener: (payload: StockEventPayload) => Promise<void>): void {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, []);
    }
    this.listeners.get(type)!.push(listener);
  }

  /**
   * Se désabonner d'un type d'événement
   */
  off(type: StockEventType, listener: (payload: StockEventPayload) => Promise<void>): void {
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
  async emit(payload: StockEventPayload): Promise<void> {
    const listeners = this.listeners.get(payload.type) || [];
    await Promise.all(listeners.map(listener => listener(payload).catch(err => {
      console.error(`Erreur listener événement ${payload.type}:`, err);
    })));
  }

  /**
   * Créer et émettre un événement standardisé
   */
  createAndEmit(
    type: StockEventType,
    data: {
      entityId: string;
      entityType: 'inventory' | 'movement' | 'physical_inventory' | 'physical_inventory_item';
      actorId: string;
      actorRole: Role;
      actorName?: string;
      // Inventaire
      inventoryId?: string;
      productId?: string;
      productReference?: string;
      productName?: string;
      variantId?: string;
      variantName?: string;
      variantSku?: string;
      quantity?: number;
      previousQuantity?: number;
      newQuantity?: number;
      reservedQty?: number;
      availableQty?: number;
      minAlertQty?: number;
      maxStockQty?: number | null;
      location?: string;
      status?: string;
      // Mouvement
      movementId?: string;
      movementType?: string;
      movementQuantity?: number;
      movementReason?: string;
      movementReference?: string;
      // Alerte
      alertLevel?: 'WARNING' | 'CRITICAL';
      alertMessage?: string;
      // Inventaire physique
      physicalInventoryId?: string;
      physicalInventoryReference?: string;
      physicalInventoryStatus?: string;
      itemId?: string;
      systemQuantity?: number;
      countedQuantity?: number;
      discrepancy?: number;
      countedById?: string;
      countedByName?: string;
      // Import/Export
      importCount?: number;
      exportFormat?: string;
      // Contexte
      ipAddress?: string;
      userAgent?: string;
      endpoint?: string;
      metadata?: Record<string, unknown>;
    }
  ): StockEventPayload {
    const payload: StockEventPayload = {
      eventId: crypto.randomUUID(),
      type,
      timestamp: new Date(),
      entityId: data.entityId,
      entityType: data.entityType,
      actorId: data.actorId,
      actorRole: data.actorRole,
      actorName: data.actorName,
      data: {
        inventoryId: data.inventoryId,
        productId: data.productId,
        productReference: data.productReference,
        productName: data.productName,
        variantId: data.variantId,
        variantName: data.variantName,
        variantSku: data.variantSku,
        quantity: data.quantity,
        previousQuantity: data.previousQuantity,
        newQuantity: data.newQuantity,
        reservedQty: data.reservedQty,
        availableQty: data.availableQty,
        minAlertQty: data.minAlertQty,
        maxStockQty: data.maxStockQty,
        location: data.location,
        status: data.status,
        movementId: data.movementId,
        movementType: data.movementType,
        movementQuantity: data.movementQuantity,
        movementReason: data.movementReason,
        movementReference: data.movementReference,
        alertLevel: data.alertLevel,
        alertMessage: data.alertMessage,
        physicalInventoryId: data.physicalInventoryId,
        physicalInventoryReference: data.physicalInventoryReference,
        physicalInventoryStatus: data.physicalInventoryStatus,
        itemId: data.itemId,
        systemQuantity: data.systemQuantity,
        countedQuantity: data.countedQuantity,
        discrepancy: data.discrepancy,
        countedById: data.countedById,
        countedByName: data.countedByName,
        importCount: data.importCount,
        exportFormat: data.exportFormat,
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
        alertLevel: data.alertLevel,
        alertMessage: data.alertMessage,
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

  inventoryCreated(data: {
    entityId: string;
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
    minAlertQty: number;
    location?: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return this.createAndEmit(StockEventType.INVENTORY_CREATED, {
      ...data,
      entityType: 'inventory',
      status: 'OK',
    });
  }

  inventoryUpdated(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    productId: string;
    productReference: string;
    productName: string;
    changes: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return this.createAndEmit(StockEventType.INVENTORY_UPDATED, {
      ...data,
      entityType: 'inventory',
    });
  }

  stockMovement(data: {
    entityId: string;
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
    movementType: string;
    movementQuantity: number;
    movementReason?: string;
    movementReference?: string;
    quantity: number;
    reservedQty: number;
    availableQty: number;
    previousQuantity: number;
    newQuantity: number;
    status: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    const typeMap: Record<string, StockEventType> = {
      IN: StockEventType.STOCK_IN,
      OUT: StockEventType.STOCK_OUT,
      RESERVE: StockEventType.STOCK_RESERVED,
      RELEASE: StockEventType.STOCK_RELEASED,
      ADJUSTMENT: StockEventType.STOCK_ADJUSTED,
      TRANSFER_IN: StockEventType.STOCK_TRANSFERRED,
      TRANSFER_OUT: StockEventType.STOCK_TRANSFERRED,
      RETURN: StockEventType.STOCK_RETURNED,
    };

    const eventType = typeMap[data.movementType] || StockEventType.STOCK_MOVEMENT_CREATED;

    return this.createAndEmit(eventType, {
      ...data,
      entityType: 'movement',
      movementId: data.entityId,
    });
  }

  lowStockAlert(data: {
    entityId: string;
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
    availableQty: number;
    minAlertQty: number;
    alertLevel: 'WARNING' | 'CRITICAL';
    alertMessage: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    const eventType = data.alertLevel === 'CRITICAL'
      ? StockEventType.OUT_OF_STOCK_ALERT
      : StockEventType.LOW_STOCK_ALERT;

    return this.createAndEmit(eventType, {
      ...data,
      entityType: 'inventory',
    });
  }

  physicalInventoryStarted(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    physicalInventoryReference: string;
    totalItems: number;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return this.createAndEmit(StockEventType.PHYSICAL_INVENTORY_STARTED, {
      ...data,
      entityType: 'physical_inventory',
      physicalInventoryReference: data.physicalInventoryReference,
      physicalInventoryStatus: 'IN_PROGRESS',
    });
  }

  physicalInventoryCompleted(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    physicalInventoryReference: string;
    totalItems: number;
    countedItems: number;
    discrepancies: number;
    totalValue: number;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return this.createAndEmit(StockEventType.PHYSICAL_INVENTORY_COMPLETED, {
      ...data,
      entityType: 'physical_inventory',
      physicalInventoryReference: data.physicalInventoryReference,
      physicalInventoryStatus: 'COMPLETED',
    });
  }

  physicalInventoryItemCounted(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    physicalInventoryId: string;
    physicalInventoryReference: string;
    itemId: string;
    productReference: string;
    productName: string;
    variantSku?: string;
    systemQuantity: number;
    countedQuantity: number;
    discrepancy: number;
    countedById: string;
    countedByName: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    const eventType = data.discrepancy !== 0
      ? StockEventType.PHYSICAL_INVENTORY_DISCREPANCY
      : StockEventType.PHYSICAL_INVENTORY_ITEM_COUNTED;

    return this.createAndEmit(eventType, {
      ...data,
      entityType: 'physical_inventory_item',
    });
  }

  stockImported(data: {
    entityId: string;
    actorId: string;
    actorRole: Role;
    actorName?: string;
    importCount: number;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return this.createAndEmit(StockEventType.STOCK_IMPORTED, {
      ...data,
      entityType: 'inventory',
    });
  }
}

export const stockEventEmitter = new StockEventEmitter();

// Helper pour s'abonner aux événements stock dans le module notifications futur
export function subscribeToStockEvents(handler: (payload: StockEventPayload) => Promise<void>): void {
  Object.values(StockEventType).forEach(type => {
    stockEventEmitter.on(type, handler);
  });
}