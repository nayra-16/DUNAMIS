import { PackageStatus, DeliveryStatus, OrderStatus, DeliveryType } from '@prisma/client';

// Request/Response types for Tracking API

export interface TrackingEventOutput {
  id: string;
  packageId: string;
  status: PackageStatus;
  location: string | null;
  latitude: number | null;
  longitude: number | null;
  notes: string | null;
  createdBy: string | null;
  createdAt: Date;
  createdByUser?: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
}

export interface PackageTrackingOutput {
  id: string;
  trackingNumber: string;
  orderId: string;
  orderReference: string;
  status: PackageStatus;
  deliveryType: DeliveryType;
  pickupCode: string | null;
  pickupCodeExpiresAt: Date | null;
  weight: number | null;
  dimensions: Record<string, unknown> | null;
  receivedAt: Date | null;
  readyAt: Date | null;
  pickedUpAt: Date | null;
  deliveredAt: Date | null;
  returnedAt: Date | null;
  returnReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  order: {
    id: string;
    reference: string;
    status: OrderStatus;
    deliveryType: DeliveryType;
    deliveryAddress?: {
      id: string;
      line1: string;
      line2: string | null;
      city: string;
      commune: string;
      region: string;
      country: string;
    } | null;
    relayPoint?: {
      id: string;
      name: string;
      address: string;
      commune: string;
      city: string;
    } | null;
  } | null;
  relayPoint?: {
    id: string;
    name: string;
    address: string;
    commune: string;
    city: string;
    phone: string | null;
  } | null;
  deliveryAgent?: {
    id: string;
    firstName: string;
    lastName: string;
    phone: string | null;
  } | null;
  events: TrackingEventOutput[];
  delivery?: {
    id: string;
    status: DeliveryStatus;
    scheduledAt: Date | null;
    startedAt: Date | null;
    completedAt: Date | null;
    failedAt: Date | null;
    failureReason: string | null;
    proofPhoto: string | null;
    proofSignature: string | null;
  } | null;
  steps: Array<TrackingStatusStep & { completed: boolean; current: boolean }>;
}

export interface ShipmentTrackingOutput {
  id: string;
  orderId: string;
  trackingNumber: string;
  carrier: string;
  status: string;
  shippedAt: Date | null;
  deliveredAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  order: {
    id: string;
    reference: string;
    status: OrderStatus;
  } | null;
}

export interface TrackingQueryParams {
  page?: number;
  limit?: number;
  status?: PackageStatus;
  orderId?: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: 'createdAt' | 'updatedAt' | 'status';
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedTrackingResponse {
  data: PackageTrackingOutput[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface CreateTrackingEventInput {
  status: PackageStatus;
  location?: string;
  latitude?: number;
  longitude?: number;
  notes?: string;
}

export interface UpdateTrackingStatusInput {
  status: PackageStatus;
  location?: string;
  latitude?: number;
  longitude?: number;
  notes?: string;
}

export interface TrackingStatusStep {
  key: string;
  label: string;
  icon: string;
  order: number;
  applicableTo: ('HOME_DELIVERY' | 'RELAY_PICKUP')[];
}

// Tracking steps for both delivery types
export const TRACKING_STEPS_HOME_DELIVERY: TrackingStatusStep[] = [
  { key: 'ORDER_CONFIRMED', label: 'Commande confirmée', icon: 'package-check', order: 1, applicableTo: ['HOME_DELIVERY', 'RELAY_PICKUP'] },
  { key: 'PREPARING', label: 'En préparation', icon: 'box', order: 2, applicableTo: ['HOME_DELIVERY', 'RELAY_PICKUP'] },
  { key: 'READY_FOR_DISPATCH', label: 'Prêt pour l\'expédition', icon: 'truck-loading', order: 3, applicableTo: ['HOME_DELIVERY', 'RELAY_PICKUP'] },
  { key: 'DISPATCHED', label: 'Expédié', icon: 'truck', order: 4, applicableTo: ['HOME_DELIVERY', 'RELAY_PICKUP'] },
  { key: 'IN_TRANSIT', label: 'En transit', icon: 'truck-fast', order: 5, applicableTo: ['HOME_DELIVERY', 'RELAY_PICKUP'] },
  { key: 'OUT_FOR_DELIVERY', label: 'En cours de livraison', icon: 'truck-delivery', order: 6, applicableTo: ['HOME_DELIVERY'] },
  { key: 'DELIVERED', label: 'Livré', icon: 'check-circle', order: 7, applicableTo: ['HOME_DELIVERY', 'RELAY_PICKUP'] },
  { key: 'DELIVERY_FAILED', label: 'Échec de livraison', icon: 'alert-circle', order: 8, applicableTo: ['HOME_DELIVERY'] },
  { key: 'RETURNED', label: 'Retourné', icon: 'rotate-ccw', order: 9, applicableTo: ['HOME_DELIVERY', 'RELAY_PICKUP'] },
];

export const TRACKING_STEPS_RELAY_PICKUP: TrackingStatusStep[] = [
  { key: 'ORDER_CONFIRMED', label: 'Commande confirmée', icon: 'package-check', order: 1, applicableTo: ['HOME_DELIVERY', 'RELAY_PICKUP'] },
  { key: 'PREPARING', label: 'En préparation', icon: 'box', order: 2, applicableTo: ['HOME_DELIVERY', 'RELAY_PICKUP'] },
  { key: 'READY_FOR_DISPATCH', label: 'Prêt pour l\'expédition', icon: 'truck-loading', order: 3, applicableTo: ['HOME_DELIVERY', 'RELAY_PICKUP'] },
  { key: 'DISPATCHED', label: 'Expédié', icon: 'truck', order: 4, applicableTo: ['HOME_DELIVERY', 'RELAY_PICKUP'] },
  { key: 'IN_TRANSIT', label: 'En transit', icon: 'truck-fast', order: 5, applicableTo: ['HOME_DELIVERY', 'RELAY_PICKUP'] },
  { key: 'ARRIVED_AT_RELAY', label: 'Arrivé au point relais', icon: 'map-pin', order: 6, applicableTo: ['RELAY_PICKUP'] },
  { key: 'READY_FOR_PICKUP', label: 'Prêt pour le retrait', icon: 'package-check', order: 7, applicableTo: ['RELAY_PICKUP'] },
  { key: 'DELIVERED', label: 'Retiré par le client', icon: 'check-circle', order: 8, applicableTo: ['HOME_DELIVERY', 'RELAY_PICKUP'] },
  { key: 'RETURNED', label: 'Retourné', icon: 'rotate-ccw', order: 9, applicableTo: ['HOME_DELIVERY', 'RELAY_PICKUP'] },
];

// Map PackageStatus to tracking step keys
export const PACKAGE_STATUS_TO_STEP: Record<PackageStatus, string> = {
  RECEIVED: 'ORDER_CONFIRMED',
  REGISTERED: 'ORDER_CONFIRMED',
  STORED: 'PREPARING',
  TRANSFERRED: 'IN_TRANSIT',
  AT_RELAY: 'ARRIVED_AT_RELAY',
  READY_FOR_PICKUP: 'READY_FOR_PICKUP',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  FAILED_DELIVERY: 'DELIVERY_FAILED',
  RETURNED_TO_SENDER: 'RETURNED',
  LOST: 'RETURNED',
  DAMAGED: 'RETURNED',
};

// Map OrderStatus to tracking step keys (for orders without packages yet)
export const ORDER_STATUS_TO_STEP: Record<OrderStatus, string> = {
  PENDING: 'ORDER_CONFIRMED',
  CONFIRMED: 'ORDER_CONFIRMED',
  PAID: 'ORDER_CONFIRMED',
  PREPARING: 'PREPARING',
  SHIPPED: 'DISPATCHED',
  IN_TRANSIT: 'IN_TRANSIT',
  AT_RELAY: 'ARRIVED_AT_RELAY',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'RETURNED',
  REFUNDED: 'RETURNED',
  PARTIALLY_REFUNDED: 'RETURNED',
  FAILED_DELIVERY: 'DELIVERY_FAILED',
  RETURNED: 'RETURNED',
};