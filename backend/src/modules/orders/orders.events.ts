/**
 * Order Events
 *
 * These events are emitted for other modules to react to order lifecycle changes.
 * They follow the event-driven pattern used in the application.
 */

export enum OrderEventType {
  ORDER_CREATED = 'order.created',
  ORDER_CONFIRMED = 'order.confirmed',
  ORDER_PAID = 'order.paid',
  ORDER_PREPARING = 'order.preparing',
  ORDER_SHIPPED = 'order.shipped',
  ORDER_IN_TRANSIT = 'order.in_transit',
  ORDER_AT_RELAY = 'order.at_relay',
  ORDER_OUT_FOR_DELIVERY = 'order.out_for_delivery',
  ORDER_DELIVERED = 'order.delivered',
  ORDER_CANCELLED = 'order.cancelled',
  ORDER_REFUNDED = 'order.refunded',
  ORDER_FAILED_DELIVERY = 'order.failed_delivery',
  ORDER_RETURNED = 'order.returned',
  ORDER_STATUS_CHANGED = 'order.status_changed',
}

export interface OrderEventPayload {
  orderId: string;
  reference: string;
  userId: string;
  status: string;
  previousStatus?: string;
  total: number;
  items: Array<{
    productId: string;
    variantId: string | null;
    quantity: number;
    unitPrice: number;
  }>;
  deliveryType: string;
  deliveryAddressId?: string;
  relayPointId?: string;
  timestamp: Date;
  metadata?: Record<string, unknown>;
}

export interface OrderCreatedEvent extends OrderEventPayload {
  type: OrderEventType.ORDER_CREATED;
}

export interface OrderStatusChangedEvent extends OrderEventPayload {
  type: OrderEventType.ORDER_STATUS_CHANGED;
  previousStatus: string;
}

export interface OrderPaidEvent extends OrderEventPayload {
  type: OrderEventType.ORDER_PAID;
  paymentId: string;
  paymentProvider: string;
}

export interface OrderCancelledEvent extends OrderEventPayload {
  type: OrderEventType.ORDER_CANCELLED;
  cancelReason: string;
  cancelledBy: string;
}

// Event factory functions
export function createOrderCreatedEvent(payload: Omit<OrderCreatedEvent, 'type' | 'timestamp'>): OrderCreatedEvent {
  return {
    ...payload,
    type: OrderEventType.ORDER_CREATED,
    timestamp: new Date(),
  };
}

export function createOrderStatusChangedEvent(
  payload: Omit<OrderStatusChangedEvent, 'type' | 'timestamp'>
): OrderStatusChangedEvent {
  return {
    ...payload,
    type: OrderEventType.ORDER_STATUS_CHANGED,
    timestamp: new Date(),
  };
}

export function createOrderPaidEvent(
  payload: Omit<OrderPaidEvent, 'type' | 'timestamp'>
): OrderPaidEvent {
  return {
    ...payload,
    type: OrderEventType.ORDER_PAID,
    timestamp: new Date(),
  };
}

export function createOrderCancelledEvent(
  payload: Omit<OrderCancelledEvent, 'type' | 'timestamp'>
): OrderCancelledEvent {
  return {
    ...payload,
    type: OrderEventType.ORDER_CANCELLED,
    timestamp: new Date(),
  };
}

// Type guard for checking event types
export function isOrderEvent(event: unknown): event is OrderEventPayload {
  return (
    typeof event === 'object' &&
    event !== null &&
    'type' in event &&
    typeof (event as Record<string, unknown>).type === 'string' &&
    Object.values(OrderEventType).includes((event as Record<string, unknown>).type as OrderEventType)
  );
}