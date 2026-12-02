/**
 * Tracking Events
 *
 * These events are emitted for other modules to react to tracking updates.
 */

export enum TrackingEventType {
  TRACKING_EVENT_CREATED = 'tracking.event_created',
  PACKAGE_STATUS_UPDATED = 'tracking.package_status_updated',
  SHIPMENT_CREATED = 'tracking.shipment_created',
  SHIPMENT_UPDATED = 'tracking.shipment_updated',
  PACKAGE_DELIVERED = 'tracking.package_delivered',
  DELIVERY_FAILED = 'tracking.delivery_failed',
  PACKAGE_READY_FOR_PICKUP = 'tracking.package_ready_for_pickup',
  PACKAGE_PICKED_UP = 'tracking.package_picked_up',
  PACKAGE_RETURNED = 'tracking.package_returned',
}

export interface TrackingEventPayload {
  orderId: string;
  orderReference: string;
  userId: string;
  packageId?: string;
  trackingNumber?: string;
  status: string;
  previousStatus?: string;
  location?: string;
  latitude?: number;
  longitude?: number;
  notes?: string;
  timestamp: Date;
  metadata?: Record<string, unknown>;
}

export interface TrackingEventCreated extends TrackingEventPayload {
  type: TrackingEventType.TRACKING_EVENT_CREATED;
}

export interface PackageStatusUpdated extends TrackingEventPayload {
  type: TrackingEventType.PACKAGE_STATUS_UPDATED;
  previousStatus: string;
}

export interface ShipmentCreated extends TrackingEventPayload {
  type: TrackingEventType.SHIPMENT_CREATED;
  carrier: string;
}

export interface PackageDelivered extends TrackingEventPayload {
  type: TrackingEventType.PACKAGE_DELIVERED;
  deliveryType: string;
  proofPhoto?: string;
  proofSignature?: string;
}

export interface DeliveryFailed extends TrackingEventPayload {
  type: TrackingEventType.DELIVERY_FAILED;
  failureReason: string;
  deliveryType: string;
}

// Event factory functions
export function createTrackingEventCreatedEvent(
  payload: Omit<TrackingEventCreated, 'type' | 'timestamp'>
): TrackingEventCreated {
  return {
    ...payload,
    type: TrackingEventType.TRACKING_EVENT_CREATED,
    timestamp: new Date(),
  };
}

export function createPackageStatusUpdatedEvent(
  payload: Omit<PackageStatusUpdated, 'type' | 'timestamp'>
): PackageStatusUpdated {
  return {
    ...payload,
    type: TrackingEventType.PACKAGE_STATUS_UPDATED,
    timestamp: new Date(),
  };
}

export function createShipmentCreatedEvent(
  payload: Omit<ShipmentCreated, 'type' | 'timestamp'>
): ShipmentCreated {
  return {
    ...payload,
    type: TrackingEventType.SHIPMENT_CREATED,
    timestamp: new Date(),
  };
}

export function createPackageDeliveredEvent(
  payload: Omit<PackageDelivered, 'type' | 'timestamp'>
): PackageDelivered {
  return {
    ...payload,
    type: TrackingEventType.PACKAGE_DELIVERED,
    timestamp: new Date(),
  };
}

export function createDeliveryFailedEvent(
  payload: Omit<DeliveryFailed, 'type' | 'timestamp'>
): DeliveryFailed {
  return {
    ...payload,
    type: TrackingEventType.DELIVERY_FAILED,
    timestamp: new Date(),
  };
}

// Type guard for checking event types
export function isTrackingEvent(event: unknown): event is TrackingEventPayload {
  return (
    typeof event === 'object' &&
    event !== null &&
    'type' in event &&
    typeof (event as Record<string, unknown>).type === 'string' &&
    Object.values(TrackingEventType).includes((event as Record<string, unknown>).type as TrackingEventType)
  );
}