/**
 * Relays Events
 *
 * These events are emitted for other modules to react to relay updates.
 */

export enum RelayEventType {
  RELAY_CREATED = 'relay.created',
  RELAY_UPDATED = 'relay.updated',
  RELAY_ACTIVATED = 'relay.activated',
  RELAY_DEACTIVATED = 'relay.deactivated',
  RELAY_DELETED = 'relay.deleted',
  PACKAGE_RECEIVED_AT_RELAY = 'relay.package_received',
  PACKAGE_PICKED_UP_FROM_RELAY = 'relay.package_picked_up',
  PACKAGE_RETURNED_TO_RELAY = 'relay.package_returned',
  HANDOVER_CREATED = 'relay.handover_created',
  HANDOVER_RECEIVED = 'relay.handover_received',
  HANDOVER_REJECTED = 'relay.handover_rejected',
  CAPACITY_WARNING = 'relay.capacity_warning',
  CAPACITY_CRITICAL = 'relay.capacity_critical',
}

export interface RelayEventPayload {
  relayId: string;
  relayCode: string;
  relayName: string;
  timestamp: Date;
  metadata?: Record<string, unknown>;
}

export interface RelayCreated extends RelayEventPayload {
  type: RelayEventType.RELAY_CREATED;
  address: string;
  commune: string;
  city: string;
  capacity: number;
  managerName?: string;
}

export interface RelayUpdated extends RelayEventPayload {
  type: RelayEventType.RELAY_UPDATED;
  changes: Record<string, { old: unknown; new: unknown }>;
}

export interface RelayActivated extends RelayEventPayload {
  type: RelayEventType.RELAY_ACTIVATED;
  previousStatus: string;
}

export interface RelayDeactivated extends RelayEventPayload {
  type: RelayEventType.RELAY_DEACTIVATED;
  previousStatus: string;
}

export interface RelayDeleted extends RelayEventPayload {
  type: RelayEventType.RELAY_DELETED;
  reason?: string;
}

export interface PackageReceivedAtRelay extends RelayEventPayload {
  type: RelayEventType.PACKAGE_RECEIVED_AT_RELAY;
  packageId: string;
  trackingNumber: string;
  orderId: string;
  orderReference: string;
  packageStatus: string;
  notes?: string;
}

export interface PackagePickedUpFromRelay extends RelayEventPayload {
  type: RelayEventType.PACKAGE_PICKED_UP_FROM_RELAY;
  packageId: string;
  trackingNumber: string;
  orderId: string;
  orderReference: string;
  pickedUpBy: {
    id: string;
    firstName: string;
    lastName: string;
    phone?: string;
  };
  notes?: string;
}

export interface PackageReturnedToRelay extends RelayEventPayload {
  type: RelayEventType.PACKAGE_RETURNED_TO_RELAY;
  packageId: string;
  trackingNumber: string;
  orderId: string;
  orderReference: string;
  returnReason?: string;
}

export interface HandoverCreated extends RelayEventPayload {
  type: RelayEventType.HANDOVER_CREATED;
  handoverId: string;
  packageId: string;
  trackingNumber: string;
  fromRelayId: string | null;
  toRelayId: string | null;
  toAgentId: string | null;
}

export interface HandoverReceived extends RelayEventPayload {
  type: RelayEventType.HANDOVER_RECEIVED;
  handoverId: string;
  packageId: string;
  trackingNumber: string;
  receivedBy: {
    id: string;
    firstName: string;
    lastName: string;
  };
}

export interface HandoverRejected extends RelayEventPayload {
  type: RelayEventType.HANDOVER_REJECTED;
  handoverId: string;
  packageId: string;
  trackingNumber: string;
  rejectionReason?: string;
}

export interface CapacityWarning extends RelayEventPayload {
  type: RelayEventType.CAPACITY_WARNING;
  currentLoad: number;
  capacity: number;
  loadPercentage: number;
}

export interface CapacityCritical extends RelayEventPayload {
  type: RelayEventType.CAPACITY_CRITICAL;
  currentLoad: number;
  capacity: number;
  loadPercentage: number;
}

// Event factory functions
export function createRelayCreatedEvent(
  payload: Omit<RelayCreated, 'type' | 'timestamp'>
): RelayCreated {
  return {
    ...payload,
    type: RelayEventType.RELAY_CREATED,
    timestamp: new Date(),
  };
}

export function createRelayUpdatedEvent(
  payload: Omit<RelayUpdated, 'type' | 'timestamp'>
): RelayUpdated {
  return {
    ...payload,
    type: RelayEventType.RELAY_UPDATED,
    timestamp: new Date(),
  };
}

export function createRelayActivatedEvent(
  payload: Omit<RelayActivated, 'type' | 'timestamp'>
): RelayActivated {
  return {
    ...payload,
    type: RelayEventType.RELAY_ACTIVATED,
    timestamp: new Date(),
  };
}

export function createRelayDeactivatedEvent(
  payload: Omit<RelayDeactivated, 'type' | 'timestamp'>
): RelayDeactivated {
  return {
    ...payload,
    type: RelayEventType.RELAY_DEACTIVATED,
    timestamp: new Date(),
  };
}

export function createRelayDeletedEvent(
  payload: Omit<RelayDeleted, 'type' | 'timestamp'>
): RelayDeleted {
  return {
    ...payload,
    type: RelayEventType.RELAY_DELETED,
    timestamp: new Date(),
  };
}

export function createPackageReceivedAtRelayEvent(
  payload: Omit<PackageReceivedAtRelay, 'type' | 'timestamp'>
): PackageReceivedAtRelay {
  return {
    ...payload,
    type: RelayEventType.PACKAGE_RECEIVED_AT_RELAY,
    timestamp: new Date(),
  };
}

export function createPackagePickedUpFromRelayEvent(
  payload: Omit<PackagePickedUpFromRelay, 'type' | 'timestamp'>
): PackagePickedUpFromRelay {
  return {
    ...payload,
    type: RelayEventType.PACKAGE_PICKED_UP_FROM_RELAY,
    timestamp: new Date(),
  };
}

export function createPackageReturnedToRelayEvent(
  payload: Omit<PackageReturnedToRelay, 'type' | 'timestamp'>
): PackageReturnedToRelay {
  return {
    ...payload,
    type: RelayEventType.PACKAGE_RETURNED_TO_RELAY,
    timestamp: new Date(),
  };
}

export function createHandoverCreatedEvent(
  payload: Omit<HandoverCreated, 'type' | 'timestamp'>
): HandoverCreated {
  return {
    ...payload,
    type: RelayEventType.HANDOVER_CREATED,
    timestamp: new Date(),
  };
}

export function createHandoverReceivedEvent(
  payload: Omit<HandoverReceived, 'type' | 'timestamp'>
): HandoverReceived {
  return {
    ...payload,
    type: RelayEventType.HANDOVER_RECEIVED,
    timestamp: new Date(),
  };
}

export function createHandoverRejectedEvent(
  payload: Omit<HandoverRejected, 'type' | 'timestamp'>
): HandoverRejected {
  return {
    ...payload,
    type: RelayEventType.HANDOVER_REJECTED,
    timestamp: new Date(),
  };
}

export function createCapacityWarningEvent(
  payload: Omit<CapacityWarning, 'type' | 'timestamp'>
): CapacityWarning {
  return {
    ...payload,
    type: RelayEventType.CAPACITY_WARNING,
    timestamp: new Date(),
  };
}

export function createCapacityCriticalEvent(
  payload: Omit<CapacityCritical, 'type' | 'timestamp'>
): CapacityCritical {
  return {
    ...payload,
    type: RelayEventType.CAPACITY_CRITICAL,
    timestamp: new Date(),
  };
}

// Type guard for checking event types
export function isRelayEvent(event: unknown): event is RelayEventPayload {
  return (
    typeof event === 'object' &&
    event !== null &&
    'type' in event &&
    typeof (event as Record<string, unknown>).type === 'string' &&
    Object.values(RelayEventType).includes((event as Record<string, unknown>).type as RelayEventType)
  );
}