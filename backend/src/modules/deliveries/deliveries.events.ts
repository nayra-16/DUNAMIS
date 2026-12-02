/**
 * Deliveries Events
 *
 * These events are emitted for other modules to react to delivery updates.
 */

export enum DeliveryEventType {
  DELIVERY_CREATED = 'delivery.created',
  DELIVERY_UPDATED = 'delivery.updated',
  DELIVERY_ASSIGNED = 'delivery.assigned',
  DELIVERY_STATUS_CHANGED = 'delivery.status_changed',
  DELIVERY_ATTEMPT_CREATED = 'delivery.attempt_created',
  DELIVERY_CONFIRMED = 'delivery.confirmed',
  DELIVERY_FAILED = 'delivery.failed',
  DELIVERY_RESCHEDULED = 'delivery.rescheduled',
  DELIVERY_CANCELLED = 'delivery.cancelled',
}

export interface DeliveryEventPayload {
  deliveryId: string;
  packageId: string;
  trackingNumber: string;
  orderId: string;
  orderReference: string;
  agentId: string;
  timestamp: Date;
  metadata?: Record<string, unknown>;
}

export interface DeliveryCreated extends DeliveryEventPayload {
  type: DeliveryEventType.DELIVERY_CREATED;
  agentName: string;
  address: {
    line1: string;
    city: string;
    commune: string;
  };
  scheduledAt: Date | null;
}

export interface DeliveryUpdated extends DeliveryEventPayload {
  type: DeliveryEventType.DELIVERY_UPDATED;
  changes: Record<string, { old: unknown; new: unknown }>;
}

export interface DeliveryAssigned extends DeliveryEventPayload {
  type: DeliveryEventType.DELIVERY_ASSIGNED;
  previousAgentId: string | null;
  newAgentId: string;
  newAgentName: string;
}

export interface DeliveryStatusChanged extends DeliveryEventPayload {
  type: DeliveryEventType.DELIVERY_STATUS_CHANGED;
  previousStatus: string;
  newStatus: string;
  gpsLatitude?: number;
  gpsLongitude?: number;
  notes?: string;
}

export interface DeliveryAttemptCreated extends DeliveryEventPayload {
  type: DeliveryEventType.DELIVERY_ATTEMPT_CREATED;
  attemptId: string;
  attemptStatus: string;
  gpsLatitude?: number;
  gpsLongitude?: number;
  notes?: string;
}

export interface DeliveryConfirmed extends DeliveryEventPayload {
  type: DeliveryEventType.DELIVERY_CONFIRMED;
  proofPhoto?: string;
  proofSignature?: string;
  gpsLatitude?: number;
  gpsLongitude?: number;
  notes?: string;
}

export interface DeliveryFailed extends DeliveryEventPayload {
  type: DeliveryEventType.DELIVERY_FAILED;
  failureReason: string;
  gpsLatitude?: number;
  gpsLongitude?: number;
  notes?: string;
}

export interface DeliveryRescheduled extends DeliveryEventPayload {
  type: DeliveryEventType.DELIVERY_RESCHEDULED;
  previousScheduledAt: Date | null;
  newScheduledAt: Date;
  reason?: string;
}

export interface DeliveryCancelled extends DeliveryEventPayload {
  type: DeliveryEventType.DELIVERY_CANCELLED;
  reason?: string;
}

// Event factory functions
export function createDeliveryCreatedEvent(
  payload: Omit<DeliveryCreated, 'type' | 'timestamp'>
): DeliveryCreated {
  return {
    ...payload,
    type: DeliveryEventType.DELIVERY_CREATED,
    timestamp: new Date(),
  };
}

export function createDeliveryUpdatedEvent(
  payload: Omit<DeliveryUpdated, 'type' | 'timestamp'>
): DeliveryUpdated {
  return {
    ...payload,
    type: DeliveryEventType.DELIVERY_UPDATED,
    timestamp: new Date(),
  };
}

export function createDeliveryAssignedEvent(
  payload: Omit<DeliveryAssigned, 'type' | 'timestamp'>
): DeliveryAssigned {
  return {
    ...payload,
    type: DeliveryEventType.DELIVERY_ASSIGNED,
    timestamp: new Date(),
  };
}

export function createDeliveryStatusChangedEvent(
  payload: Omit<DeliveryStatusChanged, 'type' | 'timestamp'>
): DeliveryStatusChanged {
  return {
    ...payload,
    type: DeliveryEventType.DELIVERY_STATUS_CHANGED,
    timestamp: new Date(),
  };
}

export function createDeliveryAttemptCreatedEvent(
  payload: Omit<DeliveryAttemptCreated, 'type' | 'timestamp'>
): DeliveryAttemptCreated {
  return {
    ...payload,
    type: DeliveryEventType.DELIVERY_ATTEMPT_CREATED,
    timestamp: new Date(),
  };
}

export function createDeliveryConfirmedEvent(
  payload: Omit<DeliveryConfirmed, 'type' | 'timestamp'>
): DeliveryConfirmed {
  return {
    ...payload,
    type: DeliveryEventType.DELIVERY_CONFIRMED,
    timestamp: new Date(),
  };
}

export function createDeliveryFailedEvent(
  payload: Omit<DeliveryFailed, 'type' | 'timestamp'>
): DeliveryFailed {
  return {
    ...payload,
    type: DeliveryEventType.DELIVERY_FAILED,
    timestamp: new Date(),
  };
}

export function createDeliveryRescheduledEvent(
  payload: Omit<DeliveryRescheduled, 'type' | 'timestamp'>
): DeliveryRescheduled {
  return {
    ...payload,
    type: DeliveryEventType.DELIVERY_RESCHEDULED,
    timestamp: new Date(),
  };
}

export function createDeliveryCancelledEvent(
  payload: Omit<DeliveryCancelled, 'type' | 'timestamp'>
): DeliveryCancelled {
  return {
    ...payload,
    type: DeliveryEventType.DELIVERY_CANCELLED,
    timestamp: new Date(),
  };
}

// Type guard for checking event types
export function isDeliveryEvent(event: unknown): event is DeliveryEventPayload {
  return (
    typeof event === 'object' &&
    event !== null &&
    'type' in event &&
    typeof (event as Record<string, unknown>).type === 'string' &&
    Object.values(DeliveryEventType).includes((event as Record<string, unknown>).type as DeliveryEventType)
  );
}